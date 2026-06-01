# 剪贴板项目 Review-003 — Bug 专项审查

## 审查信息
- **审查日期**: 2026-05-30
- **触发原因**: 用户报告两个关键 Bug：(1) 复制一次内容，剪贴板历史显示两条重复记录；(2) 复制新内容后，剪贴板历史中看不到新条目
- **审查范围**: 全量代码重新审查，重点追踪剪贴板→监听→存储→渲染完整数据流中的重复和丢失路径
- **结论**: **发现 2 个导致重复的 Bug 和 3 个导致丢失的 Bug，另有 8 个其他问题**

---

## 🔴 核心问题：重复与丢失的根因分析

### 🔴🔴 BUG-D1: `clipboard-changed` 事件导致数据库写入 + 列表推送 = 双重添加

**这是"复制一次显示两条"的主要根因。**

数据流追踪：

```
用户复制文本
  → ClipboardWatcher.checkClipboard() 检测到内容变化
    → handleClipboardChange() 发出 'clipboard-changed' 事件
      → ClipboardApp.setupClipboardWatcher() 监听到该事件：
          ① 调用 this.storeClipboardItem(data)
              → historyManager.addClipboardItem()
              → 写入 SQLite 数据库
              → 返回 result 后，又调用：
              → this.mainWindow.webContents.send('item-added', item)
                                                    ↑
                        ② 渲染进程收到 'item-added' 事件
                            → setClipboardItems(prev => [item, ...prev])
                            → 列表头部插入一条
```

问题在于 `App.js:50-51`：

```javascript
const handleItemAdded = (event, item) => {
  setClipboardItems(prev => [item, ...prev]);  // ② 渲染进程从事件收到 item，插入列表
};
```

同时 `App.js:36-39` 在初始化时从数据库加载了完整列表：

```javascript
const loadClipboardHistory = async () => {
  const items = await window.electronAPI?.getClipboardHistory();  // ① 从数据库获取列表（包含新条目）
  setClipboardItems(items || []);
};
```

**正常路径下**：storeClipboardItem 写入数据库后发 `item-added` 事件，渲染进程收到后在本地列表头部添加，这是正确的。

**但存在重复的时机场景**：当渲染进程在收到 `item-added` 事件之前或之后恰好触发了 `loadClipboardHistory`（如窗口显示、组件重新挂载），就会导致同一条记录出现两次——一次来自数据库查询结果，一次来自 `item-added` 事件推送。

**更关键的是 React 18 的 StrictMode**：`index.js:10` 使用了 `<React.StrictMode>`，在开发模式下 `useEffect` 会执行两次，`setupClipboardListeners` 会被调用两次，注册两个 `item-added` 监听器，导致每条新记录被添加两次。

```javascript
// index.js:10
root.render(
  <React.StrictMode>   // ← StrictMode 导致 useEffect 执行两次
    <App />
  </React.StrictMode>
);
```

```javascript
// App.js:46-64
const setupClipboardListeners = () => {
  if (!window.electronAPI) return;

  const handleItemAdded = (event, item) => {
    setClipboardItems(prev => [item, ...prev]);  // 每个监听器都会执行一次
  };
  // ...

  window.electronAPI.on?.('item-added', handleItemAdded);
  // ↑ StrictMode 下这个函数被调用两次，注册了两个 listener
  // ↑ 但 cleanup function 返回的 removeListener 没有被正确使用
```

**证据链**：
1. `setupClipboardListeners` 在 `useEffect` 中被调用（第 13-15 行）
2. React 18 StrictMode 在开发模式下会 double-invoke effects
3. `setupClipboardListeners` 返回了 cleanup 函数但 `useEffect` 没有使用它
4. 每次 effect 重新执行时，新的 listener 被添加，旧的不会移除
5. 结果：N 个 `item-added` 监听器并存，每复制一次就收到 N 条通知

**修复方案**：

```javascript
// App.js — useEffect 必须使用 cleanup 函数
useEffect(() => {
  loadApplicationState();

  // 返回清理函数
  return () => {
    // setupClipboardListeners 已经返回了清理函数
    // 但需要保存引用
  };
}, []);
```

更根本的修复：给 `item-added` 事件中的 item 添加去重逻辑：

```javascript
const handleItemAdded = (event, item) => {
  setClipboardItems(prev => {
    // 去重：如果已经存在同 id 的项目，不重复添加
    if (prev.some(existing => existing.id === item.id)) {
      return prev;
    }
    return [item, ...prev];
  });
};
```

---

### 🔴🔴 BUG-D2: `hasContentChanged` 对文本的比较逻辑在短文本时产生误判

**位置**: `ClipboardWatcher.js:284-361`

```javascript
hasContentChanged(currentContent) {
  // ...
  // 类型快速检查
  const lastParsed = this.safeParseJSON(this.lastContent);
  if (!lastParsed) {
    return true;  // ← 如果 JSON 解析失败，总是返回 true
  }
  // ...
}
```

```javascript
// 文本内容比较
compareTextContent(lastContent, currentContent) {
  if (typeof currentContent !== 'string') {
    return false;  // ← 如果当前内容不是字符串，返回 false（认为没变化）
  }

  if (lastContent.length !== currentContent.length) {
    return true;  // ← 不同长度 = 认为内容变了
  }

  if (currentContent.length < 1000) {
    return lastContent !== currentContent;  // ← 短文本直接比较
  }
  // ...
}
```

**问题1**: `safeParseJSON` 依赖 `this.lastContent`，而 `this.lastContent` 是在 `checkClipboard()` 成功检测变化后才更新的（第 90 行）。但如果 JSON 解析失败（比如 `lastContent` 被设为了非 JSON 字符串），每次轮询都会返回 `true`，导致同一条内容被反复写入数据库。

**问题2**: `lastContent` 的赋值是在 `hasContentChanged` 返回 `true` 之后才做的（第 90-91 行），这意味着在 `handleClipboardChange` 执行期间，如果 `checkClipboard` 再次被触发（200ms 间隔），`lastContent` 仍然是旧值，`hasContentChanged` 会再次返回 `true`。

**问题3**: 当 `currentContent.content` 为 `null`（比如 `getImageContent()` 返回 `null` 时），`shouldStoreContent` 会返回 `false`（正确），但 `hasContentChanged` 在 `lastContent` 为空字符串时初始会返回 `true`（因为空字符串 falsy），所以空内容变化的事件仍然会被发出，只是 `handleClipboardChange` 在 `shouldStoreContent` 处被拦截。然而这个拦截发生在 `emit('clipboard-changed')` 之前，所以不会产生数据库记录，但会产生不必要的事件传递。

**关键重复场景**：

```javascript
// ClipboardWatcher.js:75-96
checkClipboard() {
  const now = Date.now();

  // 防抖检查
  if (now - this.lastCheckTime < this.throttleDelay) {
    return;  // ← 200ms 防抖
  }

  this.lastCheckTime = now;

  try {
    const currentContent = this.getCurrentContent();

    if (this.hasContentChanged(currentContent)) {
      this.lastContent = JSON.stringify(currentContent);  // ← 更新 lastContent
      this.handleClipboardChange(currentContent);          // ← 处理变化
    }
  } catch (error) {
    // ...
  }
}
```

看起来 `lastContent` 更新在 `handleClipboardChange` 之前，理论上应该能阻止重复。但实际问题是：

**防抖时间 (200ms) 和轮询间隔 (200ms) 完全相同**（`ClipboardWatcher.js:14-16`）：

```javascript
this.throttleDelay = settings.throttleDelay || 200;
this.lastCheckTime = 0;
this.checkIntervalTime = settings.throttleDelay || 200;
```

两者都从 `throttleDelay` 读取，这意味着：
- `setInterval` 每 200ms 执行一次 `checkClipboard`
- `checkClipboard` 内部的防抖也要求间隔 >= 200ms

在边界情况下，第一次 `checkClipboard` 执行时 `lastCheckTime` 被设为 `now`，此时 `lastContent` 也被更新。下一个 200ms 的 tick 到来时，如果 `now - lastCheckTime` 恰好等于 200ms，防抖不会阻止执行。如果此时剪贴板内容确实没变，`hasContentChanged` 应该返回 `false`——这部分逻辑是正确的。

**但问题出在 `handleClipboardChange` → `storeClipboardItem` 这条路径是异步的**。当主进程的 `storeClipboardItem` 在写数据库的同时，渲染进程收到事件的时机不确定，这就回到了 BUG-D1 分析的重复场景。

---

### 🔴 BUG-M1: `copyToClipboard` 触发 watcher 导致新记录覆盖用户意图

**位置**: `ClipboardApp.js:476-494`

```javascript
async copyToClipboard(text) {
  try {
    const { clipboard } = require('electron');
    clipboard.writeText(text);

    // 更新访问计数
    const history = await this.getClipboardHistory();
    const item = history.find(item => item.content === text);
    if (item) {
      await this.historyManager.updateAccessCount(item.id);
    }

    return { success: true };
  } catch (error) {
    // ...
  }
}
```

**Bug**：当用户点击"复制"按钮时，`copyToClipboard` 会调用 `clipboard.writeText(text)`，这会改变系统剪贴板内容。ClipboardWatcher 检测到剪贴板变化后，会发出 `clipboard-changed` 事件。

**问题**: 如果用户复制的是一条历史记录中的文本（和当前剪贴板内容不同），watcher 会检测到"新内容"，创建一条新的历史记录——而不是仅仅更新原有记录的访问计数。

**结果**: 同一段文字在剪贴板历史中出现两次——一次是用户最初复制时产生的原始记录，一次是用户点击历史列表中的"复制"按钮后 watcher 重新检测到的"新"记录。

**这直接解释了用户报告的"复制两次"Bug**。

**修复方案**: 在 `copyToClipboard` 中，写入剪贴板之前更新 `lastContent`，让 watcher 认为这是已知内容：

```javascript
async copyToClipboard(text) {
  try {
    const { clipboard } = require('electron');

    // 先更新 watcher 的 lastContent，防止 watcher 再次触发 clipboard-changed
    if (this.clipboardWatcher) {
      this.clipboardWatcher.lastContent = JSON.stringify({
        content: text,
        type: 'text',
        formats: ['text/plain'],
        timestamp: Date.now()
      });
    }

    clipboard.writeText(text);

    // 更新访问计数
    const history = await this.getClipboardHistory();
    const item = history.find(item => item.content === text);
    if (item) {
      await this.historyManager.updateAccessCount(item.id);
    }

    return { success: true };
  } catch (error) {
    // ...
  }
}
```

或者更优雅的方案：给 ClipboardWatcher 添加一个 `suppressNext` 标志：

```javascript
// ClipboardWatcher.js
constructor() {
  // ...
  this.suppressNext = false;
}

suppressNextChange() {
  this.suppressNext = true;
}

checkClipboard() {
  // ...
  if (this.hasContentChanged(currentContent)) {
    this.lastContent = JSON.stringify(currentContent);

    if (this.suppressNext) {
      this.suppressNext = false;
      return;  // 跳过这次变化通知
    }

    this.handleClipboardChange(currentContent);
  }
}

// ClipboardApp.js
async copyToClipboard(text) {
  if (this.clipboardWatcher) {
    this.clipboardWatcher.suppressNextChange();
  }
  clipboard.writeText(text);
  // ...
}
```

---

### 🔴 BUG-M2: 渲染进程的 `clipboard-changed` 事件没有对应处理器

**位置**: `App.js` 和 `ClipboardApp.js`

在 `ClipboardApp.js:100-113`，主进程在检测到剪贴板变化时发送了两个事件：

```javascript
this.clipboardWatcher.on('clipboard-changed', (data) => {
  // ① 发送到渲染进程
  if (this.mainWindow && this.mainWindow.webContents && !this.mainWindow.webContents.isDestroyed()) {
    this.mainWindow.webContents.send('clipboard-changed', data);
  }

  // ② 存储到数据库
  this.storeClipboardItem(data);
});
```

但在渲染进程 `App.js` 中，**只监听了 `item-added`、`item-deleted`、`history-cleared` 三个事件**，没有监听 `clipboard-changed`：

```javascript
// App.js:62-64 — 只注册了这三个监听器
window.electronAPI.on?.('item-added', handleItemAdded);
window.electronAPI.on?.('item-deleted', handleItemDeleted);
window.electronAPI.on?.('history-cleared', handleHistoryCleared);
```

**结果**: `clipboard-changed` 事件被发送但从未被渲染进程消费，这是无意义的开销。同时，`storeClipboardItem` 完成后也会发送 `item-added` 事件（第 169 行），所以渲染进程实际上会收到两条消息：先收到 `clipboard-changed`（被忽略），然后收到 `item-added`（被处理）。

**影响**: 不直接导致 Bug，但增加了理解难度，也浪费了 IPC 通信。

---

### 🔴 BUG-M3: `storeClipboardItem` 完成后发送 `item-added` 导致状态不一致

**位置**: `ClipboardApp.js:135-175`

```javascript
async storeClipboardItem(data) {
  // ...
  const result = await this.historyManager.addClipboardItem({
    id: data.id,        // ← 注意：data.id 来自 watcher 的 handleClipboardChange
    content: data.content,
    type: data.type,
    timestamp: data.timestamp,
    metadata: data.metadata
  });

  if (result && result.success) {
    // ...
    if (this.mainWindow && this.mainWindow.webContents) {
      const item = {
        id: result.id,              // ← 这里用的是数据库生成的新 id
        content: data.content,
        // ...
      };
      this.mainWindow.webContents.send('item-added', item);
    }
  }
}
```

但 `handleClipboardChange` 发出事件时没有带 `id`：

```javascript
// ClipboardWatcher.js:445-451
this.emit('clipboard-changed', {
  content: content.content,
  type: content.type,
  timestamp: content.timestamp,
  metadata: this.createMetadata(content)
  // ← 没有 id 字段！
});
```

在 `ClipboardApp.js:148`，`data.id` 是 `undefined`，所以传入 `historyManager.addClipboardItem` 时 `item.id` 为 `undefined`。然后在 `prepareItemData` 中：

```javascript
// ClipboardHistoryManager.js:217
id: item.id || `${now}-${Math.random().toString(36).substr(2, 9)}`,
```

`item.id` 为 `undefined`，所以每次都会生成一个新的随机 ID。这意味着——

**每次写入都是新记录，即使内容完全相同也没有去重**。这是导致"复制一次显示两条"的根本原因之一：如果 watcher 因为 Bug 触发了两次，两条记录会有不同的随机 ID，都能成功写入数据库。

---

## 🟡 其他问题

### 🟡 BUG-O1: `checkAndCleanup` 不排除收藏项（REVIEW-002 已指出，未修复）

**位置**: `ClipboardHistoryManager.js:275-295`

```javascript
async checkAndCleanup(maxItems) {
  const count = this.getItemCount();
  if (count >= maxItems) {
    const itemsToDelete = count - maxItems + 1;
    const stmt = this.db.prepare(`
      DELETE FROM clipboard_items
      WHERE id IN (
        SELECT id FROM clipboard_items
        ORDER BY timestamp ASC
        LIMIT ?
      )
    `);
    // ← 没有 AND is_favorite = 0
  }
}
```

用户收藏的内容在记录数达到上限时会被静默删除。

---

### 🟡 BUG-O2: `checkAndCleanup` 不同步搜索索引和统计信息（REVIEW-002 已指出，未修复）

**位置**: `ClipboardHistoryManager.js:275-295`

直接 DELETE 记录但不清理 `clipboard_search` 表中的对应条目，也不更新 `statistics` 表中的计数。

---

### 🟡 BUG-O3: FTS5 搜索 content_rowid 类型不匹配（REVIEW-002 已指出，未修复）

**位置**: `ClipboardHistoryManager.js:298-312`

`content_rowid` 应该是整数但传入了字符串 ID，导致 FTS5 全文搜索完全不可用。

---

### 🟡 BUG-O4: `updateStatistics` 使用动态列名，可能 SQL 注入

**位置**: `ClipboardHistoryManager.js:315-325`

```javascript
async updateStatistics(type, increment) {
  const typeColumn = `${type}_count`;

  this.db.prepare(`
    UPDATE statistics SET
      total_items = total_items + ?,
      ${typeColumn} = ${typeColumn} + ?,
      last_updated = ?
    WHERE id = 1
  `).run(increment, increment, Date.now());
}
```

`type` 来自 `handleClipboardChange` 的 `data.type`，如果类型不在预期的 `text/image/file/html/rtf` 范围内，`typeColumn` 对应的列不存在，SQL 会报错。虽然 `shouldStoreType` 做了过滤，但这里的列名动态拼接本身是一种不好的实践。

---

### 🟡 BUG-O5: React StrictMode 导致 listener 重复注册

**位置**: `index.js:10`

```javascript
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

StrictMode 在开发环境下会 double-invoke effects，导致 `setupClipboardListeners` 被调用两次，注册两套 `item-added` / `item-deleted` / `history-cleared` 监听器。

**注意**: 生产构建中 StrictMode 不会 double-invoke effects，所以这只影响开发模式。但开发时的调试体验很差（每条记录出现两次）。

更重要的是，`App.js:46-71` 的 `setupClipboardListeners` 虽然返回了 cleanup 函数，但 `useEffect` 没有使用这个返回值：

```javascript
useEffect(() => {
  loadApplicationState();  // ← 这个函数内部调用了 setupClipboardListeners
}, []);
```

`loadApplicationState` 是 async 函数，它调用了 `setupClipboardListeners` 但没有处理返回的 cleanup 函数。即使用 `useEffect` 的 cleanup，也无法正确清理，因为 `setupClipboardListeners` 的返回值被丢掉了。

---

### 🟡 BUG-O6: `shouldStoreItem` 和 `shouldStoreType` 重复过滤

**位置**: `ClipboardWatcher.js:shouldStoreContent` + `ClipboardApp.js:shouldStoreItem` + `ClipboardHistoryManager.js:shouldStoreType`

同一个内容类型判断被执行了三次：
1. `ClipboardWatcher.shouldStoreContent()` — 过滤空内容
2. `ClipboardApp.shouldStoreItem()` — 检查设置中的类型开关
3. `ClipboardHistoryManager.shouldStoreType()` — 再次检查设置中的类型开关

第 2 和第 3 次检查是重复的，但不会导致 Bug，只是增加了不必要的开销。

---

### 🟡 BUG-O7: `getDatabaseInfo` 使用了 `fs.statSync` 但未 import `fs`

**位置**: `ClipboardHistoryManager.js:830-848`

```javascript
getDatabaseInfo() {
  try {
    const stats = fs.statSync(this.dbPath);  // ← 顶部有 const fs = require('fs')
    // ...
  }
}
```

实际上文件顶部确实有 `const fs = require('fs')`（第 3 行），所以这不是 Bug，只是 REVIEW-001 中提到的 `this.fs` 问题已经修复了。这一条勘误。

---

### 🟡 BUG-O8: `startAutoCleanup` 的 `setInterval` 没有清理机制

**位置**: `ClipboardHistoryManager.js:668`

```javascript
startAutoCleanup() {
  // ...
  setInterval(() => this.performAutoCleanup(), 60 * 60 * 1000);
}
```

`setInterval` 返回的 timer ID 没有被保存，也没有在 `close()` 中被清理。这意味着即使数据库连接关闭了，定时器仍然会运行，导致对已关闭数据库的操作。

---

## 📊 Bug 影响评估

### 直接导致"复制一次显示两条"的 Bug

| Bug ID | 根因 | 严重度 | 说明 |
|--------|------|--------|------|
| BUG-D1 | `item-added` 事件推送 + 重复注册监听器 | 🔴 高 | StrictMode 导致 2 个 listener，每次复制收到 2 条通知 |
| BUG-D2 | watcher 防抖与轮询间隔相同 | 🟡 中 | 边界情况下可能触发多次，但概率较低 |
| BUG-M1 | `copyToClipboard` 写入剪贴板触发 watcher | 🔴 高 | 用户点击复制 → watcher 检测到变化 → 创建新记录 → 重复 |
| BUG-M3 | 无去重机制，相同内容产生不同随机 ID | 🔴 高 | 所有去重都依赖于 watcher 的 `lastContent` 比较 |

### 直接导致"复制新内容看不到"的 Bug

仔细追踪后，"看不到新内容"最可能的原因是：

**场景分析**: `storeClipboardItem` 是 async 函数（第 135 行），但 `clipboard-changed` 事件的 handler 没有使用 `await`：

```javascript
// ClipboardApp.js:100-114
this.clipboardWatcher.on('clipboard-changed', (data) => {
  try { console.log('📋 Clipboard changed:', data.type); } catch (e) { /* ignore EPIPE */ }

  // 通知渲染进程
  if (this.mainWindow && ...) {
    this.mainWindow.webContents.send('clipboard-changed', data);
  }

  // 存储到数据库 — 没有 await！
  this.storeClipboardItem(data);  // ← async 函数但没有 await
});
```

`storeClipboardItem` 返回一个 Promise，但没有人在 await 它。如果数据库写入过程中出错（如 `shouldStoreType` 返回 false，数据库锁等），错误被 `catch` 静默吞掉，记录不会出现在历史列表中。

此外，如果 `shouldStoreItem` 过滤掉了内容（比如 `excludePasswords` 或 `excludeSensitiveData` 设置为 true），内容类型不符设置，或者内容被判定为"敏感数据"，记录会被静默跳过，不会出现在历史中——但用户复制的普通文本不太可能被判定为敏感数据。

**最可能的"看不到"场景**: `isSensitiveData` 方法使用的正则匹配过于激进：

```javascript
isSensitiveData(content) {
  const sensitivePatterns = [
    /password/i,
    /token/i,       // ← "token" 会匹配含有 "token" 的任何文本，如 "token of appreciation"
    /api[_-]?key/i,
    /secret/i,       // ← "secret" 会匹配 "the secret garden"
    /credit[_-]?card/i,
    /ssn/i,
    /bank[_-]?account/i
  ];
  return sensitivePatterns.some(pattern => pattern.test(content));
}
```

如果用户复制的文本包含 "password"、"token"、"secret" 这些词（比如复制一段代码或文章），整条记录会被静默过滤掉，UI 上看不到任何反馈。

---

## 🛠️ 修复方案

### 修复优先级 P0（核心 Bug，必须立即修复）

#### FIX-1: 修复 `copyToClipboard` 触发 watcher 导致重复

在 `ClipboardApp.js` 的 `copyToClipboard` 方法中，写入剪贴板前抑制 watcher 的下一次检测：

```javascript
// 方案 A：更新 lastContent（最小改动）
async copyToClipboard(text) {
  try {
    const { clipboard } = require('electron');

    // 防止 watcher 把本次写入当作新的剪贴板变化
    if (this.clipboardWatcher) {
      this.clipboardWatcher.lastContent = JSON.stringify({
        content: text,
        type: 'text',
        formats: ['text/plain'],
        timestamp: Date.now()
      });
    }

    clipboard.writeText(text);

    const history = await this.getClipboardHistory();
    const item = history.find(item => item.content === text);
    if (item) {
      await this.historyManager.updateAccessCount(item.id);
    }

    return { success: true };
  } catch (error) {
    console.error('❌ Error copying to clipboard:', error);
    return { success: false, error: error.message };
  }
}
```

#### FIX-2: 修复 React 渲染进程 `item-added` 重复监听 + 去重

```javascript
// App.js — 修复 useEffect 和事件监听

function App() {
  // ...

  useEffect(() => {
    let cleanup;

    const init = async () => {
      try {
        setIsLoading(true);
        await loadClipboardHistory();
        cleanup = setupClipboardListeners();
      } catch (error) {
        setError(error.message || 'Failed to load');
      } finally {
        setIsLoading(false);
      }
    };

    init();

    return () => {
      if (cleanup) cleanup();
    };
  }, []);

  const setupClipboardListeners = () => {
    if (!window.electronAPI) return () => {};

    const handleItemAdded = (event, item) => {
      setClipboardItems(prev => {
        // 去重：如果已存在相同 id 的项目，不重复添加
        if (prev.some(existing => existing.id === item.id)) {
          return prev;
        }
        return [item, ...prev];
      });
    };

    // ... 其他 handler

    window.electronAPI.on?.('item-added', handleItemAdded);
    // ...

    return () => {
      window.electronAPI.removeListener?.('item-added', handleItemAdded);
      // ... 其他 removeListener
    };
  };
  // ...
}
```

#### FIX-3: 去掉 StrictMode（或确保生产构建不影响）

```javascript
// index.js — 移除 StrictMode，或仅在开发环境使用
root.render(<App />);

// 如果需要保留 StrictMode 的开发警告，可以这样：
// if (process.env.NODE_ENV === 'development') {
//   root.render(<React.StrictMode><App /></React.StrictMode>);
// } else {
//   root.render(<App />);
// }
```

#### FIX-4: 在 `addClipboardItem` 中添加内容去重

```javascript
// ClipboardHistoryManager.js — 在 addClipboardItem 方法中添加去重检查

async addClipboardItem(item) {
  if (!this.isInitialized) {
    throw new Error('Database not initialized');
  }

  try {
    const settings = this.settingsManager.getAll();

    if (!this.shouldStoreType(item.type, settings)) {
      return null;
    }

    // === 新增：内容去重 ===
    // 检查是否已存在相同内容的记录
    const existingStmt = this.db.prepare(
      'SELECT id FROM clipboard_items WHERE content = ? AND type = ? ORDER BY timestamp DESC LIMIT 1'
    );
    const existing = existingStmt.get(
      this.serializeContent(item.content),
      item.type
    );

    if (existing) {
      // 已存在相同内容，更新时间戳并返回
      console.log(`📋 Duplicate content detected, updating item: ${existing.id}`);
      this.db.prepare(
        'UPDATE clipboard_items SET timestamp = ?, updated_at = ? WHERE id = ?'
      ).run(item.timestamp || Date.now(), Date.now(), existing.id);
      return { id: existing.id, success: true, duplicate: true };
    }
    // === 去重逻辑结束 ===

    // ... 原有的插入逻辑 ...
  }
}
```

### 修复优先级 P1（本版应该修复）

#### FIX-5: `checkAndCleanup` 排除收藏项

```javascript
async checkAndCleanup(maxItems) {
  const count = this.getItemCount();
  if (count >= maxItems) {
    const itemsToDelete = count - maxItems + 1;
    const stmt = this.db.prepare(`
      DELETE FROM clipboard_items
      WHERE id IN (
        SELECT id FROM clipboard_items
        WHERE is_favorite = 0    -- ← 新增：排除收藏项
        ORDER BY timestamp ASC
        LIMIT ?
      )
    `);
    stmt.run(itemsToDelete);
  }
}
```

#### FIX-6: `isSensitiveData` 改为要求整词匹配

```javascript
isSensitiveData(content) {
  if (typeof content !== 'string') return false;

  // 改为更精确的匹配，要求出现在行首或被空白/标点包围
  const sensitivePatterns = [
    /\bpassword\b/i,
    /\btoken\b/i,
    /\bapi[_-]?key\b/i,
    /\bsecret\b/i,
    /\bcredit[_-]?card\b/i,
    /\bssn\b/i,
    /\bbank[_-]?account\b/i
  ];

  return sensitivePatterns.some(pattern => pattern.test(content));
}
```

### 修复优先级 P2（后续版本）

| Bug | 修复方案 |
|-----|---------|
| BUG-D2 | 调大 `checkIntervalTime` 为 `throttleDelay` 的 2 倍（如 400ms），避免边界竞争 |
| BUG-M2 | 删除 `clipboard-changed` 事件的渲染进程推送，只保留 `item-added` |
| BUG-M3 | 在 `handleClipboardChange` 中生成确定性 ID（基于内容哈希），而非随机 ID |
| BUG-O3 | 修复 FTS5 content_rowid 为整数 |
| BUG-O4 | 使用参数化查询替代动态列名 |
| BUG-O8 | 保存 setInterval 返回值，在 close() 中 clearInterval |

---

## 🔍 与 REVIEW-001/002 的变更追踪

| Bug ID | REVIEW-001 中的 ID | REVIEW-002 中是否指出 | 当前状态 |
|--------|---------------------|---------------------|---------|
| BUG-D1 (重复监听器) | NEW | ❌ 未指出 | 🔴 未修复 |
| BUG-D2 (防抖竞争) | NEW | ❌ 未指出 | 🟡 未修复 |
| BUG-M1 (copyToClipboard 触发 watcher) | NEW | ❌ 未指出 | 🔴 未修复 |
| BUG-M2 (clipboard-changed 事件浪费) | NEW | ❌ 未指出 | 🟡 未修复 |
| BUG-M3 (无去重机制) | REVIEW-001 提到"无去重" | ✅ REVIEW-002 脚注提到 | 🔴 未修复 |
| BUG-O1 (收藏被删除) | — | ✅ 指出 | 🟡 未修复 |
| BUG-O2 (索引不同步) | — | ✅ 指出 | 🟡 未修复 |
| BUG-O3 (FTS5 ID类型) | — | ✅ 指出 | 🟡 未修复 |
| BUG-O4 (动态列名) | NEW | ❌ 未指出 | 🟡 待修复 |
| BUG-O5 (StrictMode) | NEW | ❌ 未指出 | 🟡 待修复 |
| BUG-O6 (重复过滤) | NEW | ❌ 未指出 | 🟢 低 |
| BUG-O8 (setInterval泄漏) | NEW | ❌ 未指出 | 🟡 待修复 |

---

## 总结

用户报告的"复制一次显示两条"和"复制新内容看不到"两个 Bug 的根因：

**复制一次显示两条** = BUG-M1 (copyToClipboard 触发 watcher) + BUG-D1 (StrictMode + 重复监听器) + BUG-M3 (无内容去重)。三个问题叠加导致了重复。

**复制新内容看不到** = `isSensitiveData` 正则匹配过于激进（BUG-O6 相关）或数据库写入静默失败（async 函数未 await）。

最关键的三个修复：FIX-1（copyToClipboard 抑制 watcher）、FIX-2（去重 + 正确的 cleanup）、FIX-4（数据库层内容去重）。这三个修复合在一起能彻底解决用户描述的两个问题。

---

**审查完成时间**: 2026-05-30
**审查人**: Claude AI Assistant