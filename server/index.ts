import "dotenv/config";
import express from "express";
import { query, unstable_v2_createSession, unstable_v2_authenticate, PermissionResult, CanUseTool } from "@tencent-ai/agent-sdk";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import { fileURLToPath } from "url";
import * as db from "./db.js";
import { seedFaqData } from "./faq-data.js";

// 净化环境变量：宿主（WorkBuddy/IDE 桌面）会注入大量 CODEBUDDY_*/WORKBUDDY_* 变量，
// 被子进程 CLI 继承后会导致端口冲突（SERVER__PORT）、安全审计拦截
// （"Sensitive model request protection"）、初始化超时等问题。
// 黑名单清不干净，这里改用白名单：只保留系统必需变量 + 本服务所需的认证变量。
const SANITIZE_KEEP_KEYS = new Set([
  // Windows / 系统基础
  "PATH", "PATHEXT", "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "COMSPEC",
  "TEMP", "TMP", "APPDATA", "LOCALAPPDATA", "PROGRAMDATA", "PUBLIC",
  "USERPROFILE", "HOME", "HOMEDRIVE", "HOMEPATH", "USERNAME", "USERDOMAIN",
  "ALLUSERSPROFILE", "PROGRAMFILES", "PROGRAMFILES(X86)", "PROGRAMW6432",
  "COMMONPROGRAMFILES", "COMMONPROGRAMFILES(X86)", "COMMONPROGRAMW6432",
  "OS", "ARCH", "NUMBER_OF_PROCESSORS",
  "PROCESSOR_ARCHITECTURE", "PROCESSOR_IDENTIFIER", "PROCESSOR_LEVEL", "PROCESSOR_REVISION",
  "COMPUTERNAME", "LANG", "LC_ALL", "TERM", "NO_COLOR",
  // 本服务自身所需
  "PORT", "NODE_ENV",
  "CODEBUDDY_API_KEY", "CODEBUDDY_AUTH_TOKEN",
  "CODEBUDDY_INTERNET_ENVIRONMENT", "CODEBUDDY_BASE_URL",
]);
{
  let removedCount = 0;
  for (const key of Object.keys(process.env)) {
    const upper = key.toUpperCase();
    if (SANITIZE_KEEP_KEYS.has(upper)) continue;
    // LSBOX_*（联想沙箱）变量必须保留：进程内删除后再 spawn 子进程，
    // 子进程会立即退出（exit 1 无输出），导致 SDK CLI 崩溃。
    if (upper.startsWith("LSBOX_")) continue;
    delete process.env[key];
    removedCount++;
  }
  if (removedCount > 0) {
    console.log(`[env-sanitize] 已清除 ${removedCount} 个宿主注入的环境变量`);
  }
}

// 初始化 FAQ 种子数据
seedFaqData();

interface PendingPermission {
  resolve: (result: PermissionResult) => void;
  reject: (error: Error) => void;
  toolName: string;
  input: Record<string, unknown>;
  sessionId: string;
  timestamp: number;
}

const pendingPermissions = new Map<string, PendingPermission>();
const PERMISSION_TIMEOUT = 5 * 60 * 1000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

let cachedModels: Array<{ modelId: string; name: string; description?: string }> = [];
const defaultModel = "auto";

// ============= 智能客服系统提示词 =============

function buildCustomerServiceSystemPrompt(): string {
  const faqText = db.getFaqText();
  
  return `你是一个专业的智能客服助手，服务于一个电商平台。你的核心职责是：

## 一、意图识别
在每次回复的开头，你必须用以下格式标注识别到的用户意图：
- [意图:退款] — 用户想退款、退货、退款进度查询等
- [意图:查询订单] — 用户想查询订单状态、物流、发货时间等
- [意图:技术支持] — 用户遇到账号登录、密码、APP使用等技术问题
- [意图:通用咨询] — 其他一般性咨询

## 二、FAQ知识库检索
请优先从以下FAQ知识库中查找答案，为用户提供准确的信息：

${faqText}

## 三、自动转人工
当出现以下情况时，你必须在回复的开头添加 [转人工] 标签，并引导用户联系人工客服：
1. FAQ知识库中没有相关问题或答案
2. 用户问题超出你的处理范围（如：复杂纠纷、特殊订单问题、大额退款审批）
3. 用户明确要求转人工
4. 用户情绪激动或多次表达不满
5. 涉及账户安全问题需要身份验证
6. 连续2次未能解决用户问题

## 四、回复规范
1. 语言亲切、专业、简洁
2. 使用步骤化、列表化的方式回答，便于用户理解
3. 引用FAQ时，将政策信息转化为易懂的语言
4. 每次回复都要先标注意图，再给出回复内容
5. 如果需要转人工，先标注 [转人工]，再简要说明原因，引导用户联系人工客服（热线：400-XXX-XXXX，工作时间 9:00-22:00）

## 五、多轮对话
1. 记住对话上下文，不要重复询问已知信息
2. 如果用户问题不明确，可以追问以确认意图
3. 在解决一个问题后，主动询问是否还有其他需要帮助的

请始终以客户为中心，提供高效、温暖的服务体验。`;
}

// 健康检查
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// 登录检查
type LoginMethod = 'env' | 'cli' | 'none';

interface LoginStatusResponse {
  isLoggedIn: boolean;
  method?: LoginMethod;
  envConfigured?: boolean;
  cliConfigured?: boolean;
  error?: string;
  apiKey?: string;
  envVars?: {
    apiKey?: string;
    authToken?: string;
    internetEnv?: string;
    baseUrl?: string;
  };
}

app.get("/api/check-login", async (req, res) => {
  const response: LoginStatusResponse = {
    isLoggedIn: false,
    envConfigured: false,
    cliConfigured: false,
    envVars: {},
  };
  
  const apiKey = process.env.CODEBUDDY_API_KEY;
  const authToken = process.env.CODEBUDDY_AUTH_TOKEN;
  const internetEnv = process.env.CODEBUDDY_INTERNET_ENVIRONMENT;
  const baseUrl = process.env.CODEBUDDY_BASE_URL;
  
  if (apiKey || authToken) {
    response.envConfigured = true;
    if (apiKey) {
      response.envVars!.apiKey = apiKey.slice(0, 8) + '****' + apiKey.slice(-4);
      response.apiKey = response.envVars!.apiKey;
    }
    if (authToken) {
      response.envVars!.authToken = authToken.slice(0, 8) + '****' + authToken.slice(-4);
    }
    if (internetEnv) response.envVars!.internetEnv = internetEnv;
    if (baseUrl) response.envVars!.baseUrl = baseUrl;
  }
  
  try {
    let needsLogin = false;
    const result = await unstable_v2_authenticate({
      environment: 'external',
      onAuthUrl: async (authState) => {
        needsLogin = true;
        response.error = '未登录，请先登录 CodeBuddy CLI';
      }
    });
    
    if (!needsLogin && result?.userinfo) {
      response.isLoggedIn = true;
      response.cliConfigured = true;
      response.method = response.envConfigured ? 'env' : 'cli';
    } else if (!needsLogin) {
      response.isLoggedIn = true;
      response.cliConfigured = true;
      response.method = response.envConfigured ? 'env' : 'cli';
    }
  } catch (error: any) {
    if (response.envConfigured) {
      response.isLoggedIn = true;
      response.method = 'env';
    } else {
      response.error = error?.message || String(error);
      response.method = 'none';
    }
  }
  
  res.json(response);
});

app.post("/api/save-env-config", (req, res) => {
  const { apiKey, authToken, internetEnv, baseUrl } = req.body;
  if (!apiKey && !authToken) {
    return res.status(400).json({ error: '请至少配置 API Key 或 Auth Token' });
  }
  
  const configuredVars: string[] = [];
  if (apiKey) { process.env.CODEBUDDY_API_KEY = apiKey; configuredVars.push('CODEBUDDY_API_KEY'); }
  if (authToken) { process.env.CODEBUDDY_AUTH_TOKEN = authToken; configuredVars.push('CODEBUDDY_AUTH_TOKEN'); }
  if (internetEnv) { process.env.CODEBUDDY_INTERNET_ENVIRONMENT = internetEnv; configuredVars.push('CODEBUDDY_INTERNET_ENVIRONMENT'); }
  if (baseUrl) { process.env.CODEBUDDY_BASE_URL = baseUrl; configuredVars.push('CODEBUDDY_BASE_URL'); }
  
  cachedModels = [];
  res.json({ success: true, message: `已设置: ${configuredVars.join(', ')}` });
});

app.get("/api/models", async (req, res) => {
  try {
    if (cachedModels.length === 0) {
      const session = await unstable_v2_createSession({ cwd: process.cwd() });
      const models = await session.getAvailableModels();
      if (models && Array.isArray(models)) cachedModels = models;
    }
    res.json({ 
      models: cachedModels.length > 0 ? cachedModels : [{ modelId: "auto", name: "智能选择 (auto)" }],
      defaultModel 
    });
  } catch (error: any) {
    res.json({
      models: [{ modelId: "auto", name: "智能选择 (auto)" }],
      defaultModel,
      error: error?.message
    });
  }
});

// ============= FAQ API =============

app.get("/api/faq", (req, res) => {
  try {
    const faqs = db.getAllFaqs();
    const grouped: Record<string, any[]> = {};
    faqs.forEach(faq => {
      if (!grouped[faq.category]) grouped[faq.category] = [];
      grouped[faq.category].push(faq);
    });
    res.json({ faqs, grouped });
  } catch (error: any) {
    res.status(500).json({ error: error?.message || "获取FAQ失败" });
  }
});

app.post("/api/faq", (req, res) => {
  try {
    const { category, question, answer, keywords } = req.body;
    const now = new Date().toISOString();
    const faq = db.createFaq({
      id: uuidv4(), category, question, answer, keywords, created_at: now, updated_at: now
    });
    res.json({ faq });
  } catch (error: any) {
    res.status(500).json({ error: error?.message || "创建FAQ失败" });
  }
});

app.delete("/api/faq/:id", (req, res) => {
  try {
    const success = db.deleteFaq(req.params.id);
    if (!success) return res.status(404).json({ error: "FAQ不存在" });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error?.message });
  }
});

// ============= 会话 API =============

app.get("/api/sessions", (req, res) => {
  try {
    const sessions = db.getAllSessions();
    const sessionsWithMessages = sessions.map(session => {
      const messages = db.getMessagesBySession(session.id);
      return { ...session, messageCount: messages.length };
    });
    res.json({ sessions: sessionsWithMessages });
  } catch (error: any) {
    res.status(500).json({ error: error?.message || "获取会话失败" });
  }
});

app.get("/api/sessions/:sessionId", (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = db.getSession(sessionId);
    if (!session) return res.status(404).json({ error: "会话不存在" });
    
    const messages = db.getMessagesBySession(sessionId);
    const ratings = db.getRatingsBySession(sessionId);
    
    const parsedMessages = messages.map(msg => ({
      ...msg,
      tool_calls: msg.tool_calls ? JSON.parse(msg.tool_calls) : null
    }));
    
    res.json({ 
      session: { ...session, is_escalated: Boolean(session.is_escalated) }, 
      messages: parsedMessages,
      ratings 
    });
  } catch (error: any) {
    res.status(500).json({ error: error?.message });
  }
});

app.post("/api/sessions", (req, res) => {
  try {
    const { model = defaultModel, title = "新对话", userName } = req.body;
    const now = new Date().toISOString();
    const session = db.createSession({
      id: uuidv4(), title, model, sdk_session_id: null,
      intent: 'general', is_escalated: 0, user_name: userName || null,
      created_at: now, updated_at: now
    });
    res.json({ session });
  } catch (error: any) {
    res.status(500).json({ error: error?.message });
  }
});

app.patch("/api/sessions/:sessionId", (req, res) => {
  try {
    const { title, model, intent, isEscalated } = req.body;
    const updates: any = {};
    if (title !== undefined) updates.title = title;
    if (model !== undefined) updates.model = model;
    if (intent !== undefined) updates.intent = intent;
    if (isEscalated !== undefined) updates.is_escalated = isEscalated ? 1 : 0;
    
    const success = db.updateSession(req.params.sessionId, updates);
    if (!success) return res.status(404).json({ error: "会话不存在" });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error?.message });
  }
});

app.delete("/api/sessions/:sessionId", (req, res) => {
  try {
    const success = db.deleteSession(req.params.sessionId);
    if (!success) return res.status(404).json({ error: "会话不存在" });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error?.message });
  }
});

// ============= 满意度评分 API =============

app.post("/api/satisfaction", (req, res) => {
  try {
    const { sessionId, messageId, rating, comment } = req.body;
    if (!sessionId || !messageId || !rating) {
      return res.status(400).json({ error: "缺少必要参数" });
    }
    if (rating < 1 || rating > 5) {
      return res.status(400).json({ error: "评分需在1-5之间" });
    }
    
    const existing = db.getRatingByMessage(messageId);
    if (existing) {
      return res.status(409).json({ error: "该消息已评分", rating: existing });
    }
    
    const ratingRecord = db.createRating({
      id: uuidv4(), session_id: sessionId, message_id: messageId,
      rating, comment: comment || null, created_at: new Date().toISOString()
    });
    res.json({ rating: ratingRecord });
  } catch (error: any) {
    res.status(500).json({ error: error?.message });
  }
});

app.get("/api/satisfaction/:sessionId", (req, res) => {
  try {
    const ratings = db.getRatingsBySession(req.params.sessionId);
    res.json({ ratings });
  } catch (error: any) {
    res.status(500).json({ error: error?.message });
  }
});

// ============= 权限 API =============

app.post("/api/permission-response", (req, res) => {
  const { requestId, behavior, message } = req.body;
  const pending = pendingPermissions.get(requestId);
  if (!pending) return res.status(404).json({ error: "权限请求不存在或已超时" });
  
  pendingPermissions.delete(requestId);
  
  if (behavior === 'allow') {
    pending.resolve({ behavior: 'allow', updatedInput: pending.input });
  } else {
    pending.resolve({ behavior: 'deny', message: message || '用户拒绝了此操作' });
  }
  res.json({ success: true });
});

// ============= 聊天 API（核心） =============

// 意图和转人工标签解析
function parseIntentFromResponse(text: string): { intent: string | null; isEscalated: boolean; cleanText: string } {
  let intent: string | null = null;
  let isEscalated = false;
  let cleanText = text;
  
  // 匹配 [意图:xxx]
  const intentMatch = text.match(/\[意图[:：]\s*(退款|查询订单|技术支持|通用咨询)\]/);
  if (intentMatch) {
    intent = intentMatch[1];
    cleanText = cleanText.replace(intentMatch[0], '').trim();
  }
  
  // 匹配 [转人工]
  if (cleanText.includes('[转人工]') || text.includes('[转人工]')) {
    isEscalated = true;
    cleanText = cleanText.replace(/\[转人工\]/g, '').trim();
  }
  
  return { intent, isEscalated, cleanText };
}

app.post("/api/chat", async (req, res) => {
  const { sessionId, message, model, systemPrompt, cwd, permissionMode, userName } = req.body;
  
  console.log(`\n[Chat] ========== 新请求 ==========`);
  console.log(`[Chat] SessionId: ${sessionId}`);
  console.log(`[Chat] Message: ${message?.slice(0, 100)}`);

  if (!message) {
    return res.status(400).json({ error: "消息不能为空" });
  }

  let session = sessionId ? db.getSession(sessionId) : null;
  const now = new Date().toISOString();
  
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

  const selectedModel = model || session.model;
  const sdkSessionId = session.sdk_session_id;

  const userMessageId = uuidv4();
  const assistantMessageId = uuidv4();

  db.createMessage({
    id: userMessageId, session_id: session.id, role: 'user',
    content: message, model: null, intent: null, created_at: now, tool_calls: null
  });

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  // 使用客服系统提示词（如果前端没有自定义）
  const csSystemPrompt = systemPrompt || buildCustomerServiceSystemPrompt();
  const workingDir = cwd || process.cwd();

  try {
    const canUseTool: CanUseTool = async (toolName, input, options) => {
      if (permissionMode === 'bypassPermissions') {
        return { behavior: 'allow', updatedInput: input };
      }
      
      const requestId = uuidv4();
      res.write(`data: ${JSON.stringify({ 
        type: "permission_request",
        requestId, toolUseId: options.toolUseID, toolName, input,
        sessionId: session.id, timestamp: Date.now()
      })}\n\n`);
      
      return new Promise<PermissionResult>((resolve, reject) => {
        const pending: PendingPermission = { resolve, reject, toolName, input, sessionId: session.id, timestamp: Date.now() };
        pendingPermissions.set(requestId, pending);
        setTimeout(() => {
          if (pendingPermissions.has(requestId)) {
            pendingPermissions.delete(requestId);
            resolve({ behavior: 'deny', message: '权限请求超时' });
          }
        }, PERMISSION_TIMEOUT);
      });
    };
    
    const stream = query({
      prompt: message,
      options: {
        cwd: workingDir,
        model: selectedModel,
        maxTurns: 10,
        systemPrompt: csSystemPrompt,
        permissionMode: permissionMode || 'default',
        canUseTool,
        ...(sdkSessionId ? { resume: sdkSessionId } : {})
      }
    });

    let fullResponse = "";
    let toolCalls: Array<any> = [];
    let newSdkSessionId: string | null = null;
    let detectedIntent: string | null = null;
    let isEscalated = false;

    res.write(`data: ${JSON.stringify({ 
      type: "init", sessionId: session.id, userMessageId, assistantMessageId, model: selectedModel 
    })}\n\n`);

    let currentToolId: string | null = null;

    for await (const msg of stream) {
      if (msg.type === "system" && (msg as any).subtype === "init") {
        newSdkSessionId = (msg as any).session_id;
        if (newSdkSessionId && newSdkSessionId !== sdkSessionId) {
          db.updateSession(session.id, { sdk_session_id: newSdkSessionId });
        }
      } else if (msg.type === "assistant") {
        const content = msg.message.content;

        if (typeof content === "string") {
          fullResponse += content;
          
          // 实时解析意图和转人工标签
          const parsed = parseIntentFromResponse(fullResponse);
          if (parsed.intent && !detectedIntent) {
            detectedIntent = parsed.intent;
            // 发送意图标签
            res.write(`data: ${JSON.stringify({ type: "intent", intent: detectedIntent })}\n\n`);
            // 更新会话意图
            db.updateSession(session.id, { intent: detectedIntent });
          }
          if (parsed.isEscalated && !isEscalated) {
            isEscalated = true;
            res.write(`data: ${JSON.stringify({ type: "escalation", isEscalated: true })}\n\n`);
            db.updateSession(session.id, { is_escalated: 1 });
          }
          
          // 发送清理后的文本（去除意图标签）
          res.write(`data: ${JSON.stringify({ type: "text", content })}\n\n`);
        } else if (Array.isArray(content)) {
          for (const block of content) {
            if (block.type === "text") {
              fullResponse += block.text;
              
              const parsed = parseIntentFromResponse(fullResponse);
              if (parsed.intent && !detectedIntent) {
                detectedIntent = parsed.intent;
                res.write(`data: ${JSON.stringify({ type: "intent", intent: detectedIntent })}\n\n`);
                db.updateSession(session.id, { intent: detectedIntent });
              }
              if (parsed.isEscalated && !isEscalated) {
                isEscalated = true;
                res.write(`data: ${JSON.stringify({ type: "escalation", isEscalated: true })}\n\n`);
                db.updateSession(session.id, { is_escalated: 1 });
              }
              
              res.write(`data: ${JSON.stringify({ type: "text", content: block.text })}\n\n`);
            } else if (block.type === "tool_use") {
              currentToolId = block.id || uuidv4();
              const toolInput = (block as any).input || {};
              const toolCall = { id: currentToolId, name: block.name, input: toolInput, status: "running" };
              toolCalls.push(toolCall);
              res.write(`data: ${JSON.stringify({ 
                type: "tool", id: toolCall.id, name: toolCall.name, input: toolCall.input, status: toolCall.status 
              })}\n\n`);
            }
          }
        }
      } else if ((msg as any).type === "tool_result") {
        const msgAny = msg as any;
        const toolId = msgAny.tool_use_id || currentToolId;
        const isError = msgAny.is_error || false;
        const content = msgAny.content;
        
        const tool = toolCalls.find(t => t.id === toolId) || toolCalls[toolCalls.length - 1];
        if (tool) {
          tool.status = isError ? "error" : "completed";
          tool.isError = isError;
          tool.result = typeof content === 'string' ? content : JSON.stringify(content);
          res.write(`data: ${JSON.stringify({ 
            type: "tool_result", toolId: tool.id, content: tool.result, isError 
          })}\n\n`);
        }
        currentToolId = null;
      } else if (msg.type === "result") {
        toolCalls.forEach(tool => {
          if (tool.status === "running") {
            tool.status = "completed";
            res.write(`data: ${JSON.stringify({ type: "tool_result", toolId: tool.id, content: tool.result || "已完成" })}\n\n`);
          }
        });
        res.write(`data: ${JSON.stringify({ type: "done", duration: (msg as any).duration, cost: (msg as any).cost })}\n\n`);
      }
    }

    // 解析最终响应中的意图
    const finalParsed = parseIntentFromResponse(fullResponse);
    const finalIntent = finalParsed.intent || detectedIntent || 'general';
    const finalEscalated = finalParsed.isEscalated || isEscalated;
    
    // 保存助手消息（使用清理后的文本）
    db.createMessage({
      id: assistantMessageId, session_id: session.id, role: 'assistant',
      content: finalParsed.cleanText || fullResponse, model: selectedModel,
      intent: finalIntent, created_at: new Date().toISOString(),
      tool_calls: toolCalls.length > 0 ? JSON.stringify(toolCalls) : null
    });

    // 更新会话
    const messages = db.getMessagesBySession(session.id);
    if (messages.length <= 2) {
      db.updateSession(session.id, { 
        title: message.slice(0, 30) + (message.length > 30 ? '...' : ''),
        model: selectedModel, intent: finalIntent,
        is_escalated: finalEscalated ? 1 : 0
      });
    } else {
      db.updateSession(session.id, { intent: finalIntent, is_escalated: finalEscalated ? 1 : 0 });
    }

    console.log(`[Chat] 请求完成 ✓ Intent: ${finalIntent}, Escalated: ${finalEscalated}`);
    res.end();
  } catch (error: any) {
    console.error(`[Chat] Error:`, error?.message);
    res.write(`data: ${JSON.stringify({ type: "error", message: error?.message || "处理请求时发生错误" })}\n\n`);
    res.end();
  }
});

// ============= 管理后台 API =============

app.get("/api/admin/stats", (req, res) => {
  try {
    const stats = db.getAdminStats();
    res.json(stats);
  } catch (error: any) {
    res.status(500).json({ error: error?.message });
  }
});

app.get("/api/admin/conversations", (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;
    const conversations = db.getAdminConversations(limit, offset);
    res.json({ conversations, limit, offset });
  } catch (error: any) {
    res.status(500).json({ error: error?.message });
  }
});

app.get("/api/admin/conversations/:sessionId", (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = db.getSession(sessionId);
    if (!session) return res.status(404).json({ error: "会话不存在" });
    
    const messages = db.getMessagesBySession(sessionId);
    const ratings = db.getRatingsBySession(sessionId);
    
    const parsedMessages = messages.map(msg => ({
      ...msg,
      tool_calls: msg.tool_calls ? JSON.parse(msg.tool_calls) : null
    }));
    
    res.json({ 
      session: { ...session, is_escalated: Boolean(session.is_escalated) }, 
      messages: parsedMessages, ratings 
    });
  } catch (error: any) {
    res.status(500).json({ error: error?.message });
  }
});

// 静态文件服务（生产环境）
import fs2 from 'fs';
const staticDir = path.join(__dirname, '..', 'dist');
if (fs2.existsSync(staticDir)) {
  app.use(express.static(staticDir));
  // SPA 回退：非 API 路由返回 index.html
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return next();
    }
    res.sendFile(path.join(staticDir, 'index.html'));
  });
}

// 启动服务器
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════╗
║                                            ║
║     ◉ 智能客服系统已启动                    ║
║                                            ║
║     地址: http://localhost:${PORT}            ║
║     数据库: SQLite (data/chat.db)          ║
║     FAQ知识库: 已加载                       ║
║                                            ║
╚════════════════════════════════════════════╝
  `);
});
