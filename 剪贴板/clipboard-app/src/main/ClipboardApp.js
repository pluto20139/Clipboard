const { app, BrowserWindow, globalShortcut, ipcMain, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const { ClipboardWatcher } = require('./ClipboardWatcher');
const { getClipboardHistoryManager } = require('./ClipboardHistoryManager');
const { getSettingsManager } = require('./SettingsManager');

class ClipboardApp {
  constructor() {
    this.mainWindow = null;
    this.clipboardWatcher = null;
    this.isWindowVisible = false;
    this.historyManager = null;
    this.settingsManager = null;
    this.isCleaningUp = false;
    this.tray = null;
  }

  // 初始化应用
  async initialize() {
    try {
      console.log('🚀 Initializing Clipboard Manager...');

      // 初始化数据管理器
      this.historyManager = getClipboardHistoryManager();
      this.settingsManager = getSettingsManager();

      // 初始化数据库
      await this.historyManager.initialize();

      // 创建主窗口
      await this.createMainWindow();

      // 设置系统托盘
      this.setupTray();

      // 设置剪贴板监听
      this.setupClipboardWatcher();

      // 设置全局快捷键
      this.setupGlobalShortcuts();

      // 设置 IPC 处理器
      this.setupIPCHandlers();

      // 设置应用事件
      this.setupAppEvents();

      console.log('✅ Clipboard Manager initialized successfully');
    } catch (error) {
      console.error('❌ Error initializing application:', error);
      throw error;
    }
  }

  // 创建主窗口
  async createMainWindow() {
    const settings = this.settingsManager.getAll();
    const windowSettings = settings.window || {};

    this.mainWindow = new BrowserWindow({
      width: windowSettings.width || 600,
      height: windowSettings.height || 500,
      minWidth: 400,
      minHeight: 300,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        enableRemoteModule: false,
        preload: path.join(__dirname, '../preload/index.js')
      },
      icon: path.join(__dirname, '../../public/icons/icon.png'),
      show: false,
      frame: true,
      titleBarStyle: 'default',
      resizable: true
    });

    // 加载本地编译好的文件
    const indexPath = path.join(__dirname, '../../public/index.html');
    console.log('📄 Loading app from:', indexPath);
    this.mainWindow.loadFile(indexPath);

    // Window events
    this.mainWindow.once('ready-to-show', () => {
      this.mainWindow.show();
      this.isWindowVisible = true;
    });

    this.mainWindow.on('close', (event) => {
      event.preventDefault();
      this.hideWindow();
    });

    this.mainWindow.on('closed', () => {
      this.mainWindow = null;
      this.isWindowVisible = false;
    });
  }

  // 设置系统托盘
  setupTray() {
    try {
      const iconPath = path.join(__dirname, '../../public/icons/tray-icon.png');
      let icon = nativeImage.createFromPath(iconPath);

      if (icon.isEmpty()) {
        // 回退：用内置方法生成简单图标
        icon = this.generateDefaultIcon();
        if (!icon) return;
      }

      // macOS 上使用 template image 模式（自动适配深/浅色菜单栏）
      if (process.platform === 'darwin') {
        const templatePath = path.join(__dirname, '../../public/icons/tray-icon-template.png');
        const templateIcon = nativeImage.createFromPath(templatePath);
        if (!templateIcon.isEmpty()) {
          templateIcon.setTemplateImage(true);
          icon = templateIcon;
        }
      }

      this.tray = new Tray(icon);
      this.tray.setToolTip('剪剪板');

      this.tray.setContextMenu(Menu.buildFromTemplate([
        {
          label: '显示/隐藏',
          click: () => this.toggleWindow()
        },
        { type: 'separator' },
        {
          label: '退出',
          click: () => {
            app.quit();
          }
        }
      ]));

      this.tray.on('click', () => {
        this.toggleWindow();
      });
    } catch (e) {
      // 托盘创建失败不阻塞主流程
    }
  }

  generateDefaultIcon() {
    try {
      const size = 22;
      const buf = Buffer.alloc(size * size * 4);
      const cx = size / 2, cy = size / 2, r = size / 2 - 1;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dist = Math.sqrt((x - cx + 0.5) ** 2 + (y - cy + 0.5) ** 2);
          const i = (y * size + x) * 4;
          if (dist <= r) {
            buf[i] = 66; buf[i + 1] = 165; buf[i + 2] = 245; buf[i + 3] = 255;
          } else {
            buf[i] = 0; buf[i + 1] = 0; buf[i + 2] = 0; buf[i + 3] = 0;
          }
        }
      }
      return nativeImage.createFromBuffer(buf, { width: size, height: size });
    } catch (e) {
      return null;
    }
  }

  // 设置剪贴板监听
  setupClipboardWatcher() {
    this.clipboardWatcher = new ClipboardWatcher();

    // 监听剪贴板变化
    this.clipboardWatcher.on('clipboard-changed', (data) => {
      try { console.log('📋 Clipboard changed:', data.type); } catch (e) { /* ignore EPIPE */ }

      this.storeClipboardItem(data).catch(error => {
        console.error('❌ Failed to store clipboard item:', error);
      });
    });

    // 监听错误
    this.clipboardWatcher.on('error', (error) => {
      try { console.error('❌ Clipboard watcher error:', error); } catch (e) { /* ignore */ }

      if (this.mainWindow && this.mainWindow.webContents && !this.mainWindow.webContents.isDestroyed()) {
        try {
          this.mainWindow.webContents.send('clipboard-error', error.message);
        } catch (e) {
          // ignore
        }
      }
    });

    // 启动监听
    this.clipboardWatcher.start();
    console.log('📋 Clipboard watcher initialized');
  }

  // 存储剪贴板项目
  async storeClipboardItem(data) {
    try {
      if (!this.historyManager) {
        console.error('❌ History manager not initialized');
        return;
      }

      // 检查是否应该存储此项目
      if (!this.shouldStoreItem(data)) {
        return;
      }

      // 添加到历史记录
      const result = await this.historyManager.addClipboardItem({
        id: data.id,
        content: data.content,
        type: data.type,
        timestamp: data.timestamp,
        metadata: data.metadata
      });

      if (result && result.success) {
        if (!result.duplicate) {
          // 新项目：通知渲染进程添加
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
          // 去重更新：通知渲染进程刷新排序位置
          if (this.mainWindow && this.mainWindow.webContents) {
            this.mainWindow.webContents.send('item-updated', { id: result.id });
          }
        }
      }
    } catch (error) {
      console.error('❌ Error storing clipboard item:', error);
    }
  }

  // 判断是否应该存储项目
  shouldStoreItem(data) {
    // 检查内容类型设置
    const settings = this.settingsManager.getAll();

    const typeSettings = {
      text: settings.saveText,
      html: settings.saveHTML,
      rtf: settings.saveRTF,
      image: settings.saveImages,
      file: settings.saveFiles
    };

    // 检查该类型是否被禁用
    if (!typeSettings[data.type]) {
      console.log(`⏭️  Skipping ${data.type} item (disabled in settings)`);
      return false;
    }

    // 检查是否包含敏感信息（如果启用）
    if (settings.excludePasswords || settings.excludeSensitiveData) {
      if (this.isSensitiveData(data.content)) {
        console.log('🔒 Skipping sensitive data item');
        return false;
      }
    }

    return true;
  }

  // 检查是否是敏感数据（整词匹配，避免误杀）
  isSensitiveData(content) {
    if (typeof content !== 'string') {
      return false;
    }

    const sensitivePatterns = [
      /password\s*[:=]\s*\S+/i,
      /token\s*[:=]\s*\S+/i,
      /api[_-]?key\s*[:=]\s*\S+/i,
      /secret\s*[:=]\s*\S+/i,
      /credit[_-]?card\s*[:=]\s*\S+/i,
      /\bssn\s*[:=]\s*\S+/i,
      /bank[_-]?account\s*[:=]\s*\S+/i
    ];

    return sensitivePatterns.some(pattern => pattern.test(content));
  }

  // 设置全局快捷键
  setupGlobalShortcuts() {
    // 切换窗口显示/隐藏
    const toggleResult = globalShortcut.register('CommandOrControl+Shift+V', () => {
      this.toggleWindow();
    });

    if (!toggleResult) {
      console.error('❌ Failed to register toggle shortcut');
    }

    // 清空剪贴板历史
    const clearResult = globalShortcut.register('CommandOrControl+Shift+C', () => {
      this.clearClipboardHistory();
    });

    if (!clearResult) {
      console.error('❌ Failed to register clear shortcut');
    }

    console.log('⌨️  Global shortcuts registered');
  }

  // 设置 IPC 处理器
  setupIPCHandlers() {
    // 剪贴板历史相关
    ipcMain.handle('get-clipboard-history', async (event, options = {}) => {
      return this.getClipboardHistory();
    });

    ipcMain.handle('search-clipboard-history', async (event, query) => {
      return this.searchClipboardHistory(query);
    });

    ipcMain.handle('add-clipboard-item', async (event, item) => {
      return this.addClipboardItem(item);
    });

    ipcMain.handle('clear-clipboard-history', async () => {
      return this.clearClipboardHistory();
    });

    ipcMain.handle('delete-clipboard-item', async (event, id) => {
      return this.deleteClipboardItem(id);
    });

    ipcMain.handle('copy-to-clipboard', async (event, content, type) => {
      return this.copyToClipboard(content, type);
    });

    // 统计相关
    ipcMain.handle('get-statistics', async () => {
      return this.getStatistics();
    });

    // 数据导出导入
    ipcMain.handle('export-clipboard-data', async () => {
      return this.exportData();
    });

    ipcMain.handle('import-clipboard-data', async (event, data) => {
      return this.importData(data);
    });

    // 设置相关
    ipcMain.handle('get-settings', async () => {
      return this.settingsManager.getAll();
    });

    ipcMain.handle('update-settings', async (event, newSettings) => {
      try {
        // 支持批量更新设置
        if (typeof newSettings === 'object' && !Array.isArray(newSettings)) {
          for (const [key, value] of Object.entries(newSettings)) {
            this.settingsManager.set(key, value);
          }
          return { success: true };
        }
        return { success: false, error: 'Invalid settings format' };
      } catch (error) {
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('reset-settings', async () => {
      try {
        this.settingsManager.resetToDefaults();
        return { success: true };
      } catch (error) {
        return { success: false, error: error.message };
      }
    });

    // 窗口控制
    ipcMain.handle('toggle-window', async () => {
      return this.toggleWindow();
    });

    ipcMain.handle('show-window', async () => {
      this.showWindow();
      return { visible: true };
    });

    ipcMain.handle('hide-window', async () => {
      this.hideWindow();
      return { visible: false };
    });

    // 应用信息
    ipcMain.handle('get-app-info', async () => {
      return {
        name: app.getName(),
        version: app.getVersion(),
        platform: process.platform,
        electronVersion: process.versions.electron
      };
    });

    // 监听器状态
    ipcMain.handle('get-watcher-status', async () => {
      return this.clipboardWatcher ? this.clipboardWatcher.getStatus() : null;
    });

    // 手动检查剪贴板
    ipcMain.handle('check-clipboard-now', async () => {
      if (this.clipboardWatcher) {
        this.clipboardWatcher.checkNow();
        return { success: true };
      }
      return { success: false, error: 'Clipboard watcher not initialized' };
    });

    // 数据库信息
    ipcMain.handle('get-database-info', async () => {
      return this.historyManager ? this.historyManager.getDatabaseInfo() : null;
    });

    // 收藏功能
    ipcMain.handle('toggle-favorite', async (event, id) => {
      if (!this.historyManager) {
        return { success: false, error: 'History manager not initialized' };
      }

      const success = await this.historyManager.toggleFavorite(id);
      return { success };
    });

    // 获取单个项目
    ipcMain.handle('get-clipboard-item', async (event, id) => {
      if (!this.historyManager) {
        return null;
      }

      return this.historyManager.getItemById(id);
    });

    console.log('🔌 IPC handlers registered');
  }

  // 设置应用事件
  setupAppEvents() {
    app.whenReady().then(() => {
      console.log('🚀 Application ready');
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        this.createMainWindow();
      } else if (this.mainWindow) {
        this.showWindow();
      }
    });

    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        this.cleanup();
        app.quit();
      }
    });

    app.on('will-quit', () => {
      this.cleanup();
    });

    app.on('before-quit', () => {
      // 优先停止剪贴板轮询，防止 checkClipboard 在退出期间触发 I/O
      if (this.clipboardWatcher) {
        this.clipboardWatcher.stop();
      }
    });
  }

  // 获取剪贴板历史
  async getClipboardHistory() {
    try {
      if (!this.historyManager) {
        return [];
      }

      const settings = this.settingsManager.getAll();
      const result = await this.historyManager.getClipboardHistory({
        limit: settings.maxItems || 30  // 从配置读取，PRD要求30条
      });

      return result.items;
    } catch (error) {
      console.error('❌ Error getting clipboard history:', error);
      return [];
    }
  }

  // 添加剪贴板项目
  async addClipboardItem(item) {
    try {
      if (!this.historyManager) {
        return { success: false, error: 'History manager not initialized' };
      }

      const result = await this.historyManager.addClipboardItem(item);
      return result || { success: false };
    } catch (error) {
      console.error('❌ Error adding clipboard item:', error);
      return { success: false, error: error.message };
    }
  }

  // 清空剪贴板历史
  async clearClipboardHistory() {
    try {
      if (!this.historyManager) {
        return { success: false, error: 'History manager not initialized' };
      }

      const success = await this.historyManager.clearHistory();

      if (success) {
        console.log('🗑️  Clipboard history cleared');

        if (this.mainWindow && this.mainWindow.webContents) {
          this.mainWindow.webContents.send('history-cleared');
        }
      }

      return { success };
    } catch (error) {
      console.error('❌ Error clearing clipboard history:', error);
      return { success: false, error: error.message };
    }
  }

  // 复制到剪贴板
  async copyToClipboard(content, type) {
    try {
      const { clipboard, nativeImage } = require('electron');

      // 预设 watcher 的 lastContent，避免 copyToClipboard 触发伪变化
      if (this.clipboardWatcher) {
        const currentContent = {
          content: content,
          type: type || 'text',
          formats: type === 'image' ? ['image/png'] : ['text/plain'],
          timestamp: Date.now()
        };
        this.clipboardWatcher.setLastContent(currentContent);
      }

      if (type === 'image' && content && typeof content === 'object' && content.data) {
        const img = nativeImage.createFromDataURL(content.data);
        clipboard.writeImage(img);
      } else {
        clipboard.writeText(typeof content === 'string' ? content : String(content || ''));
      }

      // 需要检查类型，待确认成功则什么都不做（writeXxx 异常会直接 throw）
      return { success: true };
    } catch (error) {
      console.error('❌ Error copying to clipboard:', error);
      return { success: false, error: error.message };
    }
  }

  // 删除剪贴板项目
  async deleteClipboardItem(id) {
    try {
      if (!this.historyManager) {
        return { success: false, error: 'History manager not initialized' };
      }

      const success = await this.historyManager.deleteItem(id);

      if (success) {
        console.log('🗑️  Deleted clipboard item:', id);

        if (this.mainWindow && this.mainWindow.webContents) {
          this.mainWindow.webContents.send('item-deleted', id);
        }
      }

      return { success };
    } catch (error) {
      console.error('❌ Error deleting clipboard item:', error);
      return { success: false, error: error.message };
    }
  }

  // 搜索剪贴板历史
  async searchClipboardHistory(query) {
    try {
      if (!this.historyManager) {
        return { items: [], total: 0 };
      }

      const result = await this.historyManager.searchHistory(query, {
        limit: 50
      });

      return {
        items: result.items,
        total: result.items.length
      };
    } catch (error) {
      console.error('❌ Error searching clipboard history:', error);
      return { items: [], total: 0 };
    }
  }

  // 获取统计信息
  async getStatistics() {
    try {
      if (!this.historyManager) {
        return null;
      }

      return await this.historyManager.getStatistics();
    } catch (error) {
      console.error('❌ Error getting statistics:', error);
      return null;
    }
  }

  // 导出数据
  async exportData() {
    try {
      if (!this.historyManager) {
        return { success: false, error: 'History manager not initialized' };
      }

      const data = await this.historyManager.exportData();
      return { success: true, data };
    } catch (error) {
      console.error('❌ Error exporting data:', error);
      return { success: false, error: error.message };
    }
  }

  // 导入数据
  async importData(data) {
    try {
      if (!this.historyManager) {
        return { success: false, error: 'History manager not initialized' };
      }

      const result = await this.historyManager.importData(data);
      return { success: true, ...result };
    } catch (error) {
      console.error('❌ Error importing data:', error);
      return { success: false, error: error.message };
    }
  }

  // 显示窗口
  showWindow() {
    if (this.mainWindow) {
      this.mainWindow.show();
      this.mainWindow.focus();
      this.isWindowVisible = true;
    }
  }

  // 隐藏窗口
  hideWindow() {
    if (this.mainWindow) {
      this.mainWindow.hide();
      this.isWindowVisible = false;
    }
  }

  // 切换窗口显示
  toggleWindow() {
    if (this.isWindowVisible) {
      this.hideWindow();
    } else {
      this.showWindow();
    }
    return { visible: !this.isWindowVisible };
  }

  // 清理资源（幂等，可多次安全调用）
  cleanup() {
    if (this.isCleaningUp) return;
    this.isCleaningUp = true;

    // 退出前加固 console + stream 防护
    const noop = () => {};
    console.log = noop;
    console.error = noop;
    console.warn = noop;
    console.info = noop;
    try { process.stdout.on('error', noop); } catch (e) { /* ignore */ }
    try { process.stderr.on('error', noop); } catch (e) { /* ignore */ }

    // 注销全局快捷键
    globalShortcut.unregisterAll();

    // 停止剪贴板监听并清理资源
    if (this.clipboardWatcher) {
      this.clipboardWatcher.cleanup();
      this.clipboardWatcher = null;
    }

    // 关闭数据库连接
    if (this.historyManager) {
      this.historyManager.close();
      this.historyManager = null;
    }

    // 清理系统托盘
    try {
      if (this.tray) {
        this.tray.destroy();
        this.tray = null;
      }
    } catch (e) { /* 退出期间忽略 */ }

    // 清理窗口引用
    try {
      if (this.mainWindow) {
        if (!this.mainWindow.isDestroyed()) {
          this.mainWindow.removeAllListeners();
          this.mainWindow.close();
        }
        this.mainWindow = null;
      }
    } catch (e) { /* 退出期间忽略 */ }

    // 清理IPC监听器
    ipcMain.removeAllListeners();

    this.isWindowVisible = false;
  }

  // 获取应用实例
  getApp() {
    return {
      mainWindow: this.mainWindow,
      clipboardWatcher: this.clipboardWatcher,
      toggleWindow: () => this.toggleWindow(),
      showWindow: () => this.showWindow(),
      hideWindow: () => this.hideWindow(),
      cleanup: () => this.cleanup()
    };
  }
}

// 创建应用实例
let appInstance = null;

function createClipboardApp() {
  if (!appInstance) {
    appInstance = new ClipboardApp();
  }
  return appInstance;
}

// 应用入口
if (require.main === module) {
  const app = createClipboardApp();
  app.initialize();
}

module.exports = {
  ClipboardApp,
  createClipboardApp
};