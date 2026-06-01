const EventEmitter = require('events');

// ---- E2E SIMULATION ----
// Simulate: clipboard → ClipboardWatcher → events → store logic → renderer notification
// Only mocking electron internals; ClipboardWatcher logic is REAL

const mockClipboard = {
  _formats: ['text/plain'],
  _text: '',
  availableFormats() { return [...this._formats]; },
  readText() { return this._text; },
  readHTML() { return '<p>' + this._text + '</p>'; },
  readRTF() { return '{\\rtf1 ' + this._text + '}'; },
  readImage() { const img = { toDataURL() { return 'data:image/png;base64,FAKE'; }, getSize() { return { width:1, height:1 }; } }; return img; },
  readBuffer() { return null; },
  writeText(t) { this._text = t; this._formats = ['text/plain']; },
  simulateBrowserCopy(text) { this._text = text; this._formats = ['text/html', 'text/plain']; },
  simulatePlainCopy(text) { this._text = text; this._formats = ['text/plain']; }
};

jest.mock('electron', () => ({
  app: { getPath: () => '/tmp/clipboard-pipe', getName: () => 'CM', getVersion: () => '1.0', whenReady: () => Promise.resolve(), on: jest.fn() },
  clipboard: mockClipboard,
  BrowserWindow: jest.fn(function() { this.webContents = { send: jest.fn(), isDestroyed: () => false }; this.show=jest.fn(); this.hide=jest.fn(); this.focus=jest.fn(); this.loadFile=jest.fn(); this.on=jest.fn(); this.once=jest.fn(); this.removeAllListeners=jest.fn(); this.isDestroyed=()=>false; this.close=jest.fn(); }),
  globalShortcut: { register: jest.fn(()=>true), unregisterAll: jest.fn() },
  ipcMain: { handle: jest.fn() }
}));

jest.mock('../../src/main/SettingsManager', () => ({
  getSettingsManager: jest.fn(() => ({ getAll: jest.fn(() => ({ throttleDelay:200, maxItems:30, clearAfterDays:1, saveText:true, saveImages:true, saveFiles:false, saveHTML:false, saveRTF:false })) }))
}));

const { ClipboardWatcher } = require('../../src/main/ClipboardWatcher');

describe('E2E Clipboard Pipeline', () => {
  let watcher, captured, sent;

  beforeEach(() => {
    captured = [];
    sent = [];
    mockClipboard.writeText('');
    watcher = new ClipboardWatcher();

    watcher.on('clipboard-changed', (data) => {
      captured.push({ ...data });
      // Simulate storeClipboardItem + webContents.send
      if (data.type === 'text' && typeof data.content === 'string' && data.content.trim()) {
        sent.push({ id: `item-${Date.now()}`, content: data.content, type: data.type, timestamp: data.timestamp });
      }
    });
    watcher.on('error', () => {});
  });

  afterEach(() => { if (watcher.isRunning) watcher.stop(); });

  // TEST 1
  test('plain text copy → detected as text → sent to renderer', () => {
    watcher.start();
    mockClipboard.simulatePlainCopy('Hello World');
    watcher.checkNow();
    expect(captured.length).toBe(1);
    expect(captured[0].type).toBe('text');
    expect(captured[0].content).toBe('Hello World');
    expect(sent.length).toBe(1);
    expect(sent[0].content).toBe('Hello World');
  });

  // TEST 2
  test('browser copy (HTML+plain) → detected as TEXT not HTML', () => {
    watcher.start();
    mockClipboard.simulateBrowserCopy('Browser text');
    watcher.checkNow();
    expect(captured.length).toBeGreaterThanOrEqual(1);
    expect(captured[0].type).toBe('text');
    expect(captured[0].content).toBe('Browser text');
  });

  // TEST 3
  test('same content twice → only one event', () => {
    watcher.start();
    mockClipboard.simulatePlainCopy('Duplicate');
    watcher.checkNow();
    expect(captured.length).toBe(1);
    watcher.checkNow();
    expect(captured.length).toBe(1);
  });

  // TEST 4
  test('different content → two events', () => {
    watcher.start();
    mockClipboard.simulatePlainCopy('First');
    watcher.checkNow();
    mockClipboard.simulatePlainCopy('Second');
    watcher.checkNow();
    expect(captured.length).toBe(2);
    expect(captured[1].content).toBe('Second');
  });

  // TEST 5
  test('empty content → filtered', () => {
    watcher.start();
    mockClipboard.simulatePlainCopy('');
    watcher.checkNow();
    expect(captured.length).toBe(0);
    mockClipboard.simulatePlainCopy('   ');
    watcher.checkNow();
    expect(captured.length).toBe(0);
  });

  // TEST 6
  test('emitted data has correct shape', () => {
    watcher.start();
    mockClipboard.simulatePlainCopy('Shape test');
    watcher.checkNow();
    expect(captured[0].content).toBe('Shape test');
    expect(captured[0].type).toBe('text');
    expect(typeof captured[0].timestamp).toBe('number');
    expect(captured[0].timestamp).toBeGreaterThan(0);
    expect(captured[0].metadata).toHaveProperty('platform');
    expect(captured[0].metadata).toHaveProperty('length');
  });

  // TEST 7
  test('rapid successive copies → all captured', () => {
    watcher.start();
    ['A','B','C','D','E'].forEach(t => { mockClipboard.simulatePlainCopy(t); watcher.checkNow(); });
    expect(captured.length).toBe(5);
  });

  // TEST 8 — regression: verify the exact bug scenario
  test('REGRESSION: text copied in browser should appear as text item', () => {
    watcher.start();
    // Simulate the browser copy scenario that was broken
    mockClipboard._formats = ['text/html', 'text/plain'];
    mockClipboard._text = 'Actually copied from Chrome';
    watcher.checkNow();
    expect(captured.length).toBe(1);
    expect(captured[0].type).toBe('text');
    expect(captured[0].content).toBe('Actually copied from Chrome');
  });
});
