const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // 剪贴板操作
  getClipboardHistory: () => ipcRenderer.invoke('get-clipboard-history'),
  searchClipboardHistory: (query) => ipcRenderer.invoke('search-clipboard-history', query),
  addClipboardItem: (item) => ipcRenderer.invoke('add-clipboard-item', item),
  clearClipboardHistory: () => ipcRenderer.invoke('clear-clipboard-history'),
  copyToClipboard: (content, type) => ipcRenderer.invoke('copy-to-clipboard', content, type),
  deleteClipboardItem: (id) => ipcRenderer.invoke('delete-clipboard-item', id),
  toggleFavorite: (id) => ipcRenderer.invoke('toggle-favorite', id),
  getClipboardItem: (id) => ipcRenderer.invoke('get-clipboard-item', id),

  // 统计操作
  getStatistics: () => ipcRenderer.invoke('get-statistics'),

  // 数据导出导入
  exportClipboardData: () => ipcRenderer.invoke('export-clipboard-data'),
  importClipboardData: (data) => ipcRenderer.invoke('import-clipboard-data', data),

  // 设置操作
  getSettings: () => ipcRenderer.invoke('get-settings'),
  updateSettings: (settings) => ipcRenderer.invoke('update-settings', settings),
  resetSettings: () => ipcRenderer.invoke('reset-settings'),

  getPlatform: () => process.platform,

  // 窗口控制
  toggleWindow: () => ipcRenderer.invoke('toggle-window'),
  showWindow: () => ipcRenderer.invoke('show-window'),
  hideWindow: () => ipcRenderer.invoke('hide-window'),

  // 监听器状态
  getWatcherStatus: () => ipcRenderer.invoke('get-watcher-status'),
  checkClipboardNow: () => ipcRenderer.invoke('check-clipboard-now'),
  getDatabaseInfo: () => ipcRenderer.invoke('get-database-info'),

  // 事件监听
  on: (channel, callback) => {
    const validChannels = ['item-added', 'item-deleted', 'item-updated', 'history-cleared', 'clipboard-changed', 'clipboard-error'];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, callback);
    }
  },
  removeListener: (channel, callback) => {
    const validChannels = ['item-added', 'item-deleted', 'item-updated', 'history-cleared', 'clipboard-changed', 'clipboard-error'];
    if (validChannels.includes(channel)) {
      ipcRenderer.removeListener(channel, callback);
    }
  },
  removeAllListeners: (channel) => {
    const validChannels = ['item-added', 'item-deleted', 'item-updated', 'history-cleared', 'clipboard-changed', 'clipboard-error'];
    if (validChannels.includes(channel)) {
      ipcRenderer.removeAllListeners(channel);
    }
  }
});