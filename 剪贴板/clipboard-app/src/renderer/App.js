import React, { useState, useEffect } from 'react';
import ClipboardHistory from './components/ClipboardHistory';
import './App.css';

function App() {
  const [clipboardItems, setClipboardItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notification, setNotification] = useState(null);
  const [notificationType, setNotificationType] = useState('success');

  // 加载应用状态 — 使用 cleanup 确保事件监听器不重复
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
          setError(error.message || '加载剪贴板历史失败');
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

  // 设置剪贴板监听器（返回 cleanup 函数）
  const setupClipboardListeners = () => {
    if (!window.electronAPI) return () => {};

    // item-added: 带上去重，防止同一 id 被添加多次
    const handleItemAdded = (event, item) => {
      setClipboardItems(prev => {
        if (prev.some(existing => existing.id === item.id)) {
          return prev; // 已存在，不重复添加
        }
        return [item, ...prev];
      });
    };

    const handleItemDeleted = (event, id) => {
      setClipboardItems(prev => prev.filter(item => item.id !== id));
    };

    const handleItemUpdated = (event, { id }) => {
      setClipboardItems(prev => {
        const index = prev.findIndex(item => item.id === id);
        if (index === -1) return prev;
        const updatedItem = { ...prev[index], timestamp: Date.now() };
        const newList = [...prev];
        newList.splice(index, 1);
        newList.unshift(updatedItem);
        return newList;
      });
    };

    const handleHistoryCleared = () => {
      setClipboardItems([]);
    };

    window.electronAPI.on?.('item-added', handleItemAdded);
    window.electronAPI.on?.('item-deleted', handleItemDeleted);
    window.electronAPI.on?.('item-updated', handleItemUpdated);
    window.electronAPI.on?.('history-cleared', handleHistoryCleared);

    return () => {
      window.electronAPI.removeListener?.('item-added', handleItemAdded);
      window.electronAPI.removeListener?.('item-deleted', handleItemDeleted);
      window.electronAPI.removeListener?.('item-updated', handleItemUpdated);
      window.electronAPI.removeListener?.('history-cleared', handleHistoryCleared);
    };
  };

  // 复制到剪贴板
  const handleCopy = async (content, type) => {
    try {
      const result = await window.electronAPI?.copyToClipboard(content, type);
      if (result?.success) {
        showNotification('已复制到剪贴板');
      } else {
        throw new Error(result?.error || '复制失败');
      }
    } catch (error) {
      console.error('Error copying to clipboard:', error);
      showNotification('复制失败', 'error');
    }
  };

  // 删除项目
  const handleDelete = async (id) => {
    try {
      const result = await window.electronAPI?.deleteClipboardItem(id);
      if (result?.success) {
        showNotification('已删除');
      } else {
        // Delete failed — refresh list to sync with DB state
        console.warn('Delete failed, refreshing list');
        const items = await window.electronAPI?.getClipboardHistory();
        setClipboardItems(items || []);
        showNotification('删除失败', 'error');
      }
    } catch (error) {
      console.error('Error deleting item:', error);
      showNotification('删除失败', 'error');
    }
  };

  // 清空历史
  const handleClearAll = async () => {
    try {
      const confirmed = window.confirm('确定要清空所有剪贴板历史吗？');
      if (!confirmed) return;

      const result = await window.electronAPI?.clearClipboardHistory();
      if (result?.success) {
        showNotification('历史已清空');
      } else {
        throw new Error(result?.error || '清空历史失败');
      }
    } catch (error) {
      console.error('Error clearing history:', error);
      showNotification('清空历史失败', 'error');
    }
  };

  // 显示通知
  const showNotification = (message, type = 'success') => {
    setNotification(message);
    setNotificationType(type);
    setTimeout(() => setNotification(null), 2000);
  };

  // 渲染加载状态
  if (isLoading) {
    return (
      <div className="app app-loading">
        <div className="loading-screen">
          <div className="loading-spinner"></div>
          <p>加载中...</p>
        </div>
      </div>
    );
  }

  // 渲染错误状态
  if (error) {
    return (
      <div className="app app-error">
        <div className="error-content">
          <div className="error-icon">⚠️</div>
          <h2>加载剪贴板出错</h2>
          <p>{error}</p>
          <button onClick={() => window.location.reload()} className="retry-button">
            重试
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-left">
          <h1 className="app-title">剪剪板</h1>
          <span className="item-count">{clipboardItems.length} 条记录</span>
        </div>
        <button
          onClick={handleClearAll}
          className="clear-button"
          disabled={clipboardItems.length === 0}
          title="清空所有历史"
        >
          清空
        </button>
      </header>

      <main className="app-main">
        {clipboardItems.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📋</div>
            <p className="empty-text">暂无剪贴历史</p>
            <p className="empty-hint">复制内容即可开始使用</p>
          </div>
        ) : (
          <ClipboardHistory
            items={clipboardItems}
            onCopy={handleCopy}
            onDelete={handleDelete}
          />
        )}
      </main>

      {notification && (
        <div className={`notification notification-${notificationType}`}>
          {notification}
        </div>
      )}
    </div>
  );
}

export default App;
