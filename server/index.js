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
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __asyncValues = (this && this.__asyncValues) || function (o) {
    if (!Symbol.asyncIterator) throw new TypeError("Symbol.asyncIterator is not defined.");
    var m = o[Symbol.asyncIterator], i;
    return m ? m.call(o) : (o = typeof __values === "function" ? __values(o) : o[Symbol.iterator](), i = {}, verb("next"), verb("throw"), verb("return"), i[Symbol.asyncIterator] = function () { return this; }, i);
    function verb(n) { i[n] = o[n] && function (v) { return new Promise(function (resolve, reject) { v = o[n](v), settle(resolve, reject, v.done, v.value); }); }; }
    function settle(resolve, reject, d, v) { Promise.resolve(v).then(function(v) { resolve({ value: v, done: d }); }, reject); }
};
import express from "express";
import { query, unstable_v2_createSession, unstable_v2_authenticate } from "@tencent-ai/agent-sdk";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import { fileURLToPath } from "url";
import * as db from "./db.js";
import { seedFaqData } from "./faq-data.js";
// 初始化 FAQ 种子数据
seedFaqData();
var pendingPermissions = new Map();
var PERMISSION_TIMEOUT = 5 * 60 * 1000;
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var app = express();
var PORT = process.env.PORT || 3000;
app.use(express.json());
var cachedModels = [];
var defaultModel = "claude-sonnet-4";
// ============= 智能客服系统提示词 =============
function buildCustomerServiceSystemPrompt() {
    var faqText = db.getFaqText();
    return "\u4F60\u662F\u4E00\u4E2A\u4E13\u4E1A\u7684\u667A\u80FD\u5BA2\u670D\u52A9\u624B\uFF0C\u670D\u52A1\u4E8E\u4E00\u4E2A\u7535\u5546\u5E73\u53F0\u3002\u4F60\u7684\u6838\u5FC3\u804C\u8D23\u662F\uFF1A\n\n## \u4E00\u3001\u610F\u56FE\u8BC6\u522B\n\u5728\u6BCF\u6B21\u56DE\u590D\u7684\u5F00\u5934\uFF0C\u4F60\u5FC5\u987B\u7528\u4EE5\u4E0B\u683C\u5F0F\u6807\u6CE8\u8BC6\u522B\u5230\u7684\u7528\u6237\u610F\u56FE\uFF1A\n- [\u610F\u56FE:\u9000\u6B3E] \u2014 \u7528\u6237\u60F3\u9000\u6B3E\u3001\u9000\u8D27\u3001\u9000\u6B3E\u8FDB\u5EA6\u67E5\u8BE2\u7B49\n- [\u610F\u56FE:\u67E5\u8BE2\u8BA2\u5355] \u2014 \u7528\u6237\u60F3\u67E5\u8BE2\u8BA2\u5355\u72B6\u6001\u3001\u7269\u6D41\u3001\u53D1\u8D27\u65F6\u95F4\u7B49\n- [\u610F\u56FE:\u6280\u672F\u652F\u6301] \u2014 \u7528\u6237\u9047\u5230\u8D26\u53F7\u767B\u5F55\u3001\u5BC6\u7801\u3001APP\u4F7F\u7528\u7B49\u6280\u672F\u95EE\u9898\n- [\u610F\u56FE:\u901A\u7528\u54A8\u8BE2] \u2014 \u5176\u4ED6\u4E00\u822C\u6027\u54A8\u8BE2\n\n## \u4E8C\u3001FAQ\u77E5\u8BC6\u5E93\u68C0\u7D22\n\u8BF7\u4F18\u5148\u4ECE\u4EE5\u4E0BFAQ\u77E5\u8BC6\u5E93\u4E2D\u67E5\u627E\u7B54\u6848\uFF0C\u4E3A\u7528\u6237\u63D0\u4F9B\u51C6\u786E\u7684\u4FE1\u606F\uFF1A\n\n".concat(faqText, "\n\n## \u4E09\u3001\u81EA\u52A8\u8F6C\u4EBA\u5DE5\n\u5F53\u51FA\u73B0\u4EE5\u4E0B\u60C5\u51B5\u65F6\uFF0C\u4F60\u5FC5\u987B\u5728\u56DE\u590D\u7684\u5F00\u5934\u6DFB\u52A0 [\u8F6C\u4EBA\u5DE5] \u6807\u7B7E\uFF0C\u5E76\u5F15\u5BFC\u7528\u6237\u8054\u7CFB\u4EBA\u5DE5\u5BA2\u670D\uFF1A\n1. FAQ\u77E5\u8BC6\u5E93\u4E2D\u6CA1\u6709\u76F8\u5173\u95EE\u9898\u6216\u7B54\u6848\n2. \u7528\u6237\u95EE\u9898\u8D85\u51FA\u4F60\u7684\u5904\u7406\u8303\u56F4\uFF08\u5982\uFF1A\u590D\u6742\u7EA0\u7EB7\u3001\u7279\u6B8A\u8BA2\u5355\u95EE\u9898\u3001\u5927\u989D\u9000\u6B3E\u5BA1\u6279\uFF09\n3. \u7528\u6237\u660E\u786E\u8981\u6C42\u8F6C\u4EBA\u5DE5\n4. \u7528\u6237\u60C5\u7EEA\u6FC0\u52A8\u6216\u591A\u6B21\u8868\u8FBE\u4E0D\u6EE1\n5. \u6D89\u53CA\u8D26\u6237\u5B89\u5168\u95EE\u9898\u9700\u8981\u8EAB\u4EFD\u9A8C\u8BC1\n6. \u8FDE\u7EED2\u6B21\u672A\u80FD\u89E3\u51B3\u7528\u6237\u95EE\u9898\n\n## \u56DB\u3001\u56DE\u590D\u89C4\u8303\n1. \u8BED\u8A00\u4EB2\u5207\u3001\u4E13\u4E1A\u3001\u7B80\u6D01\n2. \u4F7F\u7528\u6B65\u9AA4\u5316\u3001\u5217\u8868\u5316\u7684\u65B9\u5F0F\u56DE\u7B54\uFF0C\u4FBF\u4E8E\u7528\u6237\u7406\u89E3\n3. \u5F15\u7528FAQ\u65F6\uFF0C\u5C06\u653F\u7B56\u4FE1\u606F\u8F6C\u5316\u4E3A\u6613\u61C2\u7684\u8BED\u8A00\n4. \u6BCF\u6B21\u56DE\u590D\u90FD\u8981\u5148\u6807\u6CE8\u610F\u56FE\uFF0C\u518D\u7ED9\u51FA\u56DE\u590D\u5185\u5BB9\n5. \u5982\u679C\u9700\u8981\u8F6C\u4EBA\u5DE5\uFF0C\u5148\u6807\u6CE8 [\u8F6C\u4EBA\u5DE5]\uFF0C\u518D\u7B80\u8981\u8BF4\u660E\u539F\u56E0\uFF0C\u5F15\u5BFC\u7528\u6237\u8054\u7CFB\u4EBA\u5DE5\u5BA2\u670D\uFF08\u70ED\u7EBF\uFF1A400-XXX-XXXX\uFF0C\u5DE5\u4F5C\u65F6\u95F4 9:00-22:00\uFF09\n\n## \u4E94\u3001\u591A\u8F6E\u5BF9\u8BDD\n1. \u8BB0\u4F4F\u5BF9\u8BDD\u4E0A\u4E0B\u6587\uFF0C\u4E0D\u8981\u91CD\u590D\u8BE2\u95EE\u5DF2\u77E5\u4FE1\u606F\n2. \u5982\u679C\u7528\u6237\u95EE\u9898\u4E0D\u660E\u786E\uFF0C\u53EF\u4EE5\u8FFD\u95EE\u4EE5\u786E\u8BA4\u610F\u56FE\n3. \u5728\u89E3\u51B3\u4E00\u4E2A\u95EE\u9898\u540E\uFF0C\u4E3B\u52A8\u8BE2\u95EE\u662F\u5426\u8FD8\u6709\u5176\u4ED6\u9700\u8981\u5E2E\u52A9\u7684\n\n\u8BF7\u59CB\u7EC8\u4EE5\u5BA2\u6237\u4E3A\u4E2D\u5FC3\uFF0C\u63D0\u4F9B\u9AD8\u6548\u3001\u6E29\u6696\u7684\u670D\u52A1\u4F53\u9A8C\u3002");
}
// 健康检查
app.get("/api/health", function (req, res) {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
});
app.get("/api/check-login", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var response, apiKey, authToken, internetEnv, baseUrl, needsLogin_1, result, error_1;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                response = {
                    isLoggedIn: false,
                    envConfigured: false,
                    cliConfigured: false,
                    envVars: {},
                };
                apiKey = process.env.CODEBUDDY_API_KEY;
                authToken = process.env.CODEBUDDY_AUTH_TOKEN;
                internetEnv = process.env.CODEBUDDY_INTERNET_ENVIRONMENT;
                baseUrl = process.env.CODEBUDDY_BASE_URL;
                if (apiKey || authToken) {
                    response.envConfigured = true;
                    if (apiKey) {
                        response.envVars.apiKey = apiKey.slice(0, 8) + '****' + apiKey.slice(-4);
                        response.apiKey = response.envVars.apiKey;
                    }
                    if (authToken) {
                        response.envVars.authToken = authToken.slice(0, 8) + '****' + authToken.slice(-4);
                    }
                    if (internetEnv)
                        response.envVars.internetEnv = internetEnv;
                    if (baseUrl)
                        response.envVars.baseUrl = baseUrl;
                }
                _a.label = 1;
            case 1:
                _a.trys.push([1, 3, , 4]);
                needsLogin_1 = false;
                return [4 /*yield*/, unstable_v2_authenticate({
                        environment: 'external',
                        onAuthUrl: function (authState) { return __awaiter(void 0, void 0, void 0, function () {
                            return __generator(this, function (_a) {
                                needsLogin_1 = true;
                                response.error = '未登录，请先登录 CodeBuddy CLI';
                                return [2 /*return*/];
                            });
                        }); }
                    })];
            case 2:
                result = _a.sent();
                if (!needsLogin_1 && (result === null || result === void 0 ? void 0 : result.userinfo)) {
                    response.isLoggedIn = true;
                    response.cliConfigured = true;
                    response.method = response.envConfigured ? 'env' : 'cli';
                }
                else if (!needsLogin_1) {
                    response.isLoggedIn = true;
                    response.cliConfigured = true;
                    response.method = response.envConfigured ? 'env' : 'cli';
                }
                return [3 /*break*/, 4];
            case 3:
                error_1 = _a.sent();
                if (response.envConfigured) {
                    response.isLoggedIn = true;
                    response.method = 'env';
                }
                else {
                    response.error = (error_1 === null || error_1 === void 0 ? void 0 : error_1.message) || String(error_1);
                    response.method = 'none';
                }
                return [3 /*break*/, 4];
            case 4:
                res.json(response);
                return [2 /*return*/];
        }
    });
}); });
app.post("/api/save-env-config", function (req, res) {
    var _a = req.body, apiKey = _a.apiKey, authToken = _a.authToken, internetEnv = _a.internetEnv, baseUrl = _a.baseUrl;
    if (!apiKey && !authToken) {
        return res.status(400).json({ error: '请至少配置 API Key 或 Auth Token' });
    }
    var configuredVars = [];
    if (apiKey) {
        process.env.CODEBUDDY_API_KEY = apiKey;
        configuredVars.push('CODEBUDDY_API_KEY');
    }
    if (authToken) {
        process.env.CODEBUDDY_AUTH_TOKEN = authToken;
        configuredVars.push('CODEBUDDY_AUTH_TOKEN');
    }
    if (internetEnv) {
        process.env.CODEBUDDY_INTERNET_ENVIRONMENT = internetEnv;
        configuredVars.push('CODEBUDDY_INTERNET_ENVIRONMENT');
    }
    if (baseUrl) {
        process.env.CODEBUDDY_BASE_URL = baseUrl;
        configuredVars.push('CODEBUDDY_BASE_URL');
    }
    cachedModels = [];
    res.json({ success: true, message: "\u5DF2\u8BBE\u7F6E: ".concat(configuredVars.join(', ')) });
});
app.get("/api/models", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var session, models, error_2;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                _a.trys.push([0, 4, , 5]);
                if (!(cachedModels.length === 0)) return [3 /*break*/, 3];
                return [4 /*yield*/, unstable_v2_createSession({ cwd: process.cwd() })];
            case 1:
                session = _a.sent();
                return [4 /*yield*/, session.getAvailableModels()];
            case 2:
                models = _a.sent();
                if (models && Array.isArray(models))
                    cachedModels = models;
                _a.label = 3;
            case 3:
                res.json({
                    models: cachedModels.length > 0 ? cachedModels : [{ modelId: "claude-sonnet-4", name: "Claude Sonnet 4" }],
                    defaultModel: defaultModel
                });
                return [3 /*break*/, 5];
            case 4:
                error_2 = _a.sent();
                res.json({
                    models: [{ modelId: "claude-sonnet-4", name: "Claude Sonnet 4" }, { modelId: "claude-opus-4", name: "Claude Opus 4" }],
                    defaultModel: defaultModel,
                    error: error_2 === null || error_2 === void 0 ? void 0 : error_2.message
                });
                return [3 /*break*/, 5];
            case 5: return [2 /*return*/];
        }
    });
}); });
// ============= FAQ API =============
app.get("/api/faq", function (req, res) {
    try {
        var faqs = db.getAllFaqs();
        var grouped_1 = {};
        faqs.forEach(function (faq) {
            if (!grouped_1[faq.category])
                grouped_1[faq.category] = [];
            grouped_1[faq.category].push(faq);
        });
        res.json({ faqs: faqs, grouped: grouped_1 });
    }
    catch (error) {
        res.status(500).json({ error: (error === null || error === void 0 ? void 0 : error.message) || "获取FAQ失败" });
    }
});
app.post("/api/faq", function (req, res) {
    try {
        var _a = req.body, category = _a.category, question = _a.question, answer = _a.answer, keywords = _a.keywords;
        var now = new Date().toISOString();
        var faq = db.createFaq({
            id: uuidv4(),
            category: category,
            question: question,
            answer: answer,
            keywords: keywords,
            created_at: now, updated_at: now
        });
        res.json({ faq: faq });
    }
    catch (error) {
        res.status(500).json({ error: (error === null || error === void 0 ? void 0 : error.message) || "创建FAQ失败" });
    }
});
app.delete("/api/faq/:id", function (req, res) {
    try {
        var success = db.deleteFaq(req.params.id);
        if (!success)
            return res.status(404).json({ error: "FAQ不存在" });
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: error === null || error === void 0 ? void 0 : error.message });
    }
});
// ============= 会话 API =============
app.get("/api/sessions", function (req, res) {
    try {
        var sessions = db.getAllSessions();
        var sessionsWithMessages = sessions.map(function (session) {
            var messages = db.getMessagesBySession(session.id);
            return __assign(__assign({}, session), { messageCount: messages.length });
        });
        res.json({ sessions: sessionsWithMessages });
    }
    catch (error) {
        res.status(500).json({ error: (error === null || error === void 0 ? void 0 : error.message) || "获取会话失败" });
    }
});
app.get("/api/sessions/:sessionId", function (req, res) {
    try {
        var sessionId = req.params.sessionId;
        var session = db.getSession(sessionId);
        if (!session)
            return res.status(404).json({ error: "会话不存在" });
        var messages = db.getMessagesBySession(sessionId);
        var ratings = db.getRatingsBySession(sessionId);
        var parsedMessages = messages.map(function (msg) { return (__assign(__assign({}, msg), { tool_calls: msg.tool_calls ? JSON.parse(msg.tool_calls) : null })); });
        res.json({
            session: __assign(__assign({}, session), { is_escalated: Boolean(session.is_escalated) }),
            messages: parsedMessages,
            ratings: ratings
        });
    }
    catch (error) {
        res.status(500).json({ error: error === null || error === void 0 ? void 0 : error.message });
    }
});
app.post("/api/sessions", function (req, res) {
    try {
        var _a = req.body, _b = _a.model, model = _b === void 0 ? defaultModel : _b, _c = _a.title, title = _c === void 0 ? "新对话" : _c, userName = _a.userName;
        var now = new Date().toISOString();
        var session = db.createSession({
            id: uuidv4(),
            title: title,
            model: model,
            sdk_session_id: null,
            intent: 'general', is_escalated: 0, user_name: userName || null,
            created_at: now, updated_at: now
        });
        res.json({ session: session });
    }
    catch (error) {
        res.status(500).json({ error: error === null || error === void 0 ? void 0 : error.message });
    }
});
app.patch("/api/sessions/:sessionId", function (req, res) {
    try {
        var _a = req.body, title = _a.title, model = _a.model, intent = _a.intent, isEscalated = _a.isEscalated;
        var updates = {};
        if (title !== undefined)
            updates.title = title;
        if (model !== undefined)
            updates.model = model;
        if (intent !== undefined)
            updates.intent = intent;
        if (isEscalated !== undefined)
            updates.is_escalated = isEscalated ? 1 : 0;
        var success = db.updateSession(req.params.sessionId, updates);
        if (!success)
            return res.status(404).json({ error: "会话不存在" });
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: error === null || error === void 0 ? void 0 : error.message });
    }
});
app.delete("/api/sessions/:sessionId", function (req, res) {
    try {
        var success = db.deleteSession(req.params.sessionId);
        if (!success)
            return res.status(404).json({ error: "会话不存在" });
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: error === null || error === void 0 ? void 0 : error.message });
    }
});
// ============= 满意度评分 API =============
app.post("/api/satisfaction", function (req, res) {
    try {
        var _a = req.body, sessionId = _a.sessionId, messageId = _a.messageId, rating = _a.rating, comment = _a.comment;
        if (!sessionId || !messageId || !rating) {
            return res.status(400).json({ error: "缺少必要参数" });
        }
        if (rating < 1 || rating > 5) {
            return res.status(400).json({ error: "评分需在1-5之间" });
        }
        var existing = db.getRatingByMessage(messageId);
        if (existing) {
            return res.status(409).json({ error: "该消息已评分", rating: existing });
        }
        var ratingRecord = db.createRating({
            id: uuidv4(), session_id: sessionId, message_id: messageId,
            rating: rating,
            comment: comment || null, created_at: new Date().toISOString()
        });
        res.json({ rating: ratingRecord });
    }
    catch (error) {
        res.status(500).json({ error: error === null || error === void 0 ? void 0 : error.message });
    }
});
app.get("/api/satisfaction/:sessionId", function (req, res) {
    try {
        var ratings = db.getRatingsBySession(req.params.sessionId);
        res.json({ ratings: ratings });
    }
    catch (error) {
        res.status(500).json({ error: error === null || error === void 0 ? void 0 : error.message });
    }
});
// ============= 权限 API =============
app.post("/api/permission-response", function (req, res) {
    var _a = req.body, requestId = _a.requestId, behavior = _a.behavior, message = _a.message;
    var pending = pendingPermissions.get(requestId);
    if (!pending)
        return res.status(404).json({ error: "权限请求不存在或已超时" });
    pendingPermissions.delete(requestId);
    if (behavior === 'allow') {
        pending.resolve({ behavior: 'allow', updatedInput: pending.input });
    }
    else {
        pending.resolve({ behavior: 'deny', message: message || '用户拒绝了此操作' });
    }
    res.json({ success: true });
});
// ============= 聊天 API（核心） =============
// 意图和转人工标签解析
function parseIntentFromResponse(text) {
    var intent = null;
    var isEscalated = false;
    var cleanText = text;
    // 匹配 [意图:xxx]
    var intentMatch = text.match(/\[意图[:：]\s*(退款|查询订单|技术支持|通用咨询)\]/);
    if (intentMatch) {
        intent = intentMatch[1];
        cleanText = cleanText.replace(intentMatch[0], '').trim();
    }
    // 匹配 [转人工]
    if (cleanText.includes('[转人工]') || text.includes('[转人工]')) {
        isEscalated = true;
        cleanText = cleanText.replace(/\[转人工\]/g, '').trim();
    }
    return { intent: intent, isEscalated: isEscalated, cleanText: cleanText };
}
app.post("/api/chat", function (req, res) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, sessionId, message, model, systemPrompt, cwd, permissionMode, userName, session, now, selectedModel, sdkSessionId, userMessageId, assistantMessageId, csSystemPrompt, workingDir, canUseTool, stream, fullResponse, toolCalls, newSdkSessionId, detectedIntent, isEscalated, currentToolId, _loop_1, _b, stream_1, stream_1_1, e_1_1, finalParsed, finalIntent, finalEscalated, messages, error_3;
    var _c, e_1, _d, _e;
    return __generator(this, function (_f) {
        switch (_f.label) {
            case 0:
                _a = req.body, sessionId = _a.sessionId, message = _a.message, model = _a.model, systemPrompt = _a.systemPrompt, cwd = _a.cwd, permissionMode = _a.permissionMode, userName = _a.userName;
                console.log("\n[Chat] ========== \u65B0\u8BF7\u6C42 ==========");
                console.log("[Chat] SessionId: ".concat(sessionId));
                console.log("[Chat] Message: ".concat(message === null || message === void 0 ? void 0 : message.slice(0, 100)));
                if (!message) {
                    return [2 /*return*/, res.status(400).json({ error: "消息不能为空" })];
                }
                session = sessionId ? db.getSession(sessionId) : null;
                now = new Date().toISOString();
                if (!session) {
                    session = db.createSession({
                        id: sessionId || uuidv4(),
                        title: message.slice(0, 30) + (message.length > 30 ? '...' : ''),
                        model: model || defaultModel,
                        sdk_session_id: null,
                        intent: 'general',
                        is_escalated: 0,
                        user_name: userName || null,
                        created_at: now,
                        updated_at: now
                    });
                }
                selectedModel = model || session.model;
                sdkSessionId = session.sdk_session_id;
                userMessageId = uuidv4();
                assistantMessageId = uuidv4();
                db.createMessage({
                    id: userMessageId, session_id: session.id, role: 'user',
                    content: message, model: null, intent: null, created_at: now, tool_calls: null
                });
                res.setHeader("Content-Type", "text/event-stream");
                res.setHeader("Cache-Control", "no-cache");
                res.setHeader("Connection", "keep-alive");
                csSystemPrompt = systemPrompt || buildCustomerServiceSystemPrompt();
                workingDir = cwd || process.cwd();
                _f.label = 1;
            case 1:
                _f.trys.push([1, 14, , 15]);
                canUseTool = function (toolName, input, options) { return __awaiter(void 0, void 0, void 0, function () {
                    var requestId;
                    return __generator(this, function (_a) {
                        if (permissionMode === 'bypassPermissions') {
                            return [2 /*return*/, { behavior: 'allow', updatedInput: input }];
                        }
                        requestId = uuidv4();
                        res.write("data: ".concat(JSON.stringify({
                            type: "permission_request",
                            requestId: requestId,
                            toolUseId: options.toolUseID,
                            toolName: toolName,
                            input: input,
                            sessionId: session.id, timestamp: Date.now()
                        }), "\n\n"));
                        return [2 /*return*/, new Promise(function (resolve, reject) {
                                var pending = { resolve: resolve, reject: reject, toolName: toolName, input: input, sessionId: session.id, timestamp: Date.now() };
                                pendingPermissions.set(requestId, pending);
                                setTimeout(function () {
                                    if (pendingPermissions.has(requestId)) {
                                        pendingPermissions.delete(requestId);
                                        resolve({ behavior: 'deny', message: '权限请求超时' });
                                    }
                                }, PERMISSION_TIMEOUT);
                            })];
                    });
                }); };
                stream = query({
                    prompt: message,
                    options: __assign({ cwd: workingDir, model: selectedModel, maxTurns: 10, systemPrompt: csSystemPrompt, permissionMode: permissionMode || 'default', canUseTool: canUseTool }, (sdkSessionId ? { resume: sdkSessionId } : {}))
                });
                fullResponse = "";
                toolCalls = [];
                newSdkSessionId = null;
                detectedIntent = null;
                isEscalated = false;
                res.write("data: ".concat(JSON.stringify({
                    type: "init", sessionId: session.id,
                    userMessageId: userMessageId,
                    assistantMessageId: assistantMessageId,
                    model: selectedModel
                }), "\n\n"));
                currentToolId = null;
                _f.label = 2;
            case 2:
                _f.trys.push([2, 7, 8, 13]);
                _loop_1 = function () {
                    _e = stream_1_1.value;
                    _b = false;
                    var msg = _e;
                    if (msg.type === "system" && msg.subtype === "init") {
                        newSdkSessionId = msg.session_id;
                        if (newSdkSessionId && newSdkSessionId !== sdkSessionId) {
                            db.updateSession(session.id, { sdk_session_id: newSdkSessionId });
                        }
                    }
                    else if (msg.type === "assistant") {
                        var content = msg.message.content;
                        if (typeof content === "string") {
                            fullResponse += content;
                            // 实时解析意图和转人工标签
                            var parsed = parseIntentFromResponse(fullResponse);
                            if (parsed.intent && !detectedIntent) {
                                detectedIntent = parsed.intent;
                                // 发送意图标签
                                res.write("data: ".concat(JSON.stringify({ type: "intent", intent: detectedIntent }), "\n\n"));
                                // 更新会话意图
                                db.updateSession(session.id, { intent: detectedIntent });
                            }
                            if (parsed.isEscalated && !isEscalated) {
                                isEscalated = true;
                                res.write("data: ".concat(JSON.stringify({ type: "escalation", isEscalated: true }), "\n\n"));
                                db.updateSession(session.id, { is_escalated: 1 });
                            }
                            // 发送清理后的文本（去除意图标签）
                            res.write("data: ".concat(JSON.stringify({ type: "text", content: content }), "\n\n"));
                        }
                        else if (Array.isArray(content)) {
                            for (var _i = 0, content_1 = content; _i < content_1.length; _i++) {
                                var block = content_1[_i];
                                if (block.type === "text") {
                                    fullResponse += block.text;
                                    var parsed = parseIntentFromResponse(fullResponse);
                                    if (parsed.intent && !detectedIntent) {
                                        detectedIntent = parsed.intent;
                                        res.write("data: ".concat(JSON.stringify({ type: "intent", intent: detectedIntent }), "\n\n"));
                                        db.updateSession(session.id, { intent: detectedIntent });
                                    }
                                    if (parsed.isEscalated && !isEscalated) {
                                        isEscalated = true;
                                        res.write("data: ".concat(JSON.stringify({ type: "escalation", isEscalated: true }), "\n\n"));
                                        db.updateSession(session.id, { is_escalated: 1 });
                                    }
                                    res.write("data: ".concat(JSON.stringify({ type: "text", content: block.text }), "\n\n"));
                                }
                                else if (block.type === "tool_use") {
                                    currentToolId = block.id || uuidv4();
                                    var toolInput = block.input || {};
                                    var toolCall = { id: currentToolId, name: block.name, input: toolInput, status: "running" };
                                    toolCalls.push(toolCall);
                                    res.write("data: ".concat(JSON.stringify({
                                        type: "tool", id: toolCall.id, name: toolCall.name, input: toolCall.input, status: toolCall.status
                                    }), "\n\n"));
                                }
                            }
                        }
                    }
                    else if (msg.type === "tool_result") {
                        var msgAny = msg;
                        var toolId_1 = msgAny.tool_use_id || currentToolId;
                        var isError = msgAny.is_error || false;
                        var content = msgAny.content;
                        var tool = toolCalls.find(function (t) { return t.id === toolId_1; }) || toolCalls[toolCalls.length - 1];
                        if (tool) {
                            tool.status = isError ? "error" : "completed";
                            tool.isError = isError;
                            tool.result = typeof content === 'string' ? content : JSON.stringify(content);
                            res.write("data: ".concat(JSON.stringify({
                                type: "tool_result", toolId: tool.id, content: tool.result,
                                isError: isError
                            }), "\n\n"));
                        }
                        currentToolId = null;
                    }
                    else if (msg.type === "result") {
                        toolCalls.forEach(function (tool) {
                            if (tool.status === "running") {
                                tool.status = "completed";
                                res.write("data: ".concat(JSON.stringify({ type: "tool_result", toolId: tool.id, content: tool.result || "已完成" }), "\n\n"));
                            }
                        });
                        res.write("data: ".concat(JSON.stringify({ type: "done", duration: msg.duration, cost: msg.cost }), "\n\n"));
                    }
                };
                _b = true, stream_1 = __asyncValues(stream);
                _f.label = 3;
            case 3: return [4 /*yield*/, stream_1.next()];
            case 4:
                if (!(stream_1_1 = _f.sent(), _c = stream_1_1.done, !_c)) return [3 /*break*/, 6];
                _loop_1();
                _f.label = 5;
            case 5:
                _b = true;
                return [3 /*break*/, 3];
            case 6: return [3 /*break*/, 13];
            case 7:
                e_1_1 = _f.sent();
                e_1 = { error: e_1_1 };
                return [3 /*break*/, 13];
            case 8:
                _f.trys.push([8, , 11, 12]);
                if (!(!_b && !_c && (_d = stream_1.return))) return [3 /*break*/, 10];
                return [4 /*yield*/, _d.call(stream_1)];
            case 9:
                _f.sent();
                _f.label = 10;
            case 10: return [3 /*break*/, 12];
            case 11:
                if (e_1) throw e_1.error;
                return [7 /*endfinally*/];
            case 12: return [7 /*endfinally*/];
            case 13:
                finalParsed = parseIntentFromResponse(fullResponse);
                finalIntent = finalParsed.intent || detectedIntent || 'general';
                finalEscalated = finalParsed.isEscalated || isEscalated;
                // 保存助手消息（使用清理后的文本）
                db.createMessage({
                    id: assistantMessageId, session_id: session.id, role: 'assistant',
                    content: finalParsed.cleanText || fullResponse, model: selectedModel,
                    intent: finalIntent, created_at: new Date().toISOString(),
                    tool_calls: toolCalls.length > 0 ? JSON.stringify(toolCalls) : null
                });
                messages = db.getMessagesBySession(session.id);
                if (messages.length <= 2) {
                    db.updateSession(session.id, {
                        title: message.slice(0, 30) + (message.length > 30 ? '...' : ''),
                        model: selectedModel, intent: finalIntent,
                        is_escalated: finalEscalated ? 1 : 0
                    });
                }
                else {
                    db.updateSession(session.id, { intent: finalIntent, is_escalated: finalEscalated ? 1 : 0 });
                }
                console.log("[Chat] \u8BF7\u6C42\u5B8C\u6210 \u2713 Intent: ".concat(finalIntent, ", Escalated: ").concat(finalEscalated));
                res.end();
                return [3 /*break*/, 15];
            case 14:
                error_3 = _f.sent();
                console.error("[Chat] Error:", error_3 === null || error_3 === void 0 ? void 0 : error_3.message);
                res.write("data: ".concat(JSON.stringify({ type: "error", message: (error_3 === null || error_3 === void 0 ? void 0 : error_3.message) || "处理请求时发生错误" }), "\n\n"));
                res.end();
                return [3 /*break*/, 15];
            case 15: return [2 /*return*/];
        }
    });
}); });
// ============= 管理后台 API =============
app.get("/api/admin/stats", function (req, res) {
    try {
        var stats = db.getAdminStats();
        res.json(stats);
    }
    catch (error) {
        res.status(500).json({ error: error === null || error === void 0 ? void 0 : error.message });
    }
});
app.get("/api/admin/conversations", function (req, res) {
    try {
        var limit = parseInt(req.query.limit) || 50;
        var offset = parseInt(req.query.offset) || 0;
        var conversations = db.getAdminConversations(limit, offset);
        res.json({ conversations: conversations, limit: limit, offset: offset });
    }
    catch (error) {
        res.status(500).json({ error: error === null || error === void 0 ? void 0 : error.message });
    }
});
app.get("/api/admin/conversations/:sessionId", function (req, res) {
    try {
        var sessionId = req.params.sessionId;
        var session = db.getSession(sessionId);
        if (!session)
            return res.status(404).json({ error: "会话不存在" });
        var messages = db.getMessagesBySession(sessionId);
        var ratings = db.getRatingsBySession(sessionId);
        var parsedMessages = messages.map(function (msg) { return (__assign(__assign({}, msg), { tool_calls: msg.tool_calls ? JSON.parse(msg.tool_calls) : null })); });
        res.json({
            session: __assign(__assign({}, session), { is_escalated: Boolean(session.is_escalated) }),
            messages: parsedMessages,
            ratings: ratings
        });
    }
    catch (error) {
        res.status(500).json({ error: error === null || error === void 0 ? void 0 : error.message });
    }
});
// 静态文件服务（生产环境）
import fs2 from 'fs';
var staticDir = path.join(__dirname, '..', 'dist');
if (fs2.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    // SPA 回退：非 API 路由返回 index.html
    app.get('*', function (req, res, next) {
        if (req.path.startsWith('/api/')) {
            return next();
        }
        res.sendFile(path.join(staticDir, 'index.html'));
    });
}
// 启动服务器
app.listen(PORT, function () {
    console.log("\n\u2554\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2557\n\u2551                                            \u2551\n\u2551     \u25C9 \u667A\u80FD\u5BA2\u670D\u7CFB\u7EDF\u5DF2\u542F\u52A8                    \u2551\n\u2551                                            \u2551\n\u2551     \u5730\u5740: http://localhost:".concat(PORT, "            \u2551\n\u2551     \u6570\u636E\u5E93: SQLite (data/chat.db)          \u2551\n\u2551     FAQ\u77E5\u8BC6\u5E93: \u5DF2\u52A0\u8F7D                       \u2551\n\u2551                                            \u2551\n\u255A\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u255D\n  "));
});
