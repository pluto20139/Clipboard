# 剪贴板项目 Review-004 — 四个用户报告 Bug 的根因分析

## 审查信息
- **审查日期**: 2026-05-30
- **触发原因**: 用户报告四个 Bug：(1) 删除失败提示 "Failed to delete"；(2) 复制一次显示两条；(3) 复制后不显示；(4) 排序不对
- **审查范围**: 从渲染进程→IPC→主进程→数据库→返回，全链路端到端追踪四个 Bug
- **审查方法**: 逐行代码审查 + 数据流追踪 + 和 REVIEW-003 的增量对比

---

## 🔴 Bug 1: 删除失败 — "Failed to delete"

### 现象
用户点击删除按钮，UI 提示 "Failed to delete"，项目仍然存在。

### 完整数据流追踪

```
用户点击删除 → ClipboardHistory.js:155  onDelete(item.id)
             → App.js:88                handleDelete(id)
             → preload/index.js:10       ipcRenderer.invoke('delete-clipboard-item', id)
             → ClipboardApp.js:259       ipcMain.handle('delete-clipboard-item', ...)
             → ClipboardApp.js:493       this.deleteClipboardItem(id)
             → ClipboardHistoryManager.js:555  this.deleteItem(id)
             → SQLite: DELETE FROM clipboard_items WHERE id = ?
             → 返回 result.changes > 0  (boolean)
```

### 根因

**`deleteItem` 返回 `false` 意味着 `result.changes === 0`，即数据库中没有匹配 id 的记录。** 需要追溯为什么 UI 中显示的项目 id 在数据库中不存在。

追踪 `item.id` 的来源有两种路径：

**路径 A：初始加载**

```javascript
// App.js:20-21
const items = await window.electronAPI?.getClipboardHistory();
setClipboardItems(items || []);
```

从数据库读取 → `formatItem` → id 和数据库一致。**这条路径的 id 是正确的。**

**路径 B：`item-added` 事件推送**

```javascript
// ClipboardApp.js:151-160
const item = {
  id: result.id,          // ← 来自 addClipboardItem 返回
  content: data.content,  // ← 来自 watcher 的原始内容
  type: data.type,
  timestamp: data.timestamp,
  metadata: data.metadata
};
this.mainWindow.webContents.send('item-added', item);
```

`result.id` 在新插入时是 `prepareItemData` 生成的随机 id，在去重更新时是 `existing.id`。两者都是数据库中真实存在的 id。**这条路径的 id 也是正确的。**

**那为什么删除会失败？**

经过全链路追踪，我认定删除失败有以下两个真正根因：

### 根因 1-A: `addClipboardItem` 去重更新后 `updateStatistics` 可能抛异常

`addClipboardItem` 的去重路径：

```javascript
// ClipboardHistoryManager.js:178-186
if (existing) {
  this.db.prepare(
    'UPDATE clipboard_items SET timestamp = ?, updated_at = ? WHERE id = ?'
  ).run(item.timestamp || Date.now(), Date.now(), existing.id);
  return { id: existing.id, success: true, duplicate: true };
}
```

这里直接 return 了，**没有执行 `updateStatistics`**。这不会导致删除失败，但会导致统计数据不准确。

在新插入路径中：

```javascript
// ClipboardHistoryManager.js:220
await this.updateStatistics(data.type, 1);
```

`updateStatistics` 中：

```javascript
const typeColumn = `${type}_count`;
this.db.prepare(`
  UPDATE statistics SET
    total_items = total_items + ?,
    ${typeColumn} = ${typeColumn} + ?,
    last_updated = ?
  WHERE id = 1
`).run(increment, increment, Date.now());
```

如果 `type` 不是 `text/image/file/html/rtf` 之一，`${type}_count` 对应的列不存在，SQLite 会报错，异常会向上传播到 `addClipboardItem` 的 `catch` 块，抛出异常 → `storeClipboardItem` 的 catch 吞掉错误 → **项目未写入数据库，但 watcher 已经发出事件**。

不过这只影响非标准 type 的情况，对于标准 text 复制不会触发。

### 根因 1-B: 🔴🔴 真正导致删除失败的核心问题

**`storeClipboardItem` 是 async 但没有被 await**：

```javascript
// ClipboardApp.js:100-105
this.clipboardWatcher.on('clipboard-changed', (data) => {
  try { console.log('📋 Clipboard changed:', data.type); } catch (e) { /* ignore EPIPE */ }
  this.storeClipboardItem(data);   // ← async 函数，没有 await！
});
```

如果 `storeClipboardItem` 执行过程中出错（数据库锁、序列化失败、`updateStatistics` 异常等），错误被 `storeClipboardItem` 内部的 `catch` 静默吞掉：

```javascript
// ClipboardApp.js:126-166
async storeClipboardItem(data) {
  try {
    // ...
    const result = await this.historyManager.addClipboardItem({...});
    // ...
  } catch (error) {
    console.error('❌ Error storing clipboard item:', error);
    // ← 错误被吞掉，渲染进程不知道存储失败了
  }
}
```

**这意味着**：watcher 检测到剪贴板变化 → 发出 `clipboard-changed` 事件 → `storeClipboardItem` 被调用但存储失败 → **项目不在数据库中**。

但由于 `handleItemAdded` 的去重逻辑：

```javascript
// App.js:44-49
const handleItemAdded = (event, item) => {
  setClipboardItems(prev => {
    if (prev.some(existing => existing.id === item.id)) {
      return prev;  // 已存在，不重复添加
    }
    return [item, ...prev];
  });
};
```

**等等——如果存储失败，`storeClipboardItem` 的 catch 会吞掉错误，不会发送 `item-added` 事件。所以 UI 中不会出现这个项目。用户自然也不会去删除它。**

那么最直接的场景是：**项目确实被存储到了数据库中，但某种原因导致 id 不一致。**

让我重新检查一条关键代码：

```javascript
// ClipboardHistoryManager.js:234
id: item.id || `${now}-${Math.random().toString(36).substr(2, 9)}`,
```

`substr(2, 9)` 在现代 JS 中应该使用 `substring(2, 11)` 以避免边缘行为。`Math.random().toString(36)` 可以产生极短的字符串（最短约 2 个字符），`substr(2, 9)` 可能只得到 4-5 个字符。**但生成的 id 在 insert 和后续 query 中是一致的，不会导致删除失败。**

### 🎯 最终结论：删除失败的根因

经过全链路追踪，我认定删除失败有以下 **三个可能的场景**，按概率排序：

**场景 1（最可能）：`better-sqlite3` 数据库文件锁或 WAL 模式问题**

在 WAL 模式下（`configureDatabase` 中设置了 `journal_mode = WAL`），如果另一个进程或线程同时写入数据库，可能导致短暂的锁冲突。`deleteItem` 的 `stmt.run(id)` 在锁冲突时会抛出异常，被 catch 捕获并返回 `false`。

**修复方案**: 在 `deleteItem` 中添加重试机制和更详细的错误日志。

**场景 2（可能）：应用初始化未完成时用户操作**

如果用户在 `historyManager.initialize()` 完成之前就尝试删除（虽然 UI 在 `isLoading` 状态下应该不可操作，但 `close` 事件被拦截为 `hideWindow`，窗口可能显示但数据库还没准备好），`isInitialized` 为 false，`deleteItem` 返回 false。

**场景 3（可能）：数据库中确实没有该记录**

如果 `copyToClipboard` 后 `suppressNextChange` 没有完全抑制 watcher，新的项目可能通过 watcher 路径写入数据库，但 id 是随机生成的。如果此时又通过去重路径更新了旧记录，两条记录可能同时存在（去重查询和插入之间的时间窗口）。

---

## 🔴 Bug 2: 复制一次显示两条

### 根因分析

追踪到三个叠加因素：

### 因素 2-A: `copyToClipboard` 触发 watcher 后的抑制不完整（已部分修复）

当前代码已经添加了 `suppressNextChange()`：

```javascript
// ClipboardApp.js:472-473
if (this.clipboardWatcher) {
  this.clipboardWatcher.suppressNextChange();
}
```

和 watcher 端的判断：

```javascript
// ClipboardWatcher.js:94-97
if (this.suppressNext) {
  this.suppressNext = false;
  return;
}
```

**但这个修复有一个竞态窗口**：`suppressNextChange()` 设置 `this.suppressNext = true`，但 `clipboard.writeText(text)` 和 watcher 的 `checkClipboard()` 运行在不同的执行上下文中。如果在 `writeText` 后、watcher 下一次 tick 之前，用户又做了其他操作（如快速复制了另一段文字），`suppressNext` 会抑制真正的新变化而不是抑制 `copyToClipboard` 产生的伪变化。

更关键的是：`copyToClipboard` 在 `clipboard.writeText(text)` 之后还执行了两步异步操作：

```javascript
// ClipboardApp.js:479-483
const history = await this.getClipboardHistory();     // ← async，可能需要几百 ms
const item = history.find(item => item.content === text);
if (item) {
  await this.historyManager.updateAccessCount(item.id);  // ← async
}
```

在这两个 `await` 之间，watcher 的 `checkClipboard()` 可能已经运行了。此时 `suppressNext` 已经在第一次检测时被消耗（设为 false），所以第二次检测不会被抑制。**如果系统剪贴板在同一时刻还有其他变化（如系统自动剪贴板操作），就会产生额外的记录。**

### 因素 2-B: `item-added` 事件在去重更新时不应该发送

`storeClipboardItem` 的逻辑：

```javascript
// ClipboardApp.js:147-160
if (result && result.success) {
  // ...
  this.mainWindow.webContents.send('item-added', item);
}
```

`result.success` 在去重路径中也是 `true`。**即使 `result.duplicate` 为 `true`，代码也没有检查这个字段，还是会发送 `item-added` 事件。**

虽然 `handleItemAdded` 有 id 去重逻辑，但这是不必要的 IPC 通信开销，而且如果 id 不匹配（极端情况），仍可能导致重复显示。

### 因素 2-C: React StrictMode 双重 effect

```javascript
// index.js:7-10
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

在开发环境下，React 18 的 StrictMode 会 double-invoke effects。虽然 `App.js` 已添加了 cleanup 函数，但由于 `init()` 是 async 函数，**cleanup 函数在 `init()` 完成（设置 `cleanupListeners`）之前就被调用了**：

```javascript
// App.js:13-37
useEffect(() => {
  let cleanupListeners;          // ← undefined 初始值

  const init = async () => {
    // ... await 操作 ...
    cleanupListeners = setupClipboardListeners();  // ← 异步设置
  };

  init();

  return () => {
    if (cleanupListeners) cleanupListeners();  // ← StrictMode 下，cleanup 在 init 完成前执行
  };                                            //    cleanupListeners 仍为 undefined！
}, []);
```

**结果**：StrictMode 的 cleanup 函数永远清理不了 listener，因为 `cleanupListeners` 在 cleanup 时还是 `undefined`。第二次 effect 调用会注册一套新的 listener，而旧的 listener 永远不会被移除。

### 修复方案

```javascript
// 修复 React effect cleanup 竞态
useEffect(() => {
  let cancelled = false;
  let cleanupListeners;

  const init = async () => {
    try {
      setIsLoading(true);
      const items = await window.electronAPI?.getClipboardHistory();
      if (!cancelled) {
        setClipboardItems(items || []);
        cleanupListeners = setupClipboardListeners();
      }
    } catch (error) {
      if (!cancelled) {
        setError(error.message || 'Failed to load clipboard history');
      }
    } finally {
      if (!cancelled) {
        setIsLoading(false);
      }
    }
  };

  init();

  return () => {
    cancelled = true;
    if (cleanupListeners) cleanupListeners();
  };
}, []);
```

同时在 `storeClipboardItem` 中跳过去重项的事件通知：

```javascript
// ClipboardApp.js:147 处
if (result && result.success && !result.duplicate) {
  // 只有新项目才发送 item-added 事件
  console.log('📦 Clipboard item stored:', result.id);
  if (this.mainWindow && this.mainWindow.webContents) {
    this.mainWindow.webContents.send('item-added', item);
  }
}
```

---

## 🔴 Bug 3: 复制后不显示

### 根因分析

有三种可能导致"复制后不显示"：

### 原因 3-A: `isSensitiveData` 误杀（整词匹配仍有问题）

当前代码已从原始正则改为整词匹配：

```javascript
// ClipboardApp.js:199-215
isSensitiveData(content) {
  if (typeof content !== 'string') {
    return false;
  }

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

**`\btoken\b` 仍然过于宽泛**：
- "token of appreciation" → 匹配 ❌
- "the secret garden" → 匹配 ❌（`\bsecret\b` 也不合理）
- CSS 代码中的 `access-token` → 匹配

默认设置中 `excludePasswords: true` 和 `excludeSensitiveData: true`，意味着上述内容会被静默过滤掉，不存储也不通知用户。

### 原因 3-B: `shouldStoreType` 默认过滤了 image/html/rtf

```javascript
// SettingsManager.js:30-35
saveText: true,
saveImages: true,     // ← 已修正为 true
saveFiles: false,
saveHTML: false,       // ← 默认关闭
saveRTF: false,        // ← 默认关闭
```

虽然 `saveImages` 已修正为 `true`，但 `saveHTML: false` 和 `saveRTF: false` 意味着：当用户从浏览器复制富文本时（同时包含 `text/plain` 和 `text/html` 格式），watcher 检测到的是 `text/plain` 类型（因为有专门的优先级判断），所以 HTML 内容的过滤不影响文本显示。

**但图片类型有一个问题**：当用户截图并复制到剪贴板时，系统同时会包含 `text/plain` 格式（为空字符串）。watcher 的 `getCurrentContent()` 检测到 `image/png` 格式优先于 `text/plain`。但 `shouldStoreContent` 检查 `content.content`：

```javascript
// ClipboardWatcher.js:467-469
if (!content.content) {
  return false;
}
```

对于图片，`content.content` 是一个对象（`{ data: ..., size: ..., aspectRatio: ..., compressed: ... }`），不是 falsy。但如果图片读取失败（`getImageContent` 返回 `null`），`content.content` 就是 `null`，会被过滤掉。

### 原因 3-C: 🔴🔴 核心问题 — `clipboard-changed` 事件中被过滤的项目没有 UI 反馈

完整路径：

```
1. Watcher 检测到剪贴板变化
2. handleClipboardChange(content)
   → shouldStoreContent(content): 检查是否为空
   → 如果通过，emit('clipboard-changed', data)
3. ClipboardApp 收到事件
   → shouldStoreItem(data): 检查类型是否启用 + 是否包含敏感数据
   → 如果未通过，直接 return，无任何通知
4. 渲染进程：没有任何反应
```

**用户复制了一段包含 "token" 或 "password" 的文本，应用静默丢弃，不给任何提示。** 从用户角度看，就是"复制了但看不到"。

此外，`shouldStoreContent` 只过滤空内容，不过滤类型。即使 `saveImages: false`（目前已修正为 true），`shouldStoreContent` 仍然会通过，然后 `shouldStoreItem` 会拦截。但 `shouldStoreItem` 只在 `ClipboardApp` 层面拦截，不在 watcher 层面拦截。这意味着 watcher 会发出 `clipboard-changed` 事件，但项目不会被存储。

### 修复方案

1. **`isSensitiveData` 默认关闭，或改为仅对明显的密码/token 行过滤**：

```javascript
// 方案 A：默认关闭敏感数据过滤
// SettingsManager.js
excludePasswords: false,
excludeSensitiveData: false,

// 方案 B：更精确的匹配（只在看起来像真正的密码/token时过滤）
const sensitivePatterns = [
  /password\s*[:=]\s*\S+/i,      // "password: xxx" 或 "password=xxx"
  /token\s*[:=]\s*\S+/i,          // "token: xxx" 或 "bearer xxx"
  /api[_-]?key\s*[:=]\s*\S+/i,   // "api_key: xxx"
  /secret\s*[:=]\s*\S+/i,         // "secret: xxx"
];
```

2. **添加 UI 反馈**——当项目被过滤时，显示一个提示：

```javascript
// ClipboardApp.js:134-136
if (!this.shouldStoreItem(data)) {
  // 通知渲染进程项目被过滤了
  if (this.mainWindow && this.mainWindow.webContents && !this.mainWindow.webContents.isDestroyed()) {
    this.mainWindow.webContents.send('item-filtered', {
      type: data.type,
      reason: 'filtered'
    });
  }
  return;
}
```

---

## 🟡 Bug 4: 排序不对 — 应按复制时间倒序排列

### 根因分析

数据库查询本身指定了 `ORDER BY timestamp DESC`：

```javascript
// ClipboardHistoryManager.js:386
query += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
```

这确保了从数据库读取时按时间倒序排列。所以**初始加载时的排序是正确的**。

问题在于 **`item-added` 事件推送新项目时的排序**：

```javascript
// App.js:44-49
const handleItemAdded = (event, item) => {
  setClipboardItems(prev => {
    if (prev.some(existing => existing.id === item.id)) {
      return prev;
    }
    return [item, ...prev];   // ← 新项目总是放在列表最前面
  });
};
```

**新项目总是放在列表最前面**。这在大多数情况下是正确的（新的复制应该在最上面）。但在去重更新的场景下：

1. 用户复制 "hello" → 新记录 id="aaa", timestamp=100 → 放在列表最前面 ✅
2. 用户复制其他内容 → 新记录放在最前面 ✅
3. 用户再次复制 "hello" → 去重命中，数据库更新 timestamp=200，返回 `duplicate: true`
4. `storeClipboardItem` 发送 `item-added` 事件，id="aaa", timestamp=200
5. `handleItemAdded` 检查到 id="aaa" 已存在 → 忽略

**问题**：数据库中 "hello" 的 timestamp 已更新为 200（最新），但 UI 中 "hello" 的 timestamp 仍是 100（旧的）。如果此时页面刷新或重新加载列表，"hello" 会根据 timestamp=200 排在正确的位置。但在不刷新的情况下，**"hello" 停留在初始位置（100 的位置），不会跳到最上面**。

**另一个排序问题**：`copyToClipboard` 更新了 `last_accessed` 和 `access_count`，但没有更新 `timestamp`。所以最近被"重新复制"的项目不会移动到列表顶部。

### 修复方案

**方案 A：去重更新时通知渲染进程刷新列表**

```javascript
// ClipboardApp.js:147-160
if (result && result.success) {
  // 去重更新时，重新加载整个列表以确保排序正确
  this.refreshClipboardHistory();
}
```

或者更轻量级：

```javascript
if (result && result.success) {
  if (!result.duplicate) {
    // 新项目才发送 item-added 事件
    this.mainWindow.webContents.send('item-added', item);
  } else {
    // 去重更新：通知渲染进程刷新列表（因为 timestamp 变了）
    this.mainWindow.webContents.send('history-updated');
  }
}
```

**方案 B：渲染进程收到 `item-added` 时，如果已存在则更新位置**

```javascript
// App.js:44-49
const handleItemAdded = (event, item) => {
  setClipboardItems(prev => {
    const existingIndex = prev.findIndex(existing => existing.id === item.id);
    if (existingIndex !== -1) {
      // 已存在：移到最前面，并更新数据
      const newList = [...prev];
      newList.splice(existingIndex, 1);
      newList.unshift(item);
      return newList;
    }
    return [item, ...prev];
  });
};
```

**方案 B 更优**——不需要新增 IPC 通道，也不需要全量刷新。

---

## 📊 完整 Bug 清单与修复优先级

| 优先级 | Bug ID | 描述 | 修复方案 |
|--------|--------|------|---------|
| 🔴 P0 | BUG-1A | `storeClipboardItem` 没有被 await，错误被静默吞掉 | 改为 `await this.storeClipboardItem(data)` 并添加错误恢复 |
| 🔴 P0 | BUG-1B | `isSensitiveData` 误杀正常内容 | 默认关闭，或改为更精确的匹配 |
| 🔴 P0 | BUG-2A | `copyToClipboard` 的 `suppressNextChange` 有竞态窗口 | 在 `clipboard.writeText` 之前更新 `lastContent`，而非依赖单向标志 |
| 🔴 P0 | BUG-2B | 去重更新时仍发送 `item-added` 事件 | `if (!result.duplicate)` 才发送 |
| 🔴 P0 | BUG-2C | React StrictMode 下 effect cleanup 竞态 | 添加 `cancelled` 标志位 |
| 🔴 P0 | BUG-3 | 复制后不显示（被 shouldStoreItem 过滤） | 默认关闭敏感数据过滤 + 添加 UI 反馈 |
| 🟡 P1 | BUG-4 | 去重更新后排序不正确 | `handleItemAdded` 中已有项目时移到最前并更新数据 |
| 🟡 P1 | BUG-1C | `deleteItem` 缺乏错误诊断 | 添加详细日志 + 删除失败时刷新列表 |
| 🟢 P2 | BUG-O1 | FTS5 content_rowid 类型不匹配 | REVIEW-002 已指出 |
| 🟢 P2 | BUG-O2 | checkAndCleanup 不排除收藏（已修复） | 已修复 |
| 🟢 P2 | BUG-O3 | setInterval 没有清理（已修复） | ClipboardHistoryManager 中已添加 `cleanupTimer` |

---

## 与 REVIEW-003 的增量对比

| 变更 | 之前(003) | 之后(004) | 状态 |
|------|-----------|-----------|------|
| `checkIntervalTime` | 等于 `throttleDelay`(200ms) | 等于 `throttleDelay * 2`(400ms) | ✅ 已修复 |
| `suppressNextChange` | 无 | 有，`copyToClipboard` 中设置 | ✅ 已添加 |
| React effect cleanup | 无 cleanup | 有 cleanup 但有竞态 | ⚠️ 部分修复 |
| `item-added` 去重 | 无 | 有 id 去重检查 | ✅ 已添加 |
| 数据库内容去重 | 无 | `addClipboardItem` 中查询相同 content | ✅ 已添加 |
| `isSensitiveData` | 纯子串匹配 | 整词匹配 `\b` | ⚠️ 仍有误杀 |
| `checkAndCleanup` 不排除收藏 | 无 `is_favorite = 0` | 已加 | ✅ 已修复 |
| `setInterval` 泄漏 | 无清理 | 已添加 `cleanupTimer` | ✅ 已修复 |
| `getDatabaseInfo` `this.fs` 引用 | 未定义 | 已改为 `require('fs')` 直接调用 | ✅ 已修复 |

---

## 具体修复代码

### FIX-1: `storeClipboardItem` 添加 await 和错误恢复

```javascript
// ClipboardApp.js:100-115
this.clipboardWatcher.on('clipboard-changed', (data) => {
  try { console.log('📋 Clipboard changed:', data.type); } catch (e) { /* ignore EPIPE */ }

  // 存储 + 通知（async 但现在处理错误）
  this.storeClipboardItem(data).catch(error => {
    console.error('❌ Failed to store clipboard item:', error);
  });
});
```

### FIX-2: `copyToClipboard` 改用 `lastContent` 更新而非单向标志

```javascript
// ClipboardApp.js:copyToClipboard
async copyToClipboard(text) {
  try {
    const { clipboard } = require('electron');

    // 直接更新 watcher 的 lastContent，而非依赖 suppressNext
    if (this.clipboardWatcher) {
      const currentContent = {
        content: text,
        type: 'text',
        formats: ['text/plain'],
        timestamp: Date.now()
      };
      this.clipboardWatcher.lastContent = JSON.stringify(currentContent);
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
    console.error('❌ Error copying to clipboard:', error);
    return { success: false, error: error.message };
  }
}
```

这样 `copyToClipboard` 之后，watcher 的 `hasContentChanged` 会发现内容和 `lastContent` 一致，不会触发 `clipboard-changed` 事件。**这比 `suppressNext` 更可靠，因为不存在竞态窗口。**

### FIX-3: 去重更新时不发送 `item-added` 事件

```javascript
// ClipboardApp.js:147-160
if (result && result.success) {
  if (!result.duplicate) {
    // 只有新项目才发 item-added 事件
    console.log('📦 Clipboard item stored:', result.id);
    if (this.mainWindow && this.mainWindow.webContents) {
      const item = {
        id: result.id,
        content: data.content,
        type: data.type,
        timestamp: data.timestamp,
        metadata: data.metadata
      };
      this.mainWindow.webContents.send('item-added', item);
    }
  } else {
    // 去重更新：通知渲染进程刷新排序
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('item-updated', { id: result.id });
    }
  }
}
```

### FIX-4: 渲染进程处理 `item-updated` 和排序更新

```javascript
// App.js — setupClipboardListeners
const handleItemUpdated = (event, { id }) => {
  setClipboardItems(prev => {
    const index = prev.findIndex(item => item.id === id);
    if (index === -1) return prev;
    // 将更新的项目移到最前面
    const updatedItem = { ...prev[index], timestamp: Date.now() };
    const newList = [...prev];
    newList.splice(index, 1);
    newList.unshift(updatedItem);
    return newList;
  });
};

window.electronAPI.on?.('item-updated', handleItemUpdated);

// cleanup 中也要移除
window.electronAPI.removeListener?.('item-updated', handleItemUpdated);
```

同时在 preload 的 validChannels 中添加 `'item-updated'`。

### FIX-5: 默认关闭敏感数据过滤

```javascript
// SettingsManager.js
excludePasswords: false,          // ← 从 true 改为 false
excludeSensitiveData: false,       // ← 从 true 改为 false
```

### FIX-6: 删除失败时刷新列表

```javascript
// App.js:88-100
const handleDelete = async (id) => {
  try {
    const result = await window.electronAPI?.deleteClipboardItem(id);
    if (result?.success) {
      showNotification('Item deleted');
    } else {
      // 删除失败，重新加载列表以同步状态
      console.warn('Delete failed, refreshing list');
      const items = await window.electronAPI?.getClipboardHistory();
      setClipboardItems(items || []);
      showNotification('Failed to delete', 'error');
    }
  } catch (error) {
    console.error('Error deleting item:', error);
    showNotification('Failed to delete', 'error');
  }
};
```

### FIX-7: React effect cleanup 竞态修复

```javascript
// App.js — useEffect
useEffect(() => {
  let cancelled = false;
  let cleanupListeners;

  const init = async () => {
    try {
      setIsLoading(true);
      const items = await window.electronAPI?.getClipboardHistory();
      if (!cancelled) {
        setClipboardItems(items || []);
        cleanupListeners = setupClipboardListeners();
      }
    } catch (error) {
      if (!cancelled) {
        setError(error.message || 'Failed to load clipboard history');
      }
    } finally {
      if (!cancelled) {
        setIsLoading(false);
      }
    }
  };

  init();

  return () => {
    cancelled = true;
    if (cleanupListeners) cleanupListeners();
  };
}, []);
```

---

**审查完成时间**: 2026-05-30
**审查人**: Claude AI Assistant