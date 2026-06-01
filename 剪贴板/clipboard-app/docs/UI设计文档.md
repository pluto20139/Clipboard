# 剪贴板管理应用 UI 设计文档

## 1. 设计原则

### 1.1 核心理念
- **简洁直观**: 界面清晰，操作简单
- **高效实用**: 快速访问剪贴板历史
- **美观现代**: 符合当前设计趋势
- **响应式**: 适配不同屏幕尺寸

### 1.2 设计规范
- **色彩系统**: 支持深色/浅色主题
- **字体系统**: 系统默认字体，确保可读性
- **间距系统**: 8px 网格系统
- **圆角统一**: 4px、8px、12px 三种圆角
- **阴影系统**: 轻度阴影层次感

## 2. 主界面设计

### 2.1 整体布局

```
┌─────────────────────────────────────────────────────────────┐
│ ┌─────────────────────────────────────────────────────────┐ │
│ │                      Header                              │ │
│ │ ┌──────────┐ ┌─────────────────────────┐ ┌──────────┐ │ │
│ │ │  Logo    │ │        Clipboard         │ │   Theme  │ │ │
│ │ │          │ │        Manager          │ │  Toggle  │ │ │
│ │ └──────────┘ └─────────────────────────┘ └──────────┘ │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                             │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │                       Search Bar                         │ │
│ │ ┌─────────────────────────────────────────────────────┐ │ │
│ │ │ 🔍 Search clipboard items...                        │ │ │
│ │ └─────────────────────────────────────────────────────┘ │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                             │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │                    Clipboard List                        │ │
│ │ ┌─────────────────────────────────────────────────────┐ │ │
│ │ │ ┌─────────────────────────────────────────────────┐ │ │
│ │ │ │ [Content Preview]                               │ │ │
│ │ │ │ Type: Text • 2 minutes ago •                   │ │ │
│ │ │ │ ┌─────────────────────────────────────────────┐ │ │
│ │ │ │ │           Copy Button                      │ │ │
│ │ │ │ └─────────────────────────────────────────────┘ │ │ │
│ │ │ └─────────────────────────────────────────────────┘ │ │ │
│ │ │ ┌─────────────────────────────────────────────────┐ │ │
│ │ │ │ [Content Preview]                               │ │ │
│ │ │ │ Type: Text • 5 minutes ago •                   │ │ │
│ │ │ │ ┌─────────────────────────────────────────────┐ │ │
│ │ │ │ │           Copy Button                      │ │ │
│ │ │ │ └─────────────────────────────────────────────┘ │ │ │
│ │ │ └─────────────────────────────────────────────────┘ │ │ │
│ │ │ ┌─────────────────────────────────────────────────┐ │ │
│ │ │ │ [Content Preview]                               │ │ │
│ │ │ │ Type: Image • 10 minutes ago •                  │ │ │
│ │ │ │ ┌─────────────────────────────────────────────┐ │ │
│ │ │ │ │           Copy Button                      │ │ │
│ │ │ │ └─────────────────────────────────────────────┘ │ │ │
│ │ │ └─────────────────────────────────────────────────┘ │ │ │
│ │ └─────────────────────────────────────────────────────┘ │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                             │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │                       Footer                             │ │
│ │ ┌─────────────────────────────────────────────────────┐ │ │
│ │ │ Total: 156 • Text: 120 • Image: 25 • File: 11    │ │ │
│ │ └─────────────────────────────────────────────────────┘ │ │
│ └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 设计规范

#### 2.2.1 色彩系统
```css
/* Light Theme */
:root {
  --primary-color: #007bff;
  --primary-hover: #0056b3;
  --secondary-color: #6c757d;
  --success-color: #28a745;
  --danger-color: #dc3545;
  --warning-color: #ffc107;
  --info-color: #17a2b8;
  
  --bg-primary: #ffffff;
  --bg-secondary: #f8f9fa;
  --bg-tertiary: #e9ecef;
  --bg-hover: #f1f3f5;
  
  --text-primary: #212529;
  --text-secondary: #6c757d;
  --text-muted: #adb5bd;
  
  --border-color: #dee2e6;
  --border-hover: #ced4da;
  
  --shadow-sm: 0 0.125rem 0.25rem rgba(0, 0, 0, 0.075);
  --shadow: 0 0.5rem 1rem rgba(0, 0, 0, 0.15);
  --shadow-lg: 0 1rem 3rem rgba(0, 0, 0, 0.175);
}

/* Dark Theme */
.dark {
  --primary-color: #4dabf7;
  --primary-hover: #339af0;
  --secondary-color: #868e96;
  --success-color: #51cf66;
  --danger-color: #ff6b6b;
  --warning-color: #ffd43b;
  --info-color: #74c0fc;
  
  --bg-primary: #1a1a1a;
  --bg-secondary: #2d2d2d;
  --bg-tertiary: #404040;
  --bg-hover: #4a4a4a;
  
  --text-primary: #ffffff;
  --text-secondary: #b0b0b0;
  --text-muted: #808080;
  
  --border-color: #404040;
  --border-hover: #555555;
  
  --shadow-sm: 0 0.125rem 0.25rem rgba(0, 0, 0, 0.3);
  --shadow: 0 0.5rem 1rem rgba(0, 0, 0, 0.4);
  --shadow-lg: 0 1rem 3rem rgba(0, 0, 0, 0.5);
}
```

#### 2.2.2 间距系统
```css
/* Spacing Scale (8px base) */
:root {
  --spacing-xs: 0.25rem;  /* 4px */
  --spacing-sm: 0.5rem;   /* 8px */
  --spacing-md: 1rem;     /* 16px */
  --spacing-lg: 1.5rem;   /* 24px */
  --spacing-xl: 2rem;     /* 32px */
  --spacing-xxl: 3rem;    /* 48px */
  
  --border-radius-sm: 0.25rem;  /* 4px */
  --border-radius-md: 0.375rem; /* 6px */
  --border-radius-lg: 0.5rem;   /* 8px */
  --border-radius-xl: 0.75rem;  /* 12px */
  
  --font-size-xs: 0.75rem;    /* 12px */
  --font-size-sm: 0.875rem;   /* 14px */
  --font-size-base: 1rem;     /* 16px */
  --font-size-lg: 1.125rem;   /* 18px */
  --font-size-xl: 1.25rem;    /* 20px */
  --font-size-xxl: 1.5rem;    /* 24px */
}
```

#### 2.2.3 字体系统
```css
/* Typography */
:root {
  --font-family-sans: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  --font-family-mono: 'SF Mono', Monaco, Inconsolata, 'Roboto Mono', Consolas, 'Courier New', monospace;
  
  --font-weight-normal: 400;
  --font-weight-medium: 500;
  --font-weight-semibold: 600;
  --font-weight-bold: 700;
  
  --line-height-tight: 1.25;
  --line-height-base: 1.5;
  --line-height-loose: 1.75;
}
```

## 3. 组件设计

### 3.1 头部组件 (Header)

#### 3.1.1 设计稿
```
┌─────────────────────────────────────────────────────────────┐
│ ┌──────────┐ ┌─────────────────────────┐ ┌──────────┐ ┌─────┐ │
│ │          │ │                        │ │          │ │ ○ ☀ │ │
│ │  Logo    │ │      Clipboard Manager  │ │ Settings │ │     │ │
│ │          │ │                        │ │          │ │     │ │
│ └──────────┘ └─────────────────────────┘ └──────────┘ └─────┘ │
└─────────────────────────────────────────────────────────────┘
```

#### 3.1.2 组件代码
```jsx
// components/Header.js
import React from 'react';
import { Settings as SettingsIcon, Moon, Sun } from 'lucide-react';

const Header = ({ onSettingsClick, onThemeToggle, darkMode }) => {
  return (
    <header className="header">
      <div className="header-content">
        <div className="header-left">
          <div className="logo">
            <div className="logo-icon">📋</div>
            <h1 className="app-title">Clipboard Manager</h1>
          </div>
        </div>
        
        <div className="header-right">
          <button 
            onClick={onSettingsClick}
            className="header-button"
            title="Settings"
          >
            <SettingsIcon size={20} />
          </button>
          
          <button 
            onClick={onThemeToggle}
            className="theme-toggle"
            title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {darkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
```

### 3.2 搜索组件 (SearchBar)

#### 3.2.1 设计稿
```
┌─────────────────────────────────────────────────────────────┐
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ 🔍 Search clipboard items...                             │ │
│ └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

#### 3.2.2 组件代码
```jsx
// components/SearchBar.js
import React, { useState, useEffect } from 'react';
import SearchIcon from 'lucide-react/Search';

const SearchBar = ({ onSearch, placeholder = 'Search clipboard items...' }) => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      onSearch(query);
    }, 300);

    return () => clearTimeout(timer);
  }, [query, onSearch]);

  const handleInputChange = (e) => {
    setQuery(e.target.value);
  };

  const clearSearch = () => {
    setQuery('');
    setDebouncedQuery('');
    onSearch('');
  };

  return (
    <div className="search-bar-container">
      <div className="search-bar">
        <SearchIcon className="search-icon" size={20} />
        <input
          type="text"
          className="search-input"
          placeholder={placeholder}
          value={query}
          onChange={handleInputChange}
        />
        {query && (
          <button 
            className="search-clear"
            onClick={clearSearch}
            title="Clear search"
          >
            ×
          </button>
        )}
      </div>
      
      {/* Search shortcuts hint */}
      <div className="search-hints">
        <span className="hint">↑↓ Navigate</span>
        <span className="hint">Enter Copy</span>
        <span className="hint">Esc Clear</span>
      </div>
    </div>
  );
};

export default SearchBar;
```

### 3.3 剪贴板列表组件 (ClipboardList)

#### 3.3.1 设计稿
```
┌─────────────────────────────────────────────────────────────┐
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ ┌─────────────────────────────────────────────────────┐ │ │
│ │ │ ┌─────────────────────────────────────────────────┐ │ │ │
│ │ │ │ [Content Preview]                               │ │ │ │
│ │ │ │ Type: Text • 2 minutes ago •                   │ │ │ │
│ │ │ │ ┌─────────────────────────────────────────────┐ │ │ │
│ │ │ │ │           [Copy] Button                    │ │ │ │
│ │ │ │ └─────────────────────────────────────────────┘ │ │ │ │
│ │ │ └─────────────────────────────────────────────────┘ │ │ │
│ │ │ ┌─────────────────────────────────────────────────┐ │ │ │
│ │ │ │ [Content Preview]                               │ │ │ │
│ │ │ │ Type: Image • 10 minutes ago •                  │ │ │ │
│ │ │ │ ┌─────────────────────────────────────────────┐ │ │ │
│ │ │ │ │          [Copy] Button                     │ │ │ │
│ │ │ │ └─────────────────────────────────────────────┘ │ │ │ │
│ │ │ └─────────────────────────────────────────────────┘ │ │ │
│ │ └─────────────────────────────────────────────────────┘ │ │
│ └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

#### 3.3.2 组件代码
```jsx
// components/ClipboardList.js
import React, { useState, useMemo } from 'react';
import { Copy, Trash2, Image, File, Text } from 'lucide-react';

const ClipboardList = ({ items, onCopy, onDelete, itemLimit = 50 }) => {
  const [selectedId, setSelectedId] = useState(null);

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => b.timestamp - a.timestamp);
  }, [items]);

  const displayItems = sortedItems.slice(0, itemLimit);

  const getTypeIcon = (type) => {
    switch (type) {
      case 'text': return <Text size={16} />;
      case 'image': return <Image size={16} />;
      case 'file': return <File size={16} />;
      default: return <Text size={16} />;
    }
  };

  const formatTime = (timestamp) => {
    const now = new Date();
    const date = new Date(timestamp);
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  const handleCopy = async (item) => {
    setSelectedId(item.id);
    try {
      await onCopy(item.content);
      // Show success feedback
    } catch (error) {
      // Show error feedback
    }
    setSelectedId(null);
  };

  const handleDelete = (id) => {
    onDelete(id);
  };

  const handleKeyDown = (e, item) => {
    if (e.key === 'Enter') {
      handleCopy(item);
    } else if (e.key === 'Delete') {
      handleDelete(item.id);
    }
  };

  return (
    <div className="clipboard-list">
      {displayItems.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📋</div>
          <p className="empty-title">No clipboard items</p>
          <p className="empty-description">
            Copy something to see it here
          </p>
        </div>
      ) : (
        displayItems.map((item) => (
          <div
            key={item.id}
            className={`clipboard-item ${selectedId === item.id ? 'selected' : ''}`}
            onClick={() => handleCopy(item)}
            onKeyDown={(e) => handleKeyDown(e, item)}
            tabIndex={0}
            role="button"
          >
            <div className="item-header">
              <div className="item-type">
                {getTypeIcon(item.type)}
                <span className="type-text">{item.type}</span>
              </div>
              <div className="item-time">
                {formatTime(item.timestamp)}
              </div>
            </div>
            
            <div className="item-content">
              {item.type === 'text' ? (
                <div className="text-preview">{item.content}</div>
              ) : (
                <div className="file-preview">
                  <div className="file-icon">{getTypeIcon(item.type)}</div>
                  <div className="file-name">
                    {item.metadata?.name || 'File'}
                  </div>
                </div>
              )}
            </div>
            
            <div className="item-actions">
              <button
                className="copy-button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopy(item);
                }}
                title="Copy to clipboard"
              >
                <Copy size={16} />
              </button>
              
              <button
                className="delete-button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(item.id);
                }}
                title="Delete item"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default ClipboardList;
```

### 3.4 设置组件 (Settings)

#### 3.4.1 设计稿
```
┌─────────────────────────────────────────────────────────────┐
│ ┌──────────┐ ┌─────────────────────────┐ ┌──────────┐ ┌─────┐ │
│ │          │ │       Settings          │ │          │ │ ○ ☀ │ │
│ │  ← Back  │ │                        │ │          │ │     │ │
│ │          │ │                        │ │          │ │     │ │
│ └──────────┘ └─────────────────────────┘ └──────────┘ └─────┘ │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ ┌─────────────────────────────────────────────────────┐ │ │
│ │ │ ┌─────────────────────────────────────────────────┐ │ │ │
│ │ │ │                    General                      │ │ │ │
│ │ │ └─────────────────────────────────────────────────┘ │ │ │
│ │ │ ┌─────────────────────────────────────────────────┐ │ │ │
│ │ │ │ Theme: [System ▼]                              │ │ │ │
│ │ │ │ Max Items: [1000 ▼]                            │ │ │ │
│ │ │ │ Auto Clear: [Enabled ▼]                        │ │ │ │
│ │ │ │ Clear Interval: [7 days ▼]                     │ │ │ │
│ │ │ └─────────────────────────────────────────────────┘ │ │ │
│ │ │ ┌─────────────────────────────────────────────────┐ │ │ │
│ │ │ │                    Hotkeys                      │ │ │ │
│ │ │ └─────────────────────────────────────────────────┘ │ │ │
│ │ │ ┌─────────────────────────────────────────────────┐ │ │ │
│ │ │ │ Toggle Window: [Ctrl+Shift+V ▼]                 │ │ │ │
│ │ │ │ Clear History: [Ctrl+Shift+C ▼]                │ │ │ │
│ │ │ └─────────────────────────────────────────────────┘ │ │ │
│ │ │ ┌─────────────────────────────────────────────────┐ │ │ │
│ │ │ │                   Data                          │ │ │ │
│ │ │ └─────────────────────────────────────────────────┘ │ │ │
│ │ │ ┌─────────────────────────────────────────────────┐ │ │ │
│ │ │ │ Save Images: [ ]                               │ │ │ │
│ │ │ │ Save Files: [ ]                                │ │ │ │
│ │ │ │ Export Data: [Button]                          │ │ │ │
│ │ │ └─────────────────────────────────────────────────┘ │ │ │
│ │ └─────────────────────────────────────────────────────┘ │ │
│ └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

#### 3.4.2 组件代码
```jsx
// components/Settings.js
import React, { useState, useEffect } from 'react';
import { X, Save, Download, Upload } from 'lucide-react';

const Settings = ({ onClose, onSave }) => {
  const [settings, setSettings] = useState({
    theme: 'system',
    maxItems: 1000,
    autoClear: true,
    clearInterval: 7,
    saveImages: false,
    saveFiles: false,
    hotkeys: {
      toggle: 'Ctrl+Shift+V',
      clear: 'Ctrl+Shift+C'
    }
  });

  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    // Load settings from storage
    loadSettings();
  }, []);

  const loadSettings = async () => {
    // TODO: Load from electron-store
    const savedSettings = await window.electronAPI?.getSettings();
    if (savedSettings) {
      setSettings(savedSettings);
    }
  };

  const handleSave = async () => {
    await window.electronAPI?.updateSettings(settings);
    setHasChanges(false);
    onSave?.(settings);
    onClose?.();
  };

  const handleReset = () => {
    setSettings({
      theme: 'system',
      maxItems: 1000,
      autoClear: true,
      clearInterval: 7,
      saveImages: false,
      saveFiles: false,
      hotkeys: {
        toggle: 'Ctrl+Shift+V',
        clear: 'Ctrl+Shift+C'
      }
    });
    setHasChanges(true);
  };

  const handleExportData = async () => {
    // TODO: Export clipboard data
  };

  const handleImportData = async (event) => {
    // TODO: Import clipboard data
  };

  const updateSetting = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
    setHasChanges(true);
  };

  const updateHotkey = (key, value) => {
    setSettings(prev => ({
      ...prev,
      hotkeys: {
        ...prev.hotkeys,
        [key]: value
      }
    }));
    setHasChanges(true);
  };

  return (
    <div className="settings-modal">
      <div className="settings-header">
        <h2>Settings</h2>
        <button className="close-button" onClick={onClose}>
          <X size={24} />
        </button>
      </div>

      <div className="settings-content">
        {/* General Section */}
        <div className="settings-section">
          <h3>General</h3>
          <div className="setting-item">
            <label>Theme</label>
            <select 
              value={settings.theme}
              onChange={(e) => updateSetting('theme', e.target.value)}
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>

          <div className="setting-item">
            <label>Max Items</label>
            <input
              type="number"
              min="100"
              max="10000"
              value={settings.maxItems}
              onChange={(e) => updateSetting('maxItems', parseInt(e.target.value))}
            />
          </div>

          <div className="setting-item">
            <label>Auto Clear</label>
            <select 
              value={settings.autoClear ? 'enabled' : 'disabled'}
              onChange={(e) => updateSetting('autoClear', e.target.value === 'enabled')}
            >
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>

          {settings.autoClear && (
            <div className="setting-item">
              <label>Clear Interval</label>
              <select 
                value={settings.clearInterval}
                onChange={(e) => updateSetting('clearInterval', parseInt(e.target.value))}
              >
                {[1, 3, 7, 14, 30].map(days => (
                  <option key={days} value={days}>{days} days</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Hotkeys Section */}
        <div className="settings-section">
          <h3>Hotkeys</h3>
          <div className="setting-item">
            <label>Toggle Window</label>
            <input
              type="text"
              value={settings.hotkeys.toggle}
              onChange={(e) => updateHotkey('toggle', e.target.value)}
              readOnly
            />
          </div>

          <div className="setting-item">
            <label>Clear History</label>
            <input
              type="text"
              value={settings.hotkeys.clear}
              onChange={(e) => updateHotkey('clear', e.target.value)}
              readOnly
            />
          </div>
        </div>

        {/* Data Section */}
        <div className="settings-section">
          <h3>Data</h3>
          <div className="setting-item">
            <label>
              <input
                type="checkbox"
                checked={settings.saveImages}
                onChange={(e) => updateSetting('saveImages', e.target.checked)}
              />
              Save Images
            </label>
          </div>

          <div className="setting-item">
            <label>
              <input
                type="checkbox"
                checked={settings.saveFiles}
                onChange={(e) => updateSetting('saveFiles', e.target.checked)}
              />
              Save Files
            </label>
          </div>

          <div className="setting-actions">
            <button onClick={handleExportData} className="secondary-button">
              <Download size={16} />
              Export Data
            </button>
            
            <label className="import-button">
              <Upload size={16} />
              Import Data
              <input
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={handleImportData}
              />
            </label>
          </div>
        </div>
      </div>

      <div className="settings-footer">
        <button 
          className="reset-button" 
          onClick={handleReset}
        >
          Reset to Defaults
        </button>
        
        <div className="save-buttons">
          <button className="cancel-button" onClick={onClose}>
            Cancel
          </button>
          <button 
            className="save-button" 
            onClick={handleSave}
            disabled={!hasChanges}
          >
            <Save size={16} />
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};

export default Settings;
```

## 4. 交互流程设计

### 4.1 主要用户流程

#### 4.1.1 剪贴板使用流程
```
1. 用户复制内容
   ↓
2. 应用自动捕获并添加到历史
   ↓
3. 用户通过快捷键打开应用
   ↓
4. 搜索或浏览历史记录
   ↓
5. 点击项目复制到剪贴板
   ↓
6. 关闭应用
```

#### 4.1.2 设置配置流程
```
1. 用户点击设置按钮
   ↓
2. 打开设置对话框
   ↓
3. 调整各项配置
   ↓
4. 点击保存或取消
   ↓
5. 配置生效或恢复原值
```

### 4.2 键盘快捷键

| 功能 | 快捷键 | 描述 |
|------|--------|------|
| 打开/关闭 | `Ctrl+Shift+V` | 切换应用显示状态 |
| 清空历史 | `Ctrl+Shift+C` | 清空所有剪贴板记录 |
| 复制选中项 | `Enter` | 复制选中的剪贴板项 |
| 删除选中项 | `Delete` | 删除选中的剪贴板项 |
| 上/下导航 | `↑/↓` | 在列表中导航 |
| 搜索 | `Ctrl+F` | 聚焦搜索框 |
| 清空搜索 | `Esc` | 清空搜索内容 |

### 4.3 鼠标交互

| 操作 | 描述 |
|------|------|
| 单击项目 | 复制到剪贴板 |
| 双击项目 | 复制并保持窗口打开 |
| 右键菜单 | 显示复制、删除、收藏等选项 |
| 拖动 | 移动窗口位置 |
| 滚轮 | 滚动列表 |

## 5. 状态管理设计

### 5.1 应用状态
```javascript
// state/AppContext.js
const AppContext = createContext();

const AppProvider = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);

  const actions = {
    // 剪贴板相关
    addClipboardItem: (item) => dispatch({ type: 'ADD_ITEM', payload: item }),
    removeClipboardItem: (id) => dispatch({ type: 'REMOVE_ITEM', payload: id }),
    clearClipboardItems: () => dispatch({ type: 'CLEAR_ITEMS' }),
    setClipboardItems: (items) => dispatch({ type: 'SET_ITEMS', payload: items }),

    // UI相关
    setDarkMode: (dark) => dispatch({ type: 'SET_DARK_MODE', payload: dark }),
    setSearchQuery: (query) => dispatch({ type: 'SET_SEARCH_QUERY', payload: query }),
    setSelectedItem: (item) => dispatch({ type: 'SET_SELECTED_ITEM', payload: item }),

    // 设置相关
    updateSettings: (settings) => dispatch({ type: 'UPDATE_SETTINGS', payload: settings }),
    loadSettings: (settings) => dispatch({ type: 'LOAD_SETTINGS', payload: settings })
  };

  return (
    <AppContext.Provider value={{ state, actions }}>
      {children}
    </AppContext.Provider>
  );
};
```

### 5.2 状态结构
```javascript
const initialState = {
  // 剪贴板数据
  clipboardItems: [],
  
  // UI状态
  darkMode: false,
  searchQuery: '',
  selectedItem: null,
  
  // 设置
  settings: {
    theme: 'system',
    maxItems: 1000,
    autoClear: true,
    clearInterval: 7,
    saveImages: false,
    saveFiles: false,
    hotkeys: {
      toggle: 'Ctrl+Shift+V',
      clear: 'Ctrl+Shift+C'
    }
  },
  
  // 应用状态
  isWindowVisible: false,
  isLoading: false,
  error: null
};
```

## 6. 响应式设计

### 6.1 断点定义
```css
/* Responsive Breakpoints */
:root {
  --breakpoint-sm: 576px;
  --breakpoint-md: 768px;
  --breakpoint-lg: 992px;
  --breakpoint-xl: 1200px;
}
```

### 6.2 响应式布局
```jsx
// Responsive container
const ResponsiveContainer = ({ children }) => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  return (
    <div className={`responsive-container ${isMobile ? 'mobile' : 'desktop'}`}>
      {children}
    </div>
  );
};
```

## 7. 主题系统

### 7.1 主题切换
```jsx
// ThemeProvider.js
export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState('system');

  useEffect(() => {
    const storedTheme = localStorage.getItem('theme') || 'system';
    setTheme(storedTheme);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    
    if (theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};
```

## 8. 动画设计

### 8.1 过渡动画
```css
/* Fade in/out */
.fade-enter {
  opacity: 0;
  transform: translateY(10px);
}

.fade-enter-active {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 300ms, transform 300ms;
}

.fade-exit {
  opacity: 1;
}

.fade-exit-active {
  opacity: 0;
  transform: translateY(-10px);
  transition: opacity 300ms, transform 300ms;
}

/* Slide in/out */
.slide-enter {
  transform: translateX(100%);
}

.slide-enter-active {
  transform: translateX(0);
  transition: transform 300ms ease-out;
}

.slide-exit {
  transform: translateX(0);
}

.slide-exit-active {
  transform: translateX(100%);
  transition: transform 300ms ease-in;
}
```

### 8.2 微交互
```jsx
// Interactive elements
const InteractiveButton = ({ children, ...props }) => {
  return (
    <button
      {...props}
      className="interactive-button"
      onMouseEnter={(e) => e.target.classList.add('hover')}
      onMouseLeave={(e) => e.target.classList.remove('hover')}
      onMouseDown={(e) => e.target.classList.add('active')}
      onMouseUp={(e) => e.target.classList.remove('active')}
    >
      {children}
    </button>
  );
};
```

## 9. 可访问性设计

### 9.1 ARIA 标签
```jsx
// Accessible components
const AccessibleInput = ({ label, ...props }) => {
  return (
    <div className="form-group">
      <label htmlFor={props.id}>{label}</label>
      <input
        {...props}
        aria-label={label}
        aria-required={props.required}
        aria-invalid={props.error}
      />
    </div>
  );
};
```

### 9.2 键盘导航
```jsx
// Keyboard navigation support
const KeyboardList = ({ items }) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const handleKeyDown = (e) => {
    switch (e.key) {
      case 'ArrowDown':
        setSelectedIndex(prev => Math.min(prev + 1, items.length - 1));
        break;
      case 'ArrowUp':
        setSelectedIndex(prev => Math.max(prev - 1, 0));
        break;
      case 'Enter':
        // Copy selected item
        break;
      case 'Escape':
        // Close
        break;
    }
  };

  return (
    <div 
      className="keyboard-list"
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="listbox"
      aria-label="Clipboard items"
    >
      {items.map((item, index) => (
        <div
          key={item.id}
          className={`list-item ${index === selectedIndex ? 'selected' : ''}`}
          role="option"
          aria-selected={index === selectedIndex}
        >
          {item.content}
        </div>
      ))}
    </div>
  );
};
```

## 10. 性能优化

### 10.1 虚拟列表
```jsx
import { FixedSizeList as List } from 'react-window';

const VirtualizedList = ({ items }) => {
  const Row = ({ index, style }) => (
    <div style={style}>
      <ClipboardItem item={items[index]} />
    </div>
  );

  return (
    <List
      height={500}
      itemCount={items.length}
      itemSize={80}
      width="100%"
    >
      {Row}
    </List>
  );
};
```

### 10.2 懒加载图片
```jsx
const LazyImage = ({ src, alt }) => {
  const [imageRef, inView] = useInView({
    triggerOnce: true,
    threshold: 0.1
  });

  return (
    <div ref={imageRef}>
      {inView ? (
        <img src={src} alt={alt} loading="lazy" />
      ) : (
        <div className="image-placeholder">Loading...</div>
      )}
    </div>
  );
};
```

---

**设计文档版本**: 1.0  
**创建日期**: 2026-05-29  
**最后更新**: 2026-05-29  
**设计师**: UI/UX Team