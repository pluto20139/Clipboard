const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');
const { getSettingsManager } = require('./SettingsManager');

class ClipboardHistoryManager {
  constructor() {
    this.db = null;
    this.dbPath = null;
    this.settingsManager = null;
    this.isInitialized = false;
    this.cleanupTimer = null;
  }

  // 初始化数据库
  async initialize() {
    try {
      this.settingsManager = getSettingsManager();

      // 设置数据库路径
      const userDataPath = app.getPath('userData');
      this.dbPath = path.join(userDataPath, 'clipboard-history.db');

      // 创建数据库连接
      this.db = new Database(this.dbPath);

      // 启用外键约束
      this.db.pragma('foreign_keys = ON');

      // 创建表结构
      this.createTables();

      // 创建索引
      this.createIndexes();

      // 设置性能优化
      this.configureDatabase();

      this.isInitialized = true;
      console.log('💾 Clipboard history manager initialized');
      console.log(`📁 Database path: ${this.dbPath}`);

      // 启动自动清理任务
      this.startAutoCleanup();

      return true;
    } catch (error) {
      console.error('❌ Error initializing clipboard history manager:', error);
      throw error;
    }
  }

  // 创建表结构
  createTables() {
    // 剪贴板历史表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS clipboard_items (
        id TEXT PRIMARY KEY,
        content TEXT NOT NULL,
        type TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        metadata TEXT,
        is_favorite INTEGER DEFAULT 0,
        access_count INTEGER DEFAULT 0,
        last_accessed INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `);

    // 搜索索引表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS search_index (
        docid INTEGER PRIMARY KEY,
        content TEXT,
        type TEXT,
        timestamp INTEGER
      )
    `);

    // 统计表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS statistics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        total_items INTEGER DEFAULT 0,
        text_count INTEGER DEFAULT 0,
        image_count INTEGER DEFAULT 0,
        file_count INTEGER DEFAULT 0,
        html_count INTEGER DEFAULT 0,
        rtf_count INTEGER DEFAULT 0,
        favorite_count INTEGER DEFAULT 0,
        last_updated INTEGER NOT NULL
      )
    `);

    // 插入初始统计记录
    const statsExists = this.db.prepare('SELECT 1 FROM statistics WHERE id = 1').get();
    if (!statsExists) {
      this.db.prepare(`
        INSERT INTO statistics (
          total_items, text_count, image_count, file_count,
          html_count, rtf_count, favorite_count, last_updated
        ) VALUES (0, 0, 0, 0, 0, 0, 0, ?)
      `).run(Date.now());
    }

    console.log('📊 Database tables created successfully');
  }

  // 创建索引
  createIndexes() {
    // 时间索引
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_timestamp
      ON clipboard_items(timestamp DESC)
    `);

    // 类型索引
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_type
      ON clipboard_items(type)
    `);

    // 收藏索引
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_favorite
      ON clipboard_items(is_favorite DESC, timestamp DESC)
    `);

    // 搜索索引（FTS5）
    try {
      this.db.exec(`
        CREATE VIRTUAL TABLE IF NOT EXISTS clipboard_search
        USING fts5(content, type, content_rowid=clipboard_items.rowid)
      `);
    } catch (error) {
      console.warn('⚠️  FTS5 not available, search performance may be reduced');
    }

    console.log('📈 Database indexes created successfully');
  }

  // 配置数据库性能
  configureDatabase() {
    // 性能优化设置
    this.db.pragma('journal_mode = WAL'); // Write-Ahead Logging
    this.db.pragma('synchronous = NORMAL'); // 平衡性能和数据安全
    this.db.pragma('cache_size = -10000'); // 10MB 缓存
    this.db.pragma('temp_store = MEMORY'); // 临时表存储在内存中
    this.db.pragma('page_size = 4096'); // 4KB 页大小

    console.log('⚡ Database performance configured');
  }

  // 添加剪贴板项目
  async addClipboardItem(item) {
    if (!this.isInitialized) {
      throw new Error('Database not initialized');
    }

    try {
      const settings = this.settingsManager.getAll();

      // 检查是否应该存储此类型
      if (!this.shouldStoreType(item.type, settings)) {
        console.log(`⏭️  Skipping ${item.type} item (disabled in settings)`);
        return null;
      }

      // 内容去重：检查是否已有相同 content + type 的记录
      const serializedContent = this.serializeContent(item.content);
      const existingStmt = this.db.prepare(
        'SELECT id FROM clipboard_items WHERE content = ? AND type = ? ORDER BY timestamp DESC LIMIT 1'
      );
      const existing = existingStmt.get(serializedContent, item.type);

      if (existing) {
        // 已存在相同内容，更新时间戳
        this.db.prepare(
          'UPDATE clipboard_items SET timestamp = ?, updated_at = ? WHERE id = ?'
        ).run(item.timestamp || Date.now(), Date.now(), existing.id);

        console.log(`📋 Duplicate content, updated item: ${existing.id}`);
        return { id: existing.id, success: true, duplicate: true };
      }

      // 检查最大项目数
      await this.checkAndCleanup(settings.maxItems);

      // 准备数据
      const data = this.prepareItemData(item);

      // 插入记录
      const stmt = this.db.prepare(`
        INSERT INTO clipboard_items (
          id, content, type, timestamp, metadata,
          is_favorite, access_count, last_accessed,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const result = stmt.run(
        data.id,
        data.content,
        data.type,
        data.timestamp,
        JSON.stringify(data.metadata),
        data.isFavorite,
        data.accessCount,
        data.lastAccessed,
        data.createdAt,
        data.updatedAt
      );

      // 更新搜索索引
      this.updateSearchIndex(data);

      // 更新统计信息
      await this.updateStatistics(data.type, 1);

      console.log(`📦 Added clipboard item: ${data.id} (${data.type})`);
      return { id: data.id, success: true };
    } catch (error) {
      console.error('❌ Error adding clipboard item:', error);
      throw error;
    }
  }

  // 准备项目数据
  prepareItemData(item) {
    const now = Date.now();

    return {
      id: item.id || `${now}-${Math.random().toString(36).substr(2, 9)}`,
      content: this.serializeContent(item.content),
      type: item.type,
      timestamp: item.timestamp || now,
      metadata: item.metadata || {},
      isFavorite: 0,
      accessCount: 0,
      lastAccessed: null,
      createdAt: now,
      updatedAt: now
    };
  }

  // 序列化内容
  serializeContent(content) {
    if (typeof content === 'string') {
      return content;
    } else if (typeof content === 'object') {
      return JSON.stringify(content);
    } else {
      return String(content);
    }
  }

  // 反序列化内容
  deserializeContent(content, type) {
    try {
      switch (type) {
        case 'text':
          return content;
        case 'image':
        case 'file':
        case 'html':
        case 'rtf':
          return JSON.parse(content);
        default:
          return content;
      }
    } catch (error) {
      console.error('Error deserializing content:', error);
      return content;
    }
  }

  // 检查是否应该存储此类型
  shouldStoreType(type, settings) {
    const typeSettings = {
      text: settings.saveText,
      image: settings.saveImages,
      file: settings.saveFiles,
      html: settings.saveHTML,
      rtf: settings.saveRTF
    };

    return typeSettings[type] !== false;
  }

  // 检查并清理旧项目（排除收藏项）
  async checkAndCleanup(maxItems) {
    const count = this.getItemCount();

    if (count >= maxItems) {
      const itemsToDelete = count - maxItems + 1;
      console.log(`🗑️  Cleaning up ${itemsToDelete} old items...`);

      // 删除最旧的非收藏项目
      const stmt = this.db.prepare(`
        DELETE FROM clipboard_items
        WHERE id IN (
          SELECT id FROM clipboard_items
          WHERE is_favorite = 0
          ORDER BY timestamp ASC
          LIMIT ?
        )
      `);

      const result = stmt.run(itemsToDelete);
      console.log(`✅ Cleaned up ${result.changes} items`);
    }
  }

  // 更新搜索索引
  updateSearchIndex(item) {
    try {
      // 删除旧索引（如果存在）
      this.db.prepare('DELETE FROM clipboard_search WHERE content_rowid = ?')
        .run(item.id);

      // 插入新索引
      this.db.prepare(`
        INSERT INTO clipboard_search (content, type, content_rowid)
        VALUES (?, ?, ?)
      `).run(item.content, item.type, item.id);
    } catch (error) {
      console.error('Error updating search index:', error);
    }
  }

  // 更新统计信息
  async updateStatistics(type, increment) {
    const typeColumn = `${type}_count`;

    this.db.prepare(`
      UPDATE statistics SET
        total_items = total_items + ?,
        ${typeColumn} = ${typeColumn} + ?,
        last_updated = ?
      WHERE id = 1
    `).run(increment, increment, Date.now());
  }

  // 获取剪贴板历史
  async getClipboardHistory(options = {}) {
    if (!this.isInitialized) {
      throw new Error('Database not initialized');
    }

    try {
      const {
        limit = 100,
        offset = 0,
        type = null,
        favoriteOnly = false,
        searchQuery = null
      } = options;

      let query = `
        SELECT * FROM clipboard_items
        WHERE 1=1
      `;

      const params = [];

      // 类型过滤
      if (type) {
        query += ' AND type = ?';
        params.push(type);
      }

      // 收藏过滤
      if (favoriteOnly) {
        query += ' AND is_favorite = 1';
      }

      // 搜索过滤
      if (searchQuery) {
        query += ' AND content LIKE ?';
        params.push(`%${searchQuery}%`);
      }

      // 排序和分页
      query += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);

      const stmt = this.db.prepare(query);
      const items = stmt.all(...params);

      // 转换为应用格式
      const formattedItems = items.map(item => this.formatItem(item));

      // 获取总数
      const count = this.getItemCount(options);

      return {
        items: formattedItems,
        total: count,
        hasMore: (offset + limit) < count
      };
    } catch (error) {
      console.error('❌ Error getting clipboard history:', error);
      throw error;
    }
  }

  // 格式化项目
  formatItem(dbItem) {
    return {
      id: dbItem.id,
      content: this.deserializeContent(dbItem.content, dbItem.type),
      type: dbItem.type,
      timestamp: dbItem.timestamp,
      metadata: JSON.parse(dbItem.metadata || '{}'),
      isFavorite: dbItem.isFavorite === 1,
      accessCount: dbItem.access_count,
      lastAccessed: dbItem.last_accessed,
      createdAt: dbItem.created_at,
      updatedAt: dbItem.updated_at
    };
  }

  // 获取项目数量
  getItemCount(options = {}) {
    const { type = null, favoriteOnly = false, searchQuery = null } = options;

    let query = 'SELECT COUNT(*) as count FROM clipboard_items WHERE 1=1';
    const params = [];

    if (type) {
      query += ' AND type = ?';
      params.push(type);
    }

    if (favoriteOnly) {
      query += ' AND is_favorite = 1';
    }

    if (searchQuery) {
      query += ' AND content LIKE ?';
      params.push(`%${searchQuery}%`);
    }

    const result = this.db.prepare(query).get(...params);
    return result.count;
  }

  // 搜索剪贴板历史
  async searchHistory(query, options = {}) {
    if (!this.isInitialized) {
      throw new Error('Database not initialized');
    }

    try {
      const {
        limit = 50,
        offset = 0,
        type = null
      } = options;

      let searchQuery = `
        SELECT ci.* FROM clipboard_items ci
        INNER JOIN clipboard_search cs ON ci.id = cs.content_rowid
        WHERE cs.content MATCH ?
      `;

      const params = [query];

      if (type) {
        searchQuery += ' AND ci.type = ?';
        params.push(type);
      }

      searchQuery += ' ORDER BY ci.timestamp DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);

      const stmt = this.db.prepare(searchQuery);
      const items = stmt.all(...params);

      const formattedItems = items.map(item => this.formatItem(item));

      return {
        items: formattedItems,
        query: query
      };
    } catch (error) {
      console.error('❌ Error searching clipboard history:', error);
      throw error;
    }
  }

  // 更新访问计数
  async updateAccessCount(id) {
    if (!this.isInitialized) {
      return false;
    }

    try {
      const stmt = this.db.prepare(`
        UPDATE clipboard_items
        SET access_count = access_count + 1,
            last_accessed = ?,
            updated_at = ?
        WHERE id = ?
      `);

      const result = stmt.run(Date.now(), Date.now(), id);
      return result.changes > 0;
    } catch (error) {
      console.error('❌ Error updating access count:', error);
      return false;
    }
  }

  // 切换收藏状态
  async toggleFavorite(id) {
    if (!this.isInitialized) {
      return false;
    }

    try {
      const stmt = this.db.prepare(`
        UPDATE clipboard_items
        SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END,
            updated_at = ?
        WHERE id = ?
      `);

      const result = stmt.run(Date.now(), id);

      if (result.changes > 0) {
        // 更新收藏统计
        const item = this.getItemById(id);
        if (item) {
          const increment = item.isFavorite ? -1 : 1;
          this.db.prepare(`
            UPDATE statistics
            SET favorite_count = favorite_count + ?,
                last_updated = ?
            WHERE id = 1
          `).run(increment, Date.now());
        }
      }

      return result.changes > 0;
    } catch (error) {
      console.error('❌ Error toggling favorite:', error);
      return false;
    }
  }

  // 删除项目
  async deleteItem(id) {
    if (!this.isInitialized) {
      return false;
    }

    try {
      const item = this.getItemById(id);

      const stmt = this.db.prepare('DELETE FROM clipboard_items WHERE id = ?');
      const result = stmt.run(id);

      if (result.changes > 0 && item) {
        // 从搜索索引中删除
        this.db.prepare('DELETE FROM clipboard_search WHERE content_rowid = ?')
          .run(id);

        // 更新统计信息
        await this.updateStatistics(item.type, -1);

        if (item.isFavorite) {
          this.db.prepare(`
            UPDATE statistics
            SET favorite_count = favorite_count - 1,
                last_updated = ?
            WHERE id = 1
          `).run(Date.now());
        }
      }

      return result.changes > 0;
    } catch (error) {
      console.error('❌ Error deleting item:', error);
      return false;
    }
  }

  // 清空历史
  async clearHistory() {
    if (!this.isInitialized) {
      return false;
    }

    try {
      // 清空表
      this.db.prepare('DELETE FROM clipboard_items').run();
      this.db.prepare('DELETE FROM clipboard_search').run();

      // 重置统计
      this.db.prepare(`
        UPDATE statistics SET
          total_items = 0,
          text_count = 0,
          image_count = 0,
          file_count = 0,
          html_count = 0,
          rtf_count = 0,
          favorite_count = 0,
          last_updated = ?
        WHERE id = 1
      `).run(Date.now());

      console.log('🗑️  Clipboard history cleared');
      return true;
    } catch (error) {
      console.error('❌ Error clearing history:', error);
      return false;
    }
  }

  // 根据ID获取项目
  getItemById(id) {
    if (!this.isInitialized) {
      return null;
    }

    try {
      const stmt = this.db.prepare('SELECT * FROM clipboard_items WHERE id = ?');
      const item = stmt.get(id);
      return item ? this.formatItem(item) : null;
    } catch (error) {
      console.error('❌ Error getting item by ID:', error);
      return null;
    }
  }

  // 获取统计信息
  async getStatistics() {
    if (!this.isInitialized) {
      return null;
    }

    try {
      const stmt = this.db.prepare('SELECT * FROM statistics WHERE id = 1');
      const stats = stmt.get();

      return {
        totalItems: stats.total_items,
        textCount: stats.text_count,
        imageCount: stats.image_count,
        fileCount: stats.file_count,
        htmlCount: stats.html_count,
        rtfCount: stats.rtf_count,
        favoriteCount: stats.favorite_count,
        lastUpdated: stats.last_updated
      };
    } catch (error) {
      console.error('❌ Error getting statistics:', error);
      return null;
    }
  }

  // 自动清理任务
  startAutoCleanup() {
    const settings = this.settingsManager.getAll();

    if (settings.autoClear) {
      const clearAfterMs = settings.clearAfterDays * 24 * 60 * 60 * 1000;
      const cutoffTime = Date.now() - clearAfterMs;

      const stmt = this.db.prepare(`
        DELETE FROM clipboard_items
        WHERE timestamp < ? AND is_favorite = 0
      `);

      const result = stmt.run(cutoffTime);

      if (result.changes > 0) {
        console.log(`🗑️  Auto-cleaned ${result.changes} old items`);
        this.rebuildStatistics();
      }
    }

    // 每小时检查一次（catch 浮空 Promise 防止未捕获的拒绝）
    this.cleanupTimer = setInterval(() => {
      this.performAutoCleanup().catch(() => {});
    }, 60 * 60 * 1000);
  }

  // 执行自动清理
  async performAutoCleanup() {
    const settings = this.settingsManager.getAll();

    if (!settings.autoClear) {
      return;
    }

    try {
      const clearAfterMs = settings.clearAfterDays * 24 * 60 * 60 * 1000;
      const cutoffTime = Date.now() - clearAfterMs;

      // 获取要删除的项目数量
      const countStmt = this.db.prepare(`
        SELECT COUNT(*) as count FROM clipboard_items
        WHERE timestamp < ? AND is_favorite = 0
      `);

      const { count } = countStmt.get(cutoffTime);

      if (count > 0) {
        const deleteStmt = this.db.prepare(`
          DELETE FROM clipboard_items
          WHERE timestamp < ? AND is_favorite = 0
        `);

        const result = deleteStmt.run(cutoffTime);
        console.log(`🗑️  Auto-cleaned ${result.changes} old items`);

        // 更新统计信息
        await this.rebuildStatistics();
      }
    } catch (error) {
      console.error('❌ Error in auto cleanup:', error);
    }
  }

  // 重建统计信息
  async rebuildStatistics() {
    if (!this.isInitialized) {
      return;
    }

    try {
      const stats = this.db.prepare(`
        SELECT
          COUNT(*) as total_items,
          COUNT(CASE WHEN type = 'text' THEN 1 END) as text_count,
          COUNT(CASE WHEN type = 'image' THEN 1 END) as image_count,
          COUNT(CASE WHEN type = 'file' THEN 1 END) as file_count,
          COUNT(CASE WHEN type = 'html' THEN 1 END) as html_count,
          COUNT(CASE WHEN type = 'rtf' THEN 1 END) as rtf_count,
          COUNT(CASE WHEN is_favorite = 1 THEN 1 END) as favorite_count
        FROM clipboard_items
      `).get();

      this.db.prepare(`
        UPDATE statistics SET
          total_items = ?,
          text_count = ?,
          image_count = ?,
          file_count = ?,
          html_count = ?,
          rtf_count = ?,
          favorite_count = ?,
          last_updated = ?
        WHERE id = 1
      `).run(
        stats.total_items,
        stats.text_count,
        stats.image_count,
        stats.file_count,
        stats.html_count,
        stats.rtf_count,
        stats.favorite_count,
        Date.now()
      );

      console.log('📊 Statistics rebuilt');
    } catch (error) {
      console.error('❌ Error rebuilding statistics:', error);
    }
  }

  // 导出数据
  async exportData() {
    if (!this.isInitialized) {
      throw new Error('Database not initialized');
    }

    try {
      const items = await this.getClipboardHistory({ limit: 10000 });
      const stats = await this.getStatistics();

      return {
        version: '1.0',
        exportedAt: Date.now(),
        statistics: stats,
        items: items.items
      };
    } catch (error) {
      console.error('❌ Error exporting data:', error);
      throw error;
    }
  }

  // 导入数据
  async importData(data) {
    if (!this.isInitialized) {
      throw new Error('Database not initialized');
    }

    try {
      if (!data.items || !Array.isArray(data.items)) {
        throw new Error('Invalid data format');
      }

      let imported = 0;
      let skipped = 0;

      for (const item of data.items) {
        try {
          // 检查是否已存在
          const exists = this.getItemById(item.id);
          if (!exists) {
            await this.addClipboardItem(item);
            imported++;
          } else {
            skipped++;
          }
        } catch (error) {
          console.error(`❌ Error importing item ${item.id}:`, error);
        }
      }

      // 重建统计信息
      await this.rebuildStatistics();

      console.log(`📥 Import completed: ${imported} imported, ${skipped} skipped`);
      return {
        imported,
        skipped,
        total: data.items.length
      };
    } catch (error) {
      console.error('❌ Error importing data:', error);
      throw error;
    }
  }

  // 关闭数据库连接
  close() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }

    if (this.db) {
      try { this.db.close(); } catch (e) { /* 忽略关闭错误 */ }
      this.db = null;
    }
  }

  // 获取数据库信息
  getDatabaseInfo() {
    if (!this.isInitialized) {
      return null;
    }

    try {
      const stats = fs.statSync(this.dbPath);

      return {
        path: this.dbPath,
        size: stats ? stats.size : 0,
        sizeInMB: stats ? (stats.size / (1024 * 1024)).toFixed(2) : '0',
        isInitialized: this.isInitialized
      };
    } catch (error) {
      console.error('❌ Error getting database info:', error);
      return null;
    }
  }
}

// 创建单例实例
let historyInstance = null;

function getClipboardHistoryManager() {
  if (!historyInstance) {
    historyInstance = new ClipboardHistoryManager();
  }
  return historyInstance;
}

module.exports = {
  ClipboardHistoryManager,
  getClipboardHistoryManager
};