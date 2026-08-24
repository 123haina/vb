import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 数据库文件路径
const dbPath = path.join(__dirname, '..', 'data', 'chat.db');

// 确保 data 目录存在
import fs from 'fs';
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 创建数据库连接
const db: Database.Database = new Database(dbPath);

// 启用 WAL 模式以提高性能
db.pragma('journal_mode = WAL');

// 初始化数据库表
db.exec(`
  -- 会话表
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    model TEXT NOT NULL,
    sdk_session_id TEXT,
    intent TEXT DEFAULT 'general',
    is_escalated INTEGER DEFAULT 0,
    user_name TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  -- 消息表
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    model TEXT,
    intent TEXT,
    created_at TEXT NOT NULL,
    tool_calls TEXT,
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
  );

  -- 为会话 ID 创建索引
  CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id);

  -- FAQ 知识库表
  CREATE TABLE IF NOT EXISTS faq_items (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    keywords TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  -- 满意度评分表
  CREATE TABLE IF NOT EXISTS satisfaction_ratings (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    message_id TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
  );

  -- 为评分查询创建索引
  CREATE INDEX IF NOT EXISTS idx_ratings_session_id ON satisfaction_ratings(session_id);
  CREATE INDEX IF NOT EXISTS idx_ratings_created_at ON satisfaction_ratings(created_at);
`);

// 数据库迁移：为旧表添加新列
try {
  const sessionInfo = db.prepare("PRAGMA table_info(sessions)").all() as Array<{ name: string }>;
  if (!sessionInfo.some(col => col.name === 'intent')) {
    db.exec("ALTER TABLE sessions ADD COLUMN intent TEXT DEFAULT 'general'");
  }
  if (!sessionInfo.some(col => col.name === 'is_escalated')) {
    db.exec("ALTER TABLE sessions ADD COLUMN is_escalated INTEGER DEFAULT 0");
  }
  if (!sessionInfo.some(col => col.name === 'user_name')) {
    db.exec("ALTER TABLE sessions ADD COLUMN user_name TEXT");
  }
} catch (e) {
  // 忽略
}

try {
  const msgInfo = db.prepare("PRAGMA table_info(messages)").all() as Array<{ name: string }>;
  if (!msgInfo.some(col => col.name === 'intent')) {
    db.exec("ALTER TABLE messages ADD COLUMN intent TEXT");
  }
} catch (e) {
  // 忽略
}

// 类型定义
export interface DbSession {
  id: string;
  title: string;
  model: string;
  sdk_session_id: string | null;
  intent: string;
  is_escalated: number;
  user_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  model: string | null;
  intent: string | null;
  created_at: string;
  tool_calls: string | null;
}

export interface DbFaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  keywords: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbSatisfactionRating {
  id: string;
  session_id: string;
  message_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

// ============= 会话操作 =============

export function getAllSessions(): DbSession[] {
  const stmt = db.prepare('SELECT * FROM sessions ORDER BY updated_at DESC');
  return stmt.all() as DbSession[];
}

export function getSession(id: string): DbSession | undefined {
  const stmt = db.prepare('SELECT * FROM sessions WHERE id = ?');
  return stmt.get(id) as DbSession | undefined;
}

export function createSession(session: DbSession): DbSession {
  const stmt = db.prepare(`
    INSERT INTO sessions (id, title, model, sdk_session_id, intent, is_escalated, user_name, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    session.id, session.title, session.model, session.sdk_session_id,
    session.intent || 'general', session.is_escalated || 0, session.user_name,
    session.created_at, session.updated_at
  );
  return session;
}

export function updateSession(id: string, updates: Partial<Pick<DbSession, 'title' | 'model' | 'sdk_session_id' | 'intent' | 'is_escalated' | 'user_name'>>): boolean {
  const fields: string[] = [];
  const values: any[] = [];
  
  if (updates.title !== undefined) { fields.push('title = ?'); values.push(updates.title); }
  if (updates.model !== undefined) { fields.push('model = ?'); values.push(updates.model); }
  if (updates.sdk_session_id !== undefined) { fields.push('sdk_session_id = ?'); values.push(updates.sdk_session_id); }
  if (updates.intent !== undefined) { fields.push('intent = ?'); values.push(updates.intent); }
  if (updates.is_escalated !== undefined) { fields.push('is_escalated = ?'); values.push(updates.is_escalated); }
  if (updates.user_name !== undefined) { fields.push('user_name = ?'); values.push(updates.user_name); }
  
  if (fields.length === 0) return false;
  
  fields.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);
  
  const stmt = db.prepare(`UPDATE sessions SET ${fields.join(', ')} WHERE id = ?`);
  const result = stmt.run(...values);
  return result.changes > 0;
}

export function deleteSession(id: string): boolean {
  const stmt = db.prepare('DELETE FROM sessions WHERE id = ?');
  const result = stmt.run(id);
  return result.changes > 0;
}

// ============= 消息操作 =============

export function getMessagesBySession(sessionId: string): DbMessage[] {
  const stmt = db.prepare('SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC');
  return stmt.all(sessionId) as DbMessage[];
}

export function createMessage(message: DbMessage): DbMessage {
  const stmt = db.prepare(`
    INSERT INTO messages (id, session_id, role, content, model, intent, created_at, tool_calls)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    message.id, message.session_id, message.role, message.content,
    message.model, message.intent, message.created_at, message.tool_calls
  );
  
  const updateStmt = db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?');
  updateStmt.run(new Date().toISOString(), message.session_id);
  
  return message;
}

export function updateMessage(id: string, updates: Partial<Pick<DbMessage, 'content' | 'tool_calls' | 'intent'>>): boolean {
  const fields: string[] = [];
  const values: any[] = [];
  
  if (updates.content !== undefined) { fields.push('content = ?'); values.push(updates.content); }
  if (updates.tool_calls !== undefined) { fields.push('tool_calls = ?'); values.push(updates.tool_calls); }
  if (updates.intent !== undefined) { fields.push('intent = ?'); values.push(updates.intent); }
  
  if (fields.length === 0) return false;
  
  values.push(id);
  
  const stmt = db.prepare(`UPDATE messages SET ${fields.join(', ')} WHERE id = ?`);
  const result = stmt.run(...values);
  return result.changes > 0;
}

export function deleteMessage(id: string): boolean {
  const stmt = db.prepare('DELETE FROM messages WHERE id = ?');
  const result = stmt.run(id);
  return result.changes > 0;
}

// ============= FAQ 知识库操作 =============

export function getAllFaqs(): DbFaqItem[] {
  const stmt = db.prepare('SELECT * FROM faq_items ORDER BY category, created_at');
  return stmt.all() as DbFaqItem[];
}

export function getFaqsByCategory(category: string): DbFaqItem[] {
  const stmt = db.prepare('SELECT * FROM faq_items WHERE category = ? ORDER BY created_at');
  return stmt.all(category) as DbFaqItem[];
}

export function createFaq(faq: DbFaqItem): DbFaqItem {
  const stmt = db.prepare(`
    INSERT INTO faq_items (id, category, question, answer, keywords, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(faq.id, faq.category, faq.question, faq.answer, faq.keywords, faq.created_at, faq.updated_at);
  return faq;
}

export function deleteFaq(id: string): boolean {
  const stmt = db.prepare('DELETE FROM faq_items WHERE id = ?');
  const result = stmt.run(id);
  return result.changes > 0;
}

// 获取格式化的 FAQ 文本（用于注入系统提示词）
export function getFaqText(): string {
  const faqs = getAllFaqs();
  if (faqs.length === 0) return '';
  
  const byCategory: Record<string, DbFaqItem[]> = {};
  faqs.forEach(faq => {
    if (!byCategory[faq.category]) byCategory[faq.category] = [];
    byCategory[faq.category].push(faq);
  });
  
  let text = '';
  for (const [category, items] of Object.entries(byCategory)) {
    text += `\n【${category}】\n`;
    items.forEach((item, i) => {
      text += `${i + 1}. Q: ${item.question}\n   A: ${item.answer}\n`;
    });
  }
  return text;
}

// ============= 满意度评分操作 =============

export function createRating(rating: DbSatisfactionRating): DbSatisfactionRating {
  const stmt = db.prepare(`
    INSERT INTO satisfaction_ratings (id, session_id, message_id, rating, comment, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  stmt.run(rating.id, rating.session_id, rating.message_id, rating.rating, rating.comment, rating.created_at);
  return rating;
}

export function getRatingsBySession(sessionId: string): DbSatisfactionRating[] {
  const stmt = db.prepare('SELECT * FROM satisfaction_ratings WHERE session_id = ? ORDER BY created_at ASC');
  return stmt.all(sessionId) as DbSatisfactionRating[];
}

export function getRatingByMessage(messageId: string): DbSatisfactionRating | undefined {
  const stmt = db.prepare('SELECT * FROM satisfaction_ratings WHERE message_id = ?');
  return stmt.get(messageId) as DbSatisfactionRating | undefined;
}

// ============= 管理后台统计 =============

export function getAdminStats() {
  const totalSessions = (db.prepare('SELECT COUNT(*) as count FROM sessions').get() as { count: number }).count;
  const totalMessages = (db.prepare('SELECT COUNT(*) as count FROM messages').get() as { count: number }).count;
  const escalatedSessions = (db.prepare('SELECT COUNT(*) as count FROM sessions WHERE is_escalated = 1').get() as { count: number }).count;
  const totalRatings = (db.prepare('SELECT COUNT(*) as count FROM satisfaction_ratings').get() as { count: number }).count;
  
  const avgRatingResult = db.prepare('SELECT AVG(rating) as avg FROM satisfaction_ratings').get() as { avg: number | null };
  const avgRating = avgRatingResult.avg ? Math.round(avgRatingResult.avg * 100) / 100 : 0;
  
  // 意图分布
  const intentDist = db.prepare(`
    SELECT intent, COUNT(*) as count FROM sessions GROUP BY intent
  `).all() as { intent: string; count: number }[];
  
  // 评分分布
  const ratingDist = db.prepare(`
    SELECT rating, COUNT(*) as count FROM satisfaction_ratings GROUP BY rating ORDER BY rating
  `).all() as { rating: number; count: number }[];
  
  // 最近7天每日会话数
  const dailyStats = db.prepare(`
    SELECT DATE(created_at) as date, COUNT(*) as sessions 
    FROM sessions 
    WHERE created_at >= datetime('now', '-7 days')
    GROUP BY DATE(created_at) 
    ORDER BY date DESC
  `).all() as { date: string; sessions: number }[];
  
  // 最近7天每日评分
  const dailyRatings = db.prepare(`
    SELECT DATE(created_at) as date, AVG(rating) as avg_rating, COUNT(*) as count
    FROM satisfaction_ratings 
    WHERE created_at >= datetime('now', '-7 days')
    GROUP BY DATE(created_at) 
    ORDER BY date DESC
  `).all() as { date: string; avg_rating: number; count: number }[];
  
  return {
    totalSessions,
    totalMessages,
    escalatedSessions,
    totalRatings,
    avgRating,
    intentDistribution: intentDist,
    ratingDistribution: ratingDist,
    dailyStats,
    dailyRatings,
  };
}

export function getAdminConversations(limit = 50, offset = 0) {
  const sessions = db.prepare(`
    SELECT * FROM sessions ORDER BY updated_at DESC LIMIT ? OFFSET ?
  `).all(limit, offset) as DbSession[];
  
  return sessions.map(session => {
    const messages = getMessagesBySession(session.id);
    const ratings = getRatingsBySession(session.id);
    const avgRating = ratings.length > 0
      ? Math.round((ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length) * 100) / 100
      : null;
    
    return {
      ...session,
      messageCount: messages.length,
      is_escalated: Boolean(session.is_escalated),
      avgRating,
      ratingCount: ratings.length,
      lastMessage: messages.length > 0 ? messages[messages.length - 1].content.slice(0, 100) : '',
    };
  });
}

// 批量创建消息
export function createMessages(messages: DbMessage[]): void {
  const stmt = db.prepare(`
    INSERT INTO messages (id, session_id, role, content, model, intent, created_at, tool_calls)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const insertMany = db.transaction((msgs: DbMessage[]) => {
    for (const msg of msgs) {
      stmt.run(msg.id, msg.session_id, msg.role, msg.content, msg.model, msg.intent, msg.created_at, msg.tool_calls);
    }
  });
  
  insertMany(messages);
}

// 清空所有数据
export function clearAllData(): void {
  db.exec('DELETE FROM satisfaction_ratings');
  db.exec('DELETE FROM messages');
  db.exec('DELETE FROM faq_items');
  db.exec('DELETE FROM sessions');
}

export default db;
