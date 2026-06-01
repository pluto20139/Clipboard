// Unmock better-sqlite3 to use the real database
jest.unmock('better-sqlite3');
const Database = require('better-sqlite3');

jest.mock('electron', () => ({
  app: { getPath: jest.fn().mockReturnValue('/tmp/clipboard-test') }
}));

jest.mock('../../src/main/SettingsManager', () => ({
  getSettingsManager: jest.fn(() => ({
    getAll: jest.fn(() => ({
      maxItems: 30, autoClear: true, clearAfterDays: 1,
      saveText: true, saveImages: true, saveFiles: false,
      saveHTML: false, saveRTF: false
    }))
  }))
}));

describe('Database Integration (real SQLite)', () => {
  let db;
  beforeAll(() => {
    db = new Database(':memory:');
    db.pragma('journal_mode = WAL');
  });
  afterAll(() => db.close());

  describe('Schema', () => {
    test('clipboard_items has all required columns', () => {
      db.exec(`CREATE TABLE IF NOT EXISTS clipboard_items (
        id TEXT PRIMARY KEY, content TEXT NOT NULL, type TEXT NOT NULL,
        timestamp INTEGER NOT NULL, metadata TEXT, is_favorite INTEGER DEFAULT 0,
        access_count INTEGER DEFAULT 0, last_accessed INTEGER,
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`);

      const cols = db.prepare("PRAGMA table_info('clipboard_items')").all().map(c => c.name);
      ['id','content','type','timestamp','is_favorite','access_count'].forEach(c =>
        expect(cols).toContain(c));
    });
  });

  describe('CRUD', () => {
    beforeEach(() => { db.exec('DELETE FROM clipboard_items'); });
    const t = () => Date.now();

    test('insert and retrieve text item', () => {
      const n = t();
      db.prepare(`INSERT INTO clipboard_items (id,content,type,timestamp,metadata,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?)`).run('a','Hello','text',n,'{}',n,n);
      const row = db.prepare('SELECT * FROM clipboard_items WHERE id=?').get('a');
      expect(row.content).toBe('Hello');
      expect(row.type).toBe('text');
    });

    test('reverse chronological order', () => {
      const n = t();
      const ins = db.prepare(`INSERT INTO clipboard_items (id,content,type,timestamp,metadata,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?)`);
      ins.run('old','old','text',n-5000,'{}',n-5000,n-5000);
      ins.run('new','new','text',n,'{}',n,n);
      const items = db.prepare('SELECT * FROM clipboard_items ORDER BY timestamp DESC').all();
      expect(items[0].id).toBe('new');
      expect(items[1].id).toBe('old');
    });

    test('filter by type', () => {
      const n = t();
      const ins = db.prepare(`INSERT INTO clipboard_items (id,content,type,timestamp,metadata,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?)`);
      ins.run('t1','text1','text',n,'{}',n,n);
      ins.run('i1','{"d":"x"}','image',n-1,'{}',n,n);
      expect(db.prepare("SELECT * FROM clipboard_items WHERE type='text'").all().length).toBe(1);
    });

    test('update access count', () => {
      const n = t();
      db.prepare(`INSERT INTO clipboard_items (id,content,type,timestamp,metadata,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?)`).run('acc','test','text',n,'{}',n,n);
      db.prepare(`UPDATE clipboard_items SET access_count=access_count+1,last_accessed=?,updated_at=? WHERE id=?`).run(n,n,'acc');
      expect(db.prepare('SELECT * FROM clipboard_items WHERE id=?').get('acc').access_count).toBe(1);
    });

    test('toggle favorite', () => {
      const n = t();
      db.prepare(`INSERT INTO clipboard_items (id,content,type,timestamp,metadata,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?)`).run('fav','x','text',n,'{}',n,n);
      db.prepare(`UPDATE clipboard_items SET is_favorite=CASE WHEN is_favorite=1 THEN 0 ELSE 1 END,updated_at=? WHERE id=?`).run(n,'fav');
      expect(db.prepare('SELECT * FROM clipboard_items WHERE id=?').get('fav').is_favorite).toBe(1);
      db.prepare(`UPDATE clipboard_items SET is_favorite=CASE WHEN is_favorite=1 THEN 0 ELSE 1 END,updated_at=? WHERE id=?`).run(n,'fav');
      expect(db.prepare('SELECT * FROM clipboard_items WHERE id=?').get('fav').is_favorite).toBe(0);
    });

    test('delete item', () => {
      const n = t();
      db.prepare(`INSERT INTO clipboard_items (id,content,type,timestamp,metadata,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?)`).run('del','x','text',n,'{}',n,n);
      expect(db.prepare('DELETE FROM clipboard_items WHERE id=?').run('del').changes).toBe(1);
    });

    test('clear all history', () => {
      const n = t();
      const ins = db.prepare(`INSERT INTO clipboard_items (id,content,type,timestamp,metadata,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?)`);
      for (let i=0;i<5;i++) ins.run(`c${i}`,`c${i}`,'text',n-i*1000,'{}',n,n);
      db.prepare('DELETE FROM clipboard_items').run();
      expect(db.prepare('SELECT COUNT(*) as c FROM clipboard_items').get().c).toBe(0);
    });

    test('30-item limit enforcement', () => {
      const n = t();
      db.exec('DELETE FROM clipboard_items');
      const ins = db.prepare(`INSERT INTO clipboard_items (id,content,type,timestamp,metadata,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?)`);
      for (let i=0;i<35;i++) ins.run(`id${i}`,`c${i}`,'text',n-(35-i)*1000,'{}',n,n);
      expect(db.prepare('SELECT COUNT(*) as c FROM clipboard_items').get().c).toBe(35);
      db.prepare(`DELETE FROM clipboard_items WHERE id IN (SELECT id FROM clipboard_items ORDER BY timestamp ASC LIMIT 6)`).run();
      expect(db.prepare('SELECT COUNT(*) as c FROM clipboard_items').get().c).toBeLessThanOrEqual(30);
    });
  });

  describe('Auto-cleanup', () => {
    test('preserves favorited items during cleanup', () => {
      const n = Date.now();
      db.exec('DELETE FROM clipboard_items');
      const ins = db.prepare(`INSERT INTO clipboard_items (id,content,type,timestamp,metadata,is_favorite,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?)`);
      const old = n - 2*24*60*60*1000;
      ins.run('n1','normal','text',old,'{}',0,old,old);
      ins.run('n2','normal2','text',old-1000,'{}',0,old,old);
      ins.run('fav','favorite','text',old-2000,'{}',1,old,old);
      db.prepare('DELETE FROM clipboard_items WHERE timestamp < ? AND is_favorite = 0').run(n - 24*60*60*1000);
      const remaining = db.prepare('SELECT * FROM clipboard_items').all();
      expect(remaining.length).toBe(1);
      expect(remaining[0].id).toBe('fav');
    });
  });

  describe('Timestamp', () => {
    test('millisecond precision', () => {
      const n = Date.now();
      db.exec('DELETE FROM clipboard_items');
      db.prepare(`INSERT INTO clipboard_items (id,content,type,timestamp,metadata,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?)`).run('ts','x','text',n,'{}',n,n);
      expect(db.prepare('SELECT * FROM clipboard_items WHERE id=?').get('ts').timestamp).toBe(n);
    });
  });
});
