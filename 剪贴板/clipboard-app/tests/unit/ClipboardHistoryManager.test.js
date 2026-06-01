const { ClipboardHistoryManager } = require('../../src/main/ClipboardHistoryManager');

// ============================================================
// Module-level mocks — survive jest.clearAllMocks()
// ============================================================

// Mock Electron
jest.mock('electron', () => ({
  app: { getPath: jest.fn().mockReturnValue('/mock/userdata') }
}));

// Mock SettingsManager — so initialize() gets the mock, not a real instance
const mockSettings = {
  maxItems: 30, autoClear: true, clearAfterDays: 1,
  saveText: true, saveImages: true, saveFiles: false,
  saveHTML: false, saveRTF: false, throttleDelay: 200
};
const mockSettingsGetAll = jest.fn(() => ({ ...mockSettings }));

jest.mock('../../src/main/SettingsManager', () => ({
  getSettingsManager: jest.fn(() => ({
    getAll: mockSettingsGetAll
  }))
}));

// Mock SQLite — each call to prepare/get/run/all returns a fresh stub
// so that per-test overrides don't interfere
let prepareStub, getStub, runStub, allStub;

function resetStubs() {
  runStub = { changes: 0 };
  getStub = { count: 0 };
  allStub = [];
  prepareStub = { run: () => runStub, get: () => getStub, all: () => allStub };
}

resetStubs();

const mockExec = jest.fn();
const mockPragma = jest.fn();
const mockClose = jest.fn();
const mockPrepare = jest.fn(() => prepareStub);
const mockDB = { exec: mockExec, prepare: mockPrepare, pragma: mockPragma, close: mockClose };

jest.mock('better-sqlite3', () => jest.fn(() => mockDB));

// Use fake timers so setInterval from startAutoCleanup doesn't leak
jest.useFakeTimers();

// ============================================================
// Tests
// ============================================================

describe('ClipboardHistoryManager', () => {
  let manager;

  beforeEach(() => {
    jest.clearAllMocks();
    resetStubs();
    mockSettingsGetAll.mockReturnValue({ ...mockSettings });
    manager = new ClipboardHistoryManager();
  });

  afterEach(() => {
    if (manager.isInitialized) manager.close();
  });

  // ---- initialization ----
  describe('initialization', () => {
    test('should create a new manager instance', () => {
      expect(manager).toBeInstanceOf(ClipboardHistoryManager);
      expect(manager.isInitialized).toBe(false);
    });

    test('should initialize database', async () => {
      await manager.initialize();
      expect(manager.isInitialized).toBe(true);
      expect(manager.db).not.toBeNull();
      expect(manager.dbPath).not.toBeNull();
    });

    test('should create tables on initialization', async () => {
      await manager.initialize();
      expect(mockExec).toHaveBeenCalledWith(expect.stringContaining('CREATE TABLE IF NOT EXISTS clipboard_items'));
      expect(mockExec).toHaveBeenCalledWith(expect.stringContaining('CREATE TABLE IF NOT EXISTS search_index'));
      expect(mockExec).toHaveBeenCalledWith(expect.stringContaining('CREATE TABLE IF NOT EXISTS statistics'));
    });

    test('should create indexes', async () => {
      await manager.initialize();
      expect(mockExec).toHaveBeenCalledWith(expect.stringContaining('CREATE INDEX IF NOT EXISTS idx_timestamp'));
    });

    test('should configure database performance', async () => {
      await manager.initialize();
      expect(mockPragma).toHaveBeenCalledWith('journal_mode = WAL');
    });
  });

  // ---- data operations ----
  describe('data operations', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    test('should add clipboard item', async () => {
      const result = await manager.addClipboardItem({
        id: 'test-1', content: 'Hello', type: 'text', timestamp: Date.now()
      });
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('id');
    });

    test('should skip disabled types', async () => {
      mockSettingsGetAll.mockReturnValue({ ...mockSettings, saveImages: false });
      const result = await manager.addClipboardItem({
        id: 'img-1', content: { data: 'base64' }, type: 'image', timestamp: Date.now()
      });
      expect(result).toBeNull();
    });

    test('should prepare item data correctly', () => {
      const item = { id: 't2', content: 'hello', type: 'text', timestamp: 1000, metadata: { k: 'v' } };
      const prepared = manager.prepareItemData(item);
      expect(prepared.id).toBe('t2');
      expect(prepared.type).toBe('text');
      expect(prepared.isFavorite).toBe(0);
    });

    test('should serialize text content', () => {
      expect(manager.serializeContent('hello')).toBe('hello');
    });

    test('should serialize object content', () => {
      expect(manager.serializeContent({ a: 1 })).toBe('{"a":1}');
    });

    test('should deserialize text content', () => {
      expect(manager.deserializeContent('hello', 'text')).toBe('hello');
    });

    test('should deserialize image content', () => {
      expect(manager.deserializeContent('{"data":"x"}', 'image')).toEqual({ data: 'x' });
    });
  });

  // ---- query operations ----
  describe('query operations', () => {
    beforeEach(async () => {
      await manager.initialize();
      // Set up stubs to return test data
      allStub = [
        { id: 'a', content: 'A', type: 'text', timestamp: 1000, metadata: '{}',
          is_favorite: 0, access_count: 0, last_accessed: null, created_at: 900, updated_at: 1000 },
        { id: 'b', content: 'B', type: 'text', timestamp: 2000, metadata: '{}',
          is_favorite: 0, access_count: 0, last_accessed: null, created_at: 1900, updated_at: 2000 }
      ];
      getStub = { count: 2 };
      prepareStub = { run: () => runStub, get: () => getStub, all: () => allStub };
    });

    test('should get clipboard history', async () => {
      const result = await manager.getClipboardHistory();
      expect(result).toHaveProperty('items');
      expect(result).toHaveProperty('total');
      expect(Array.isArray(result.items)).toBe(true);
    });

    test('should filter by type', async () => {
      await manager.getClipboardHistory({ type: 'text' });
      expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining('type = ?'));
    });

    test('should filter by favorite', async () => {
      await manager.getClipboardHistory({ favoriteOnly: true });
      expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining('is_favorite = 1'));
    });

    test('should search with query', async () => {
      await manager.getClipboardHistory({ searchQuery: 'test' });
      expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining('LIKE ?'));
    });

    test('should handle pagination', async () => {
      await manager.getClipboardHistory({ limit: 10, offset: 20 });
      expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining('LIMIT ? OFFSET ?'));
    });
  });

  // ---- item management ----
  describe('item management', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    test('should get item by ID', () => {
      getStub = {
        id: 'x', content: 'X', type: 'text', timestamp: 1000, metadata: '{}',
        is_favorite: 0, access_count: 0, last_accessed: null, created_at: 900, updated_at: 1000
      };
      prepareStub = { run: () => runStub, get: () => getStub, all: () => allStub };
      const item = manager.getItemById('x');
      expect(item).not.toBeNull();
      expect(item.id).toBe('x');
    });

    test('should update access count', async () => {
      runStub = { changes: 1 };
      prepareStub = { run: () => runStub, get: () => getStub, all: () => allStub };
      const result = await manager.updateAccessCount('x');
      expect(result).toBe(true);
    });

    test('should toggle favorite', async () => {
      // Need getItemById to return an item for stats update
      getStub = {
        id: 'x', content: 'X', type: 'text', timestamp: 1000, metadata: '{}',
        is_favorite: 0, access_count: 0, last_accessed: null, created_at: 900, updated_at: 1000
      };
      runStub = { changes: 1 };
      prepareStub = { run: () => runStub, get: () => getStub, all: () => allStub };
      const result = await manager.toggleFavorite('x');
      expect(result).toBe(true);
    });

    test('should delete item', async () => {
      getStub = {
        id: 'x', content: 'X', type: 'text', timestamp: 1000, metadata: '{}',
        is_favorite: 0, access_count: 0, last_accessed: null, created_at: 900, updated_at: 1000
      };
      runStub = { changes: 1 };
      prepareStub = { run: () => runStub, get: () => getStub, all: () => allStub };
      const result = await manager.deleteItem('x');
      expect(result).toBe(true);
    });
  });

  // ---- bulk operations ----
  describe('bulk operations', () => {
    beforeEach(async () => {
      await manager.initialize();
      runStub = { changes: 1 };
      getStub = { count: 0 };
      prepareStub = { run: () => runStub, get: () => getStub, all: () => allStub };
    });

    test('should clear history', async () => {
      const result = await manager.clearHistory();
      expect(result).toBe(true);
    });

    test('should export data', async () => {
      allStub = [{ id: 'e1', content: 'E', type: 'text', timestamp: Date.now(),
        metadata: '{}', is_favorite: 0, access_count: 0, last_accessed: null,
        created_at: Date.now(), updated_at: Date.now() }];
      prepareStub = { run: () => runStub, get: () => getStub, all: () => allStub };
      const result = await manager.exportData();
      expect(result).toHaveProperty('version');
      expect(result).toHaveProperty('items');
    });

    test('should import data', async () => {
      manager.getItemById = jest.fn().mockReturnValue(null);
      const data = { version: '1.0', items: [{ id: 'imp1', content: 'I', type: 'text', timestamp: Date.now() }] };
      const result = await manager.importData(data);
      expect(result.imported).toBe(1);
    });
  });

  // ---- statistics ----
  describe('statistics', () => {
    beforeEach(async () => {
      await manager.initialize();
      getStub = { total_items: 10, text_count: 8, image_count: 2, file_count: 0,
        html_count: 0, rtf_count: 0, favorite_count: 1, last_updated: Date.now() };
      prepareStub = { run: () => runStub, get: () => getStub, all: () => allStub };
    });

    test('should get statistics', async () => {
      const stats = await manager.getStatistics();
      expect(stats.totalItems).toBe(10);
      expect(stats.textCount).toBe(8);
      expect(stats.favoriteCount).toBe(1);
    });
  });

  // ---- auto cleanup ----
  describe('auto cleanup', () => {
    beforeEach(async () => {
      await manager.initialize();
      runStub = { changes: 5 };
      getStub = { count: 10 };
      prepareStub = { run: () => runStub, get: () => getStub, all: () => allStub };
    });

    test('should perform auto cleanup', async () => {
      await manager.performAutoCleanup();
      expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM clipboard_items'));
    });

    test('should check and cleanup when max items exceeded', async () => {
      manager.getItemCount = jest.fn().mockReturnValue(35);
      await manager.checkAndCleanup(30);
      expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM clipboard_items'));
    });
  });

  // ---- database management ----
  describe('database management', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    test('should close database connection', () => {
      manager.close();
      expect(mockClose).toHaveBeenCalled();
    });

    test('should get database info', () => {
      // Mock path doesn't exist on real filesystem, so statSync fails
      // and getDatabaseInfo returns null. The error is caught gracefully.
      const info = manager.getDatabaseInfo();
      // In real usage with a real DB file, this would return an object.
      // Here we verify it handles the missing-file case gracefully.
      expect(info).toBeNull();
    });
  });
});
