import React, { useState, useEffect } from 'react';
import './ClipboardHistory.css';

// XSS防护：转义HTML字符
const escapeHtml = (text) => {
  if (typeof text !== 'string') {
    return String(text || '');
  }

  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
};

// 验证剪贴板内容
const validateClipboardContent = (content, type) => {
  if (!content) return false;
  // 图片类型：检查是否有有效的 data URL
  if (type === 'image') {
    return typeof content === 'object' && content.data && typeof content.data === 'string';
  }
  if (typeof content === 'string' && content.length > 100000) {
    return false;
  }
  return true;
};

function ClipboardHistory({ items, onCopy, onDelete }) {
  // 每秒刷新以更新相对时间显示
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleCopy = (content, type) => {
    if (!validateClipboardContent(content, type)) {
      console.error('Invalid clipboard content for copy');
      return;
    }
    onCopy(content, type);
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;

    if (diff < 60000) {
      return '刚刚';
    } else if (diff < 3600000) {
      return `${Math.floor(diff / 60000)}分钟前`;
    } else if (diff < 86400000) {
      return `${Math.floor(diff / 3600000)}小时前`;
    } else {
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${month}-${day} ${hours}:${minutes}`;
    }
  };

  const truncateText = (text, maxLength = 100) => {
    if (!text || typeof text !== 'string') return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  // 检查内容是否为图片格式
  const isImageContent = (item) => {
    return item.type === 'image' ||
      (item.content && typeof item.content === 'object' && item.content.data);
  };

  // 渲染图片预览
  const renderImagePreview = (item) => {
    if (item.type === 'image' || (item.content && typeof item.content === 'object')) {
      const imageData = item.content.data || item.content;
      if (typeof imageData === 'string' && imageData.startsWith('data:image')) {
        return (
          <div className="item-text image-preview">
            <img
              src={imageData}
              alt="clipboard"
              className="item-thumbnail"
              loading="lazy"
            />
          </div>
        );
      }
    }
    return null;
  };

  // 渲染文本内容
  const renderTextContent = (item) => {
    if (item.type === 'image' || (item.content && typeof item.content === 'object')) {
      return null;
    }
    const text = typeof item.content === 'string' ? item.content : String(item.content || '');
    return (
      <div className="item-text">
        {escapeHtml(truncateText(text, 100))}
      </div>
    );
  };

  // 验证和清理items数组
  const safeItems = Array.isArray(items) ? items.filter(item =>
    item && validateClipboardContent(item.content, item.type)
  ) : [];

  if (safeItems.length === 0) {
    return null;
  }

  return (
    <div className="clipboard-history">
      {safeItems.map((item, index) => (
        <div
          key={item.id || index}
          className="clipboard-item"
          onClick={() => handleCopy(item.content, item.type)}
        >
          <div className="item-content">
            {/* 图片预览 */}
            {isImageContent(item) && renderImagePreview(item)}

            {/* 文本内容 */}
            {renderTextContent(item)}

            <div className="item-meta">
              <span className="item-type">{escapeHtml(String(item.type === 'image' ? '图片' : item.type === 'text' ? '文本' : item.type || '文本'))}</span>
              <span className="item-time">{formatDate(item.timestamp)}</span>
            </div>
          </div>
          <div className="item-actions">
            {/* 复制按钮 */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleCopy(item.content, item.type);
              }}
              className="copy-button"
              title="复制到剪贴板"
            >
              <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
            </button>

            {/* 删除按钮 */}
            {onDelete && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(item.id);
                }}
                className="delete-button"
                title="删除"
              >
                <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export default ClipboardHistory;
