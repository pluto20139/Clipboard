const { clipboard } = require('electron');
const EventEmitter = require('events');
const { getSettingsManager } = require('./SettingsManager');

class ClipboardWatcher extends EventEmitter {
  constructor() {
    super();
    const settingsManager = getSettingsManager();
    const settings = settingsManager.getAll();

    this.isRunning = false;
    this.checkInterval = null;
    this.lastContent = '';
    this.throttleDelay = settings.throttleDelay || 200; // 从配置读取防抖延迟
    this._stopping = false;
    this.lastCheckTime = 0;
    this.checkIntervalTime = (settings.throttleDelay || 200) * 2; // 设为防抖2倍避免边界竞争
    // 用于 copyToClipboard 时设置 lastContent，避免竞态窗口
    this.contentTypes = {
      TEXT: 'text',
      HTML: 'html',
      IMAGE: 'image',
      FILE: 'file',
      RTF: 'rtf'
    };

    console.log('📋 Clipboard watcher initialized with config:', {
      throttleDelay: this.throttleDelay,
      checkIntervalTime: this.checkIntervalTime
    });
  }

  // 开始监听
  start() {
    if (this.isRunning) {
      console.log('Clipboard watcher is already running');
      return;
    }

    this.isRunning = true;
    this.checkInterval = setInterval(() => {
      this.checkClipboard();
    }, this.checkIntervalTime);

    console.log('📋 Clipboard watcher started');
  }

  // 停止监听（退出时调用，必须 100% 安全，不能抛任何异常）
  // WARNING: 禁止在此方法或其调用的函数中添加 console.log / process.stdout.write 等 I/O 操作。
  // 退出期间 stdout pipe 可能已断开，任何 write 调用都会导致 EIO 错误弹窗。
  stop() {
    try {
      this._stopping = true;
      if (this.checkInterval) {
        clearInterval(this.checkInterval);
        this.checkInterval = null;
      }
      this.isRunning = false;
      this.lastContent = '';
    } catch (e) {
      // 退出期间忽略所有错误
    }
  }

  // 清理资源（不调用 console.log — 退出时管道可能已断开）
  cleanup() {
    this.stop();
  }

  // 检查剪贴板变化
  checkClipboard() {
    if (this._stopping) return;
    const now = Date.now();

    // 防抖检查（手动调用时可跳过）
    if (!this.throttleBypass && now - this.lastCheckTime < this.throttleDelay) {
      return;
    }

    this.lastCheckTime = now;

    try {
      const currentContent = this.getCurrentContent();

      // 检查内容是否真正变化
      if (this.hasContentChanged(currentContent)) {
        this.lastContent = JSON.stringify(currentContent);

        this.handleClipboardChange(currentContent);
      }
    } catch (error) {
      try { console.error('Error checking clipboard:', error); } catch (e) { /* ignore during shutdown */ }
      try { this.emit('error', error); } catch (e) { /* ignore during shutdown */ }
    }
  }

  // 设置 lastContent，供 copyToClipboard 调用以避免竞态窗口
  setLastContent(content) {
    this.lastContent = JSON.stringify(content);
  }

  // 获取当前剪贴板内容
  getCurrentContent() {
    const availableFormats = clipboard.availableFormats();
    let content = null;
    let type = this.contentTypes.TEXT;

    // 优先级：图像 > 文件 > 纯文本 > HTML > RTF
    // 纯文本优先于HTML/RTF，因为大多数复制操作同时包含多种文本格式
    if (availableFormats.includes('image/png')) {
      content = this.getImageContent();
      type = this.contentTypes.IMAGE;
    } else if (availableFormats.includes('application/x-file-list')) {
      content = this.getFileContent();
      type = this.contentTypes.FILE;
    } else if (availableFormats.includes('text/plain')) {
      content = clipboard.readText();
      type = this.contentTypes.TEXT;
    } else if (availableFormats.includes('text/html')) {
      content = this.getHTMLContent();
      type = this.contentTypes.HTML;
    } else if (availableFormats.includes('text/rtf')) {
      content = this.getRTFContent();
      type = this.contentTypes.RTF;
    }

    return {
      content: content,
      type: type,
      formats: availableFormats,
      timestamp: Date.now()
    };
  }

  // 获取图像内容 - 添加内存优化
  getImageContent() {
    try {
      const image = clipboard.readImage();
      const size = image.getSize();

      // 检查图片尺寸是否过大（超过2MP则压缩）
      const megapixels = (size.width * size.height) / 1000000;
      const shouldCompress = megapixels > 2;

      let processedImage = image;

      if (shouldCompress) {
        // 计算缩放比例，保持宽高比
        const maxDimension = 1200; // 最大边长1200px
        const scale = Math.min(maxDimension / size.width, maxDimension / size.height);

        if (scale < 1) {
          const newWidth = Math.round(size.width * scale);
          const newHeight = Math.round(size.height * scale);
          processedImage = image.resize({ width: newWidth, height: newHeight });
          console.log(`🖼️  Image compressed from ${size.width}x${size.height} to ${newWidth}x${newHeight}`);
        }
      }

      // 估算数据大小（Base64会比原始大约33%）
      const estimatedSize = (processedImage.getSize().width * processedImage.getSize().height * 4) / 1024; // KB
      const maxSizeKB = 500; // 最大500KB

      if (estimatedSize > maxSizeKB) {
        console.warn(`⚠️  Image too large (${estimatedSize.toFixed(0)}KB), may cause memory issues`);
      }

      return {
        data: processedImage.toDataURL(),
        size: processedImage.getSize(),
        aspectRatio: processedImage.getSize().width / processedImage.getSize().height,
        compressed: shouldCompress
      };
    } catch (error) {
      console.error('Error reading image:', error);
      return null;
    }
  }

  // 获取文件内容
  getFileContent() {
    try {
      // Electron 的 clipboard API 不直接支持文件列表
      // 需要通过特定平台 API 实现
      const files = this.getFileListFromClipboard();
      return files || [];
    } catch (error) {
      console.error('Error reading files:', error);
      return [];
    }
  }

  // 获取 HTML 内容
  getHTMLContent() {
    try {
      return {
        html: clipboard.readHTML(),
        text: clipboard.readText() // 同时获取纯文本作为备份
      };
    } catch (error) {
      console.error('Error reading HTML:', error);
      return null;
    }
  }

  // 获取 RTF 内容
  getRTFContent() {
    try {
      return {
        rtf: clipboard.readRTF(),
        text: clipboard.readText() // 同时获取纯文本作为备份
      };
    } catch (error) {
      console.error('Error reading RTF:', error);
      return null;
    }
  }

  // 从剪贴板获取文件列表（平台特定实现）
  getFileListFromClipboard() {
    const platform = process.platform;

    switch (platform) {
      case 'win32':
        return this.getFileListWindows();
      case 'darwin':
        return this.getFileListMacOS();
      case 'linux':
        return this.getFileListLinux();
      default:
        console.warn(`Unsupported platform: ${platform}`);
        return [];
    }
  }

  // Windows 平台文件列表获取
  getFileListWindows() {
    // Windows 通过 clipboard.getFileList() 实现
    try {
      const files = clipboard.readBuffer('application/x-file-list');
      if (files) {
        const fileContent = files.toString('utf-16le');
        return fileContent.split('\0').filter(file => file.length > 0);
      }
      return [];
    } catch (error) {
      console.error('Error getting file list on Windows:', error);
      return [];
    }
  }

  // macOS 平台文件列表获取
  getFileListMacOS() {
    // macOS 通过 NSPasteboard 实现
    try {
      const files = clipboard.readBuffer('application/x-file-list');
      if (files) {
        const fileContent = files.toString('utf-8');
        return fileContent.split('\0').filter(file => file.length > 0);
      }
      return [];
    } catch (error) {
      console.error('Error getting file list on macOS:', error);
      return [];
    }
  }

  // Linux 平台文件列表获取
  getFileListLinux() {
    // Linux 通过各种 MIME types 实现
    try {
      const files = clipboard.readBuffer('text/uri-list');
      if (files) {
        const fileContent = files.toString('utf-8');
        return fileContent.split('\n')
          .map(file => file.trim())
          .filter(file => file.length > 0 && !file.startsWith('#'));
      }
      return [];
    } catch (error) {
      console.error('Error getting file list on Linux:', error);
      return [];
    }
  }

  // 检查内容是否变化 - 优化性能避免频繁JSON序列化
  hasContentChanged(currentContent) {
    // 快速检查：如果上次内容为空，直接返回true
    if (!this.lastContent) {
      return true;
    }

    // 快速检查：如果当前内容为空，返回false
    if (!currentContent || !currentContent.content) {
      return false;
    }

    // 类型快速检查
    const lastParsed = this.safeParseJSON(this.lastContent);
    if (!lastParsed) {
      return true;
    }

    // 如果类型不同，内容肯定不同
    if (lastParsed.type !== currentContent.type) {
      return true;
    }

    // 针对不同类型使用不同的比较策略
    switch (currentContent.type) {
      case this.contentTypes.TEXT:
        return this.compareTextContent(lastParsed.content, currentContent.content);

      case this.contentTypes.IMAGE:
        return this.compareImageContent(lastParsed.content, currentContent.content);

      case this.contentTypes.FILE:
        return this.compareFileContent(lastParsed.content, currentContent.content);

      default:
        // 对于HTML和RTF，使用简单的长度检查
        return this.compareGenericContent(lastParsed.content, currentContent.content);
    }
  }

  // 安全的JSON解析
  safeParseJSON(jsonString) {
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      console.error('Error parsing JSON:', error);
      return null;
    }
  }

  // 文本内容比较
  compareTextContent(lastContent, currentContent) {
    if (typeof lastContent !== typeof currentContent) {
      return true;
    }

    if (typeof currentContent !== 'string') {
      return false;
    }

    // 快速长度检查
    if (lastContent.length !== currentContent.length) {
      return true;
    }

    // 如果长度小于1000，直接比较
    if (currentContent.length < 1000) {
      return lastContent !== currentContent;
    }

    // 对于长文本，只比较前500和后500字符
    const sampleLength = 500;
    const lastStart = lastContent.substring(0, sampleLength);
    const currentStart = currentContent.substring(0, sampleLength);
    const lastEnd = lastContent.substring(lastContent.length - sampleLength);
    const currentEnd = currentContent.substring(currentContent.length - sampleLength);

    return lastStart !== currentStart || lastEnd !== currentEnd;
  }

  // 图片内容比较 - 优化避免大量Base64比较
  compareImageContent(lastContent, currentContent) {
    if (!lastContent || !currentContent) {
      return !lastContent !== !currentContent;
    }

    // 比较图片尺寸
    if (lastContent.size && currentContent.size) {
      if (lastContent.size.width !== currentContent.size.width ||
          lastContent.size.height !== currentContent.size.height) {
        return true;
      }
    }

    // 如果尺寸相同，只比较Base64字符串的前1000个字符
    if (lastContent.data && currentContent.data) {
      const sampleLength = 1000;
      const lastSample = lastContent.data.substring(0, sampleLength);
      const currentSample = currentContent.data.substring(0, sampleLength);

      return lastSample !== currentSample;
    }

    return false;
  }

  // 文件内容比较
  compareFileContent(lastContent, currentContent) {
    if (!Array.isArray(lastContent) || !Array.isArray(currentContent)) {
      return !Array.isArray(lastContent) === !Array.isArray(currentContent);
    }

    if (lastContent.length !== currentContent.length) {
      return true;
    }

    // 比较文件路径
    for (let i = 0; i < Math.min(lastContent.length, 10); i++) {
      if (lastContent[i] !== currentContent[i]) {
        return true;
      }
    }

    return false;
  }

  // 通用内容比较
  compareGenericContent(lastContent, currentContent) {
    // 对于复杂对象，只比较长度和基本属性
    if (typeof lastContent !== typeof currentContent) {
      return true;
    }

    if (typeof currentContent === 'object') {
      const lastKeys = Object.keys(lastContent || {});
      const currentKeys = Object.keys(currentContent || {});

      if (lastKeys.length !== currentKeys.length) {
        return true;
      }

      // 比较键名
      for (const key of lastKeys) {
        if (!currentKeys.includes(key)) {
          return true;
        }
      }

      return false;
    }

    return lastContent !== currentContent;
  }

  // 处理剪贴板变化
  handleClipboardChange(content) {
    if (this._stopping) return;
    // 过滤空内容或太短的内容
    if (!this.shouldStoreContent(content)) {
      return;
    }

    // 发送变化事件
    this.emit('clipboard-changed', {
      content: content.content,
      type: content.type,
      timestamp: content.timestamp,
      metadata: this.createMetadata(content)
    });
  }

  // 判断是否应该存储内容
  shouldStoreContent(content) {
    // 过滤空内容
    if (!content.content) {
      return false;
    }

    // 对于文本内容，过滤太短的
    if (content.type === this.contentTypes.TEXT &&
        typeof content.content === 'string' &&
        content.content.trim().length < 1) {
      return false;
    }

    // 对于文件内容，过滤空数组
    if (content.type === this.contentTypes.FILE &&
        Array.isArray(content.content) &&
        content.content.length === 0) {
      return false;
    }

    return true;
  }

  // 创建元数据
  createMetadata(content) {
    const metadata = {
      platform: process.platform,
      formats: content.formats,
      createdAt: Date.now()
    };

    // 根据类型添加特定元数据
    switch (content.type) {
      case this.contentTypes.TEXT:
        metadata.length = content.content.length;
        metadata.wordCount = content.content.split(/\s+/).length;
        break;

      case this.contentTypes.IMAGE:
        if (content.content && content.content.size) {
          metadata.width = content.content.size.width;
          metadata.height = content.content.size.height;
          metadata.aspectRatio = content.content.aspectRatio;
        }
        break;

      case this.contentTypes.FILE:
        if (Array.isArray(content.content)) {
          metadata.fileCount = content.content.length;
          metadata.fileNames = content.content.map(file => {
            const parts = file.split(/[/\\]/);
            return parts[parts.length - 1];
          });
        }
        break;

      case this.contentTypes.HTML:
        if (content.content && content.content.html) {
          metadata.htmlLength = content.content.html.length;
          metadata.hasText = !!(content.content.text && content.content.text.length > 0);
        }
        break;

      case this.contentTypes.RTF:
        if (content.content && content.content.rtf) {
          metadata.rtfLength = content.content.rtf.length;
          metadata.hasText = !!(content.content.text && content.content.text.length > 0);
        }
        break;
    }

    return metadata;
  }

  // 手动检查剪贴板（用于调试，完全跳过防抖）
  checkNow() {
    this.lastCheckTime = 0;
    this.throttleBypass = true;
    this.checkClipboard();
    this.throttleBypass = false;
  }

  // 获取当前状态
  getStatus() {
    return {
      isRunning: this.isRunning,
      lastCheckTime: this.lastCheckTime,
      lastContent: this.lastContent ? 'content exists' : 'no content',
      throttleDelay: this.throttleDelay
    };
  }

  // 设置防抖延迟
  setThrottleDelay(delay) {
    if (typeof delay === 'number' && delay >= 100 && delay <= 5000) {
      this.throttleDelay = delay;
      console.log(`Throttle delay set to ${delay}ms`);
    } else {
      throw new Error('Throttle delay must be between 100ms and 5000ms');
    }
  }

  // 获取支持的内容类型
  getSupportedContentTypes() {
    return Object.values(this.contentTypes);
  }

  // 验证内容类型
  isValidContentType(type) {
    return Object.values(this.contentTypes).includes(type);
  }
}

// 创建单例实例
let watcherInstance = null;

function getClipboardWatcher() {
  if (!watcherInstance) {
    watcherInstance = new ClipboardWatcher();
  }
  return watcherInstance;
}

module.exports = {
  ClipboardWatcher,
  getClipboardWatcher
};