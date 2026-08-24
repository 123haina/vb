var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
// 数据库文件路径
var dbPath = path.join(__dirname, '..', 'data', 'chat.db');
// 确保 data 目录存在
import fs from 'fs';
var dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}
// 创建数据库连接
var db = new Database(dbPath);
// 启用 WAL 模式以提高性能
db.pragma('journal_mode = WAL');
// 初始化数据库表
db.exec("\n  -- \u4F1A\u8BDD\u8868\n  CREATE TABLE IF NOT EXISTS sessions (\n    id TEXT PRIMARY KEY,\n    title TEXT NOT NULL,\n    model TEXT NOT NULL,\n    sdk_session_id TEXT,\n    intent TEXT DEFAULT 'general',\n    is_escalated INTEGER DEFAULT 0,\n    user_name TEXT,\n    created_at TEXT NOT NULL,\n    updated_at TEXT NOT NULL\n  );\n\n  -- \u6D88\u606F\u8868\n  CREATE TABLE IF NOT EXISTS messages (\n    id TEXT PRIMARY KEY,\n    session_id TEXT NOT NULL,\n    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),\n    content TEXT NOT NULL,\n    model TEXT,\n    intent TEXT,\n    created_at TEXT NOT NULL,\n    tool_calls TEXT,\n    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE\n  );\n\n  -- \u4E3A\u4F1A\u8BDD ID \u521B\u5EFA\u7D22\u5F15\n  CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id);\n\n  -- FAQ \u77E5\u8BC6\u5E93\u8868\n  CREATE TABLE IF NOT EXISTS faq_items (\n    id TEXT PRIMARY KEY,\n    category TEXT NOT NULL,\n    question TEXT NOT NULL,\n    answer TEXT NOT NULL,\n    keywords TEXT,\n    created_at TEXT NOT NULL,\n    updated_at TEXT NOT NULL\n  );\n\n  -- \u6EE1\u610F\u5EA6\u8BC4\u5206\u8868\n  CREATE TABLE IF NOT EXISTS satisfaction_ratings (\n    id TEXT PRIMARY KEY,\n    session_id TEXT NOT NULL,\n    message_id TEXT NOT NULL,\n    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),\n    comment TEXT,\n    created_at TEXT NOT NULL,\n    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE\n  );\n\n  -- \u4E3A\u8BC4\u5206\u67E5\u8BE2\u521B\u5EFA\u7D22\u5F15\n  CREATE INDEX IF NOT EXISTS idx_ratings_session_id ON satisfaction_ratings(session_id);\n  CREATE INDEX IF NOT EXISTS idx_ratings_created_at ON satisfaction_ratings(created_at);\n");
// 数据库迁移：为旧表添加新列
try {
    var sessionInfo = db.prepare("PRAGMA table_info(sessions)").all();
    if (!sessionInfo.some(function (col) { return col.name === 'intent'; })) {
        db.exec("ALTER TABLE sessions ADD COLUMN intent TEXT DEFAULT 'general'");
    }
    if (!sessionInfo.some(function (col) { return col.name === 'is_escalated'; })) {
        db.exec("ALTER TABLE sessions ADD COLUMN is_escalated INTEGER DEFAULT 0");
    }
    if (!sessionInfo.some(function (col) { return col.name === 'user_name'; })) {
        db.exec("ALTER TABLE sessions ADD COLUMN user_name TEXT");
    }
}
catch (e) {
    // 忽略
}
try {
    var msgInfo = db.prepare("PRAGMA table_info(messages)").all();
    if (!msgInfo.some(function (col) { return col.name === 'intent'; })) {
        db.exec("ALTER TABLE messages ADD COLUMN intent TEXT");
    }
}
catch (e) {
    // 忽略
}
// ============= 会话操作 =============
export function getAllSessions() {
    var stmt = db.prepare('SELECT * FROM sessions ORDER BY updated_at DESC');
    return stmt.all();
}
export function getSession(id) {
    var stmt = db.prepare('SELECT * FROM sessions WHERE id = ?');
    return stmt.get(id);
}
export function createSession(session) {
    var stmt = db.prepare("\n    INSERT INTO sessions (id, title, model, sdk_session_id, intent, is_escalated, user_name, created_at, updated_at)\n    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)\n  ");
    stmt.run(session.id, session.title, session.model, session.sdk_session_id, session.intent || 'general', session.is_escalated || 0, session.user_name, session.created_at, session.updated_at);
    return session;
}
export function updateSession(id, updates) {
    var fields = [];
    var values = [];
    if (updates.title !== undefined) {
        fields.push('title = ?');
        values.push(updates.title);
    }
    if (updates.model !== undefined) {
        fields.push('model = ?');
        values.push(updates.model);
    }
    if (updates.sdk_session_id !== undefined) {
        fields.push('sdk_session_id = ?');
        values.push(updates.sdk_session_id);
    }
    if (updates.intent !== undefined) {
        fields.push('intent = ?');
        values.push(updates.intent);
    }
    if (updates.is_escalated !== undefined) {
        fields.push('is_escalated = ?');
        values.push(updates.is_escalated);
    }
    if (updates.user_name !== undefined) {
        fields.push('user_name = ?');
        values.push(updates.user_name);
    }
    if (fields.length === 0)
        return false;
    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);
    var stmt = db.prepare("UPDATE sessions SET ".concat(fields.join(', '), " WHERE id = ?"));
    var result = stmt.run.apply(stmt, values);
    return result.changes > 0;
}
export function deleteSession(id) {
    var stmt = db.prepare('DELETE FROM sessions WHERE id = ?');
    var result = stmt.run(id);
    return result.changes > 0;
}
// ============= 消息操作 =============
export function getMessagesBySession(sessionId) {
    var stmt = db.prepare('SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC');
    return stmt.all(sessionId);
}
export function createMessage(message) {
    var stmt = db.prepare("\n    INSERT INTO messages (id, session_id, role, content, model, intent, created_at, tool_calls)\n    VALUES (?, ?, ?, ?, ?, ?, ?, ?)\n  ");
    stmt.run(message.id, message.session_id, message.role, message.content, message.model, message.intent, message.created_at, message.tool_calls);
    var updateStmt = db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?');
    updateStmt.run(new Date().toISOString(), message.session_id);
    return message;
}
export function updateMessage(id, updates) {
    var fields = [];
    var values = [];
    if (updates.content !== undefined) {
        fields.push('content = ?');
        values.push(updates.content);
    }
    if (updates.tool_calls !== undefined) {
        fields.push('tool_calls = ?');
        values.push(updates.tool_calls);
    }
    if (updates.intent !== undefined) {
        fields.push('intent = ?');
        values.push(updates.intent);
    }
    if (fields.length === 0)
        return false;
    values.push(id);
    var stmt = db.prepare("UPDATE messages SET ".concat(fields.join(', '), " WHERE id = ?"));
    var result = stmt.run.apply(stmt, values);
    return result.changes > 0;
}
export function deleteMessage(id) {
    var stmt = db.prepare('DELETE FROM messages WHERE id = ?');
    var result = stmt.run(id);
    return result.changes > 0;
}
// ============= FAQ 知识库操作 =============
export function getAllFaqs() {
    var stmt = db.prepare('SELECT * FROM faq_items ORDER BY category, created_at');
    return stmt.all();
}
export function getFaqsByCategory(category) {
    var stmt = db.prepare('SELECT * FROM faq_items WHERE category = ? ORDER BY created_at');
    return stmt.all(category);
}
export function createFaq(faq) {
    var stmt = db.prepare("\n    INSERT INTO faq_items (id, category, question, answer, keywords, created_at, updated_at)\n    VALUES (?, ?, ?, ?, ?, ?, ?)\n  ");
    stmt.run(faq.id, faq.category, faq.question, faq.answer, faq.keywords, faq.created_at, faq.updated_at);
    return faq;
}
export function deleteFaq(id) {
    var stmt = db.prepare('DELETE FROM faq_items WHERE id = ?');
    var result = stmt.run(id);
    return result.changes > 0;
}
// 获取格式化的 FAQ 文本（用于注入系统提示词）
export function getFaqText() {
    var faqs = getAllFaqs();
    if (faqs.length === 0)
        return '';
    var byCategory = {};
    faqs.forEach(function (faq) {
        if (!byCategory[faq.category])
            byCategory[faq.category] = [];
        byCategory[faq.category].push(faq);
    });
    var text = '';
    for (var _i = 0, _a = Object.entries(byCategory); _i < _a.length; _i++) {
        var _b = _a[_i], category = _b[0], items = _b[1];
        text += "\n\u3010".concat(category, "\u3011\n");
        items.forEach(function (item, i) {
            text += "".concat(i + 1, ". Q: ").concat(item.question, "\n   A: ").concat(item.answer, "\n");
        });
    }
    return text;
}
// ============= 满意度评分操作 =============
export function createRating(rating) {
    var stmt = db.prepare("\n    INSERT INTO satisfaction_ratings (id, session_id, message_id, rating, comment, created_at)\n    VALUES (?, ?, ?, ?, ?, ?)\n  ");
    stmt.run(rating.id, rating.session_id, rating.message_id, rating.rating, rating.comment, rating.created_at);
    return rating;
}
export function getRatingsBySession(sessionId) {
    var stmt = db.prepare('SELECT * FROM satisfaction_ratings WHERE session_id = ? ORDER BY created_at ASC');
    return stmt.all(sessionId);
}
export function getRatingByMessage(messageId) {
    var stmt = db.prepare('SELECT * FROM satisfaction_ratings WHERE message_id = ?');
    return stmt.get(messageId);
}
// ============= 管理后台统计 =============
export function getAdminStats() {
    var totalSessions = db.prepare('SELECT COUNT(*) as count FROM sessions').get().count;
    var totalMessages = db.prepare('SELECT COUNT(*) as count FROM messages').get().count;
    var escalatedSessions = db.prepare('SELECT COUNT(*) as count FROM sessions WHERE is_escalated = 1').get().count;
    var totalRatings = db.prepare('SELECT COUNT(*) as count FROM satisfaction_ratings').get().count;
    var avgRatingResult = db.prepare('SELECT AVG(rating) as avg FROM satisfaction_ratings').get();
    var avgRating = avgRatingResult.avg ? Math.round(avgRatingResult.avg * 100) / 100 : 0;
    // 意图分布
    var intentDist = db.prepare("\n    SELECT intent, COUNT(*) as count FROM sessions GROUP BY intent\n  ").all();
    // 评分分布
    var ratingDist = db.prepare("\n    SELECT rating, COUNT(*) as count FROM satisfaction_ratings GROUP BY rating ORDER BY rating\n  ").all();
    // 最近7天每日会话数
    var dailyStats = db.prepare("\n    SELECT DATE(created_at) as date, COUNT(*) as sessions \n    FROM sessions \n    WHERE created_at >= datetime('now', '-7 days')\n    GROUP BY DATE(created_at) \n    ORDER BY date DESC\n  ").all();
    // 最近7天每日评分
    var dailyRatings = db.prepare("\n    SELECT DATE(created_at) as date, AVG(rating) as avg_rating, COUNT(*) as count\n    FROM satisfaction_ratings \n    WHERE created_at >= datetime('now', '-7 days')\n    GROUP BY DATE(created_at) \n    ORDER BY date DESC\n  ").all();
    return {
        totalSessions: totalSessions,
        totalMessages: totalMessages,
        escalatedSessions: escalatedSessions,
        totalRatings: totalRatings,
        avgRating: avgRating,
        intentDistribution: intentDist,
        ratingDistribution: ratingDist,
        dailyStats: dailyStats,
        dailyRatings: dailyRatings,
    };
}
export function getAdminConversations(limit, offset) {
    if (limit === void 0) { limit = 50; }
    if (offset === void 0) { offset = 0; }
    var sessions = db.prepare("\n    SELECT * FROM sessions ORDER BY updated_at DESC LIMIT ? OFFSET ?\n  ").all(limit, offset);
    return sessions.map(function (session) {
        var messages = getMessagesBySession(session.id);
        var ratings = getRatingsBySession(session.id);
        var avgRating = ratings.length > 0
            ? Math.round((ratings.reduce(function (sum, r) { return sum + r.rating; }, 0) / ratings.length) * 100) / 100
            : null;
        return __assign(__assign({}, session), { messageCount: messages.length, is_escalated: Boolean(session.is_escalated), avgRating: avgRating, ratingCount: ratings.length, lastMessage: messages.length > 0 ? messages[messages.length - 1].content.slice(0, 100) : '' });
    });
}
// 批量创建消息
export function createMessages(messages) {
    var stmt = db.prepare("\n    INSERT INTO messages (id, session_id, role, content, model, intent, created_at, tool_calls)\n    VALUES (?, ?, ?, ?, ?, ?, ?, ?)\n  ");
    var insertMany = db.transaction(function (msgs) {
        for (var _i = 0, msgs_1 = msgs; _i < msgs_1.length; _i++) {
            var msg = msgs_1[_i];
            stmt.run(msg.id, msg.session_id, msg.role, msg.content, msg.model, msg.intent, msg.created_at, msg.tool_calls);
        }
    });
    insertMany(messages);
}
// 清空所有数据
export function clearAllData() {
    db.exec('DELETE FROM satisfaction_ratings');
    db.exec('DELETE FROM messages');
    db.exec('DELETE FROM faq_items');
    db.exec('DELETE FROM sessions');
}
export default db;
