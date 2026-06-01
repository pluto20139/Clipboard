const Store = require('electron-store');
const path = require('path');
const { app } = require('electron');

class SettingsManager {
  constructor() {
    this.store = new Store({
      name: 'clipboard-manager-settings',
      defaults: this.getDefaultSettings()
    });

    console.log('⚙️  Settings manager initialized');
  }

  // 获取默认设置
  getDefaultSettings() {
    return {
      // 通用设置
      theme: 'system',
      language: 'zh',
      autoStart: true,
      startMinimized: false,

      // 剪贴板设置 - 按PRD要求配置
      maxItems: 30,          // PRD要求：最多保存30条记录
      autoClear: true,
      clearAfterDays: 1,     // PRD要求：保存1天(24小时)
      excludePatterns: [],

      // 数据类型设置 - 按PRD只支持文本和图片
      saveText: true,        // PRD要求：支持文本
      saveImages: true,      // PRD要求：支持图片
      saveFiles: false,      // PRD未要求
      saveHTML: false,       // PRD未要求
      saveRTF: false,        // PRD未要求

      // 快捷键设置 - 简化PRD要求的快捷键
      hotkeys: {
        toggleApp: 'CommandOrControl+Shift+V',
        clearHistory: 'CommandOrControl+Shift+C'
      },

      // 窗口设置 - 简化为PRD要求的简洁界面
      window: {
        width: 600,          // 缩小窗口尺寸符合简洁界面
        height: 500,
        x: null,
        y: null,
        maximized: false,
        alwaysOnTop: false
      },

      // 隐私设置
      encryptData: false,
      excludePasswords: false,
      excludeSensitiveData: false,

      // 通知设置 - 简化PRD要求
      showNotifications: true,
      notificationSound: false,

      // 性能设置 - 按PRD要求优化性能
      throttleDelay: 200,   // 减少延迟提高响应速度
      maxMemoryUsage: 50    // PRD要求：内存占用不超过50MB
    };
  }

  // 获取所有设置
  getAll() {
    return this.store.store;
  }

  // 获取单个设置
  get(key, defaultValue = null) {
    return this.store.get(key, defaultValue);
  }

  // 设置单个值
  set(key, value) {
    this.store.set(key, value);
    console.log(`⚙️  Setting updated: ${key}`);
    return true;
  }

  // 批量设置
  setMany(settings) {
    Object.keys(settings).forEach(key => {
      this.set(key, settings[key]);
    });
    return true;
  }

  // 删除设置
  delete(key) {
    this.store.delete(key);
    console.log(`⚙️  Setting deleted: ${key}`);
    return true;
  }

  // 重置为默认设置
  resetToDefaults() {
    const defaults = this.getDefaultSettings();
    this.store.clear();
    Object.keys(defaults).forEach(key => {
      this.store.set(key, defaults[key]);
    });
    console.log('⚙️  Settings reset to defaults');
    return true;
  }

  // 导出设置
  exportSettings() {
    const settings = this.getAll();
    return JSON.stringify(settings, null, 2);
  }

  // 导入设置
  importSettings(settingsJSON) {
    try {
      const settings = JSON.parse(settingsJSON);
      this.setMany(settings);
      console.log('⚙️  Settings imported successfully');
      return true;
    } catch (error) {
      console.error('❌ Error importing settings:', error);
      return false;
    }
  }

  // 验证设置
  validateSettings(settings) {
    const errors = [];

    // 验证最大项目数 - 按PRD要求调整为30条
    if (settings.maxItems !== undefined) {
      if (typeof settings.maxItems !== 'number' ||
          settings.maxItems < 10 ||
          settings.maxItems > 100) {
        errors.push('maxItems must be between 10 and 100');
      }
    }

    // 验证清除天数 - 按PRD要求调整为1天
    if (settings.clearAfterDays !== undefined) {
      if (typeof settings.clearAfterDays !== 'number' ||
          settings.clearAfterDays < 1 ||
          settings.clearAfterDays > 7) {
        errors.push('clearAfterDays must be between 1 and 7');
      }
    }

    // 验证主题
    if (settings.theme !== undefined) {
      const validThemes = ['system', 'light', 'dark'];
      if (!validThemes.includes(settings.theme)) {
        errors.push('theme must be one of: system, light, dark');
      }
    }

    // 验证窗口尺寸
    if (settings.window !== undefined) {
      if (settings.window.width !== undefined) {
        if (typeof settings.window.width !== 'number' ||
            settings.window.width < 400 ||
            settings.window.width > 4000) {
          errors.push('window.width must be between 400 and 4000');
        }
      }

      if (settings.window.height !== undefined) {
        if (typeof settings.window.height !== 'number' ||
            settings.window.height < 300 ||
            settings.window.height > 4000) {
          errors.push('window.height must be between 300 and 4000');
        }
      }
    }

    return errors;
  }

  // 安全设置
  setSafe(key, value) {
    const settings = { [key]: value };
    const errors = this.validateSettings(settings);

    if (errors.length > 0) {
      console.error('❌ Validation errors:', errors);
      return { success: false, errors };
    }

    this.set(key, value);
    return { success: true };
  }

  // 获取设置路径
  getPath() {
    return this.store.path;
  }

  // 监听设置变化（electron-store 的 onDidChange 需传入 key 字符串）
  onChanged(key, callback) {
    if (typeof key === 'string' && typeof callback === 'function') {
      this.store.onDidChange(key, callback);
    }
  }
}

// 创建单例实例
let settingsInstance = null;

function getSettingsManager() {
  if (!settingsInstance) {
    settingsInstance = new SettingsManager();
  }
  return settingsInstance;
}

module.exports = {
  SettingsManager,
  getSettingsManager
};