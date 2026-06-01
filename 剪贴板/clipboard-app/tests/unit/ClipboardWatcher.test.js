const { ClipboardWatcher, getClipboardWatcher } = require('../../src/main/ClipboardWatcher');
const { clipboard } = require('electron');

// Mock electron
jest.mock('electron', () => ({
  clipboard: {
    availableFormats: jest.fn(),
    readText: jest.fn(),
    readImage: jest.fn().mockReturnValue({
      toDataURL: jest.fn().mockReturnValue('data:image/png;base64,'),
      getSize: jest.fn().mockReturnValue({ width: 100, height: 100 }),
      resize: jest.fn().mockReturnThis()
    }),
    readHTML: jest.fn(),
    readRTF: jest.fn(),
    readBuffer: jest.fn(),
    writeText: jest.fn(),
    writeImage: jest.fn()
  }
}));

// Mock SettingsManager
jest.mock('../../src/main/SettingsManager', () => ({
  getSettingsManager: jest.fn(() => ({
    getAll: jest.fn(() => ({
      throttleDelay: 200,
      maxItems: 30,
      clearAfterDays: 1,
      window: { width: 600, height: 500 },
      saveText: true,
      saveImages: true,
      saveFiles: false,
      saveHTML: false,
      saveRTF: false
    })),
    get: jest.fn((key, defaultValue) => {
      const settings = {
        throttleDelay: 200,
        maxItems: 30,
        clearAfterDays: 1
      };
      return settings[key] || defaultValue;
    })
  }))
}));

describe('ClipboardWatcher', () => {
  let watcher;
  let mockEventCallback;

  beforeEach(() => {
    watcher = new ClipboardWatcher();
    jest.clearAllMocks();

    // Mock clipboard behavior
    clipboard.availableFormats.mockReturnValue(['text/plain']);
    clipboard.readText.mockReturnValue('test content');

    mockEventCallback = jest.fn();
    watcher.on('clipboard-changed', mockEventCallback);
  });

  afterEach(() => {
    watcher.stop();
  });

  describe('initialization', () => {
    test('should create a new watcher instance', () => {
      expect(watcher).toBeInstanceOf(ClipboardWatcher);
      expect(watcher.isRunning).toBe(false);
    });

    test('should have default throttle delay', () => {
      expect(watcher.throttleDelay).toBe(200);
    });

    test('should get singleton instance', () => {
      const instance1 = getClipboardWatcher();
      const instance2 = getClipboardWatcher();
      expect(instance1).toBe(instance2);
    });
  });

  describe('start/stop', () => {
    test('should start watching clipboard', () => {
      watcher.start();
      expect(watcher.isRunning).toBe(true);
      expect(watcher.checkInterval).not.toBeNull();
    });

    test('should emit started event', () => {
      const startedCallback = jest.fn();
      watcher.on('started', startedCallback);
      watcher.start();
      expect(startedCallback).toHaveBeenCalledTimes(1);
    });

    test('should stop watching clipboard', () => {
      watcher.start();
      watcher.stop();
      expect(watcher.isRunning).toBe(false);
      expect(watcher.checkInterval).toBeNull();
    });

    test('should emit stopped event', () => {
      const stoppedCallback = jest.fn();
      watcher.on('stopped', stoppedCallback);
      watcher.start();
      watcher.stop();
      expect(stoppedCallback).toHaveBeenCalledTimes(1);
    });

    test('should handle multiple start calls', () => {
      const startedCallback = jest.fn();
      watcher.on('started', startedCallback);

      watcher.start();
      watcher.start();

      expect(startedCallback).toHaveBeenCalledTimes(1);
      expect(watcher.isRunning).toBe(true);
    });
  });

  describe('content detection', () => {
    test('should detect text content', () => {
      clipboard.availableFormats.mockReturnValue(['text/plain']);
      clipboard.readText.mockReturnValue('Hello, World!');

      const content = watcher.getCurrentContent();
      expect(content.type).toBe('text');
      expect(content.content).toBe('Hello, World!');
    });

    test('should detect HTML content', () => {
      clipboard.availableFormats.mockReturnValue(['text/html', 'text/plain']);
      clipboard.readHTML.mockReturnValue('<p>HTML content</p>');
      clipboard.readText.mockReturnValue('HTML content');

      const content = watcher.getCurrentContent();
      expect(content.type).toBe('text');  // text/plain now takes priority over HTML
      expect(content.content).toBe('HTML content');  // returns plain text
    });

    test('should detect RTF content', () => {
      clipboard.availableFormats.mockReturnValue(['text/rtf', 'text/plain']);
      clipboard.readRTF.mockReturnValue('{\\rtf1\\ansi RTF content}');
      clipboard.readText.mockReturnValue('RTF content');

      const content = watcher.getCurrentContent();
      expect(content.type).toBe('text');  // text/plain now takes priority over RTF
      expect(content.content).toBe('RTF content');  // returns plain text
    });

    test('should prioritize image over text', () => {
      const mockImage = {
        toDataURL: jest.fn().mockReturnValue('data:image/png;base64,iVBORw0KG...'),
        getSize: jest.fn().mockReturnValue({ width: 100, height: 100 })
      };

      clipboard.availableFormats.mockReturnValue(['image/png', 'text/plain']);
      clipboard.readImage.mockReturnValue(mockImage);

      const content = watcher.getCurrentContent();
      expect(content.type).toBe('image');
      expect(content.content).toHaveProperty('data');
      expect(mockImage.toDataURL).toHaveBeenCalled();
    });

    test('should handle empty content', () => {
      clipboard.availableFormats.mockReturnValue(['text/plain']);
      clipboard.readText.mockReturnValue('');

      const content = watcher.getCurrentContent();
      expect(content.content).toBe('');
    });
  });

  describe('content filtering', () => {
    test('should filter empty text content', () => {
      const content = {
        content: '',
        type: 'text',
        timestamp: Date.now()
      };

      const shouldStore = watcher.shouldStoreContent(content);
      expect(shouldStore).toBe(false);
    });

    test('should filter whitespace-only text content', () => {
      const content = {
        content: '   ',
        type: 'text',
        timestamp: Date.now()
      };

      const shouldStore = watcher.shouldStoreContent(content);
      expect(shouldStore).toBe(false);
    });

    test('should not filter valid text content', () => {
      const content = {
        content: 'valid content',
        type: 'text',
        timestamp: Date.now()
      };

      const shouldStore = watcher.shouldStoreContent(content);
      expect(shouldStore).toBe(true);
    });

    test('should filter empty file list', () => {
      const content = {
        content: [],
        type: 'file',
        timestamp: Date.now()
      };

      const shouldStore = watcher.shouldStoreContent(content);
      expect(shouldStore).toBe(false);
    });

    test('should not filter valid file list', () => {
      const content = {
        content: ['/path/to/file1.txt', '/path/to/file2.txt'],
        type: 'file',
        timestamp: Date.now()
      };

      const shouldStore = watcher.shouldStoreContent(content);
      expect(shouldStore).toBe(true);
    });
  });

  describe('metadata creation', () => {
    test('should create text metadata', () => {
      const content = {
        content: 'Hello world test',
        type: 'text',
        formats: ['text/plain'],
        timestamp: Date.now()
      };

      const metadata = watcher.createMetadata(content);
      expect(metadata).toHaveProperty('platform');
      expect(metadata).toHaveProperty('length');
      expect(metadata.length).toBe(16);
      expect(metadata).toHaveProperty('wordCount');
    });

    test('should create image metadata', () => {
      const content = {
        content: {
          size: { width: 800, height: 600 },
          aspectRatio: 800 / 600
        },
        type: 'image',
        formats: ['image/png'],
        timestamp: Date.now()
      };

      const metadata = watcher.createMetadata(content);
      expect(metadata).toHaveProperty('width');
      expect(metadata).toHaveProperty('height');
      expect(metadata.width).toBe(800);
      expect(metadata.height).toBe(600);
      expect(metadata).toHaveProperty('aspectRatio');
    });

    test('should create file metadata', () => {
      const content = {
        content: ['/path/to/file1.txt', '/path/to/file2.pdf'],
        type: 'file',
        formats: ['application/x-file-list'],
        timestamp: Date.now()
      };

      const metadata = watcher.createMetadata(content);
      expect(metadata).toHaveProperty('fileCount');
      expect(metadata.fileCount).toBe(2);
      expect(metadata).toHaveProperty('fileNames');
      expect(metadata.fileNames).toContain('file1.txt');
      expect(metadata.fileNames).toContain('file2.pdf');
    });
  });

  describe('throttle delay', () => {
    test('should allow setting valid throttle delay', () => {
      watcher.setThrottleDelay(1000);
      expect(watcher.throttleDelay).toBe(1000);
    });

    test('should reject invalid throttle delay', () => {
      expect(() => watcher.setThrottleDelay(50)).toThrow();
      expect(() => watcher.setThrottleDelay(10000)).toThrow();
    });
  });

  describe('content types', () => {
    test('should return supported content types', () => {
      const types = watcher.getSupportedContentTypes();
      expect(types).toContain('text');
      expect(types).toContain('html');
      expect(types).toContain('image');
      expect(types).toContain('file');
      expect(types).toContain('rtf');
    });

    test('should validate content types', () => {
      expect(watcher.isValidContentType('text')).toBe(true);
      expect(watcher.isValidContentType('image')).toBe(true);
      expect(watcher.isValidContentType('invalid')).toBe(false);
    });
  });

  describe('status', () => {
    test('should return initial status', () => {
      const status = watcher.getStatus();
      expect(status).toHaveProperty('isRunning');
      expect(status.isRunning).toBe(false);
      expect(status).toHaveProperty('lastCheckTime');
      expect(status).toHaveProperty('throttleDelay');
    });

    test('should return running status', () => {
      watcher.start();
      const status = watcher.getStatus();
      expect(status.isRunning).toBe(true);
    });
  });

  describe('error handling', () => {
    test('should emit error on clipboard read failure', () => {
      const errorCallback = jest.fn();
      watcher.on('error', errorCallback);

      clipboard.readText.mockImplementation(() => {
        throw new Error('Clipboard read error');
      });

      watcher.checkNow();

      expect(errorCallback).toHaveBeenCalled();
      expect(errorCallback).toHaveBeenCalledWith(expect.any(Error));
    });

    test('should handle image read errors gracefully', () => {
      const mockImage = {
        toDataURL: jest.fn(() => {
          throw new Error('Image conversion error');
        }),
        getSize: jest.fn().mockReturnValue({ width: 100, height: 100 })
      };

      clipboard.availableFormats.mockReturnValue(['image/png']);
      clipboard.readImage.mockReturnValue(mockImage);

      const content = watcher.getCurrentContent();
      expect(content.content).toBeNull();  // image read failed, content is null
    });
  });
});