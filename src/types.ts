/**
 * 类型定义 - 智能客服系统
 */

export type PermissionMode = 'default' | 'acceptEdits' | 'plan' | 'bypassPermissions';

export interface Model {
  modelId: string;
  name: string;
  description?: string;
}

export interface ToolCall {
  id: string;
  name: string;
  input?: Record<string, unknown>;
  status: 'running' | 'completed' | 'error';
  result?: string;
  isError?: boolean;
}

export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; toolCall: ToolCall };

export type IntentType = '退款' | '查询订单' | '技术支持' | '通用咨询' | null;

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  model?: string;
  timestamp: Date;
  isStreaming?: boolean;
  toolCalls?: ToolCall[];
  contentBlocks?: ContentBlock[];
  intent?: IntentType;
  isEscalated?: boolean;
  satisfactionRating?: number;
}

export interface Session {
  id: string;
  title: string;
  model: string;
  agentId?: string;
  cwd?: string;
  permissionMode?: PermissionMode;
  intent?: IntentType;
  isEscalated?: boolean;
  userName?: string;
  createdAt: Date;
  messages: Message[];
}

export interface CustomAgent {
  id: string;
  name: string;
  description?: string;
  systemPrompt: string;
  icon?: string;
  color?: string;
  permissionMode?: PermissionMode;
  createdAt: Date;
  updatedAt: Date;
}

export type Agent = CustomAgent;
export type Theme = 'light' | 'dark';

export interface PermissionRequest {
  requestId: string;
  toolUseId: string;
  toolName: string;
  input: Record<string, unknown>;
  sessionId: string;
  timestamp: number;
}

export interface PermissionResponse {
  requestId: string;
  behavior: 'allow' | 'deny';
  message?: string;
}

// ============= 意图配置 =============

export const INTENT_CONFIG: Record<string, { label: string; color: string; bgColor: string; icon: string }> = {
  '退款': { label: '退款', color: '#e34d59', bgColor: '#fdecee', icon: 'refund' },
  '查询订单': { label: '查询订单', color: '#0052d9', bgColor: '#e8f3ff', icon: 'search' },
  '技术支持': { label: '技术支持', color: '#2ba471', bgColor: '#e8f7f0', icon: 'tool' },
  '通用咨询': { label: '通用咨询', color: '#8a8a8a', bgColor: '#f0f0f0', icon: 'chat' },
};

// ============= FAQ =============

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  keywords?: string;
}

// ============= 管理后台 =============

export interface AdminStats {
  totalSessions: number;
  totalMessages: number;
  escalatedSessions: number;
  totalRatings: number;
  avgRating: number;
  intentDistribution: { intent: string; count: number }[];
  ratingDistribution: { rating: number; count: number }[];
  dailyStats: { date: string; sessions: number }[];
  dailyRatings: { date: string; avg_rating: number; count: number }[];
}

export interface AdminConversation {
  id: string;
  title: string;
  model: string;
  intent: string;
  is_escalated: boolean;
  user_name: string | null;
  created_at: string;
  updated_at: string;
  messageCount: number;
  avgRating: number | null;
  ratingCount: number;
  lastMessage: string;
}
