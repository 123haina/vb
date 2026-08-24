import { useState, useEffect } from 'react';
import { Headphones, MessageCircle, Search, Wrench, HelpCircle } from 'lucide-react';
import { APP_CONFIG } from '../config';
import { Model, Agent, PermissionMode, FaqItem } from '../types';

interface NewChatViewProps {
  agents: Agent[];
  models: Model[];
  selectedModel: string;
  newChatAgentId: string;
  newChatCwd: string;
  newChatPermissionMode: PermissionMode;
  onSelectModel: (modelId: string) => void;
  onSelectAgent: (agentId: string) => void;
  onSetCwd: (cwd: string) => void;
  onSetPermissionMode: (mode: PermissionMode) => void;
}

const QUICK_QUESTIONS = [
  { icon: 'refund', label: '如何申请退款？', text: '我想申请退款，请问流程是什么？', color: '#e34d59', bgColor: '#fdecee' },
  { icon: 'order', label: '查询订单状态', text: '帮我查询一下我的订单状态', color: '#0052d9', bgColor: '#e8f3ff' },
  { icon: 'tech', label: '忘记密码怎么办？', text: '我忘记密码了，怎么找回？', color: '#2ba471', bgColor: '#e8f7f0' },
  { icon: 'general', label: '客服工作时间', text: '请问客服工作时间是什么时候？', color: '#8a8a8a', bgColor: '#f0f0f0' },
];

const ICON_MAP: Record<string, React.ComponentType<any>> = {
  refund: HelpCircle,
  order: Search,
  tech: Wrench,
  general: MessageCircle,
};

export function NewChatView({
  agents,
  newChatAgentId,
  onSelectAgent,
  onSetPermissionMode,
}: NewChatViewProps) {
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const selectedAgent = agents.find(a => a.id === newChatAgentId);

  useEffect(() => {
    fetch('/api/faq')
      .then(res => res.json())
      .then(data => {
        if (data.faqs) setFaqs(data.faqs);
      })
      .catch(err => console.error('Failed to fetch FAQ:', err));
  }, []);

  return (
    <div className="flex flex-col items-center justify-center h-full py-8">
      <div className="w-full max-w-2xl">
        {/* Logo 和标题 */}
        <div className="text-center mb-8">
          <div 
            className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4 shadow-lg mx-auto"
            style={{ 
              background: 'linear-gradient(135deg, var(--td-brand-color), var(--td-brand-color-hover))'
            }}
          >
            <Headphones size={28} color="white" />
          </div>
          <h2 
            className="text-2xl font-semibold mb-2"
            style={{ color: 'var(--td-text-color-primary)' }}
          >
            {APP_CONFIG.name}
          </h2>
          <p style={{ color: 'var(--td-text-color-secondary)' }}>
            {APP_CONFIG.description}
          </p>
        </div>

        {/* 快捷问题 */}
        <div className="mb-6">
          <label className="block text-sm font-medium mb-3" style={{ color: 'var(--td-text-color-primary)' }}>
            常见问题快捷入口
          </label>
          <div className="grid grid-cols-2 gap-3">
            {QUICK_QUESTIONS.map((q, i) => {
              const Icon = ICON_MAP[q.icon] || MessageCircle;
              return (
                <div
                  key={i}
                  className="p-4 rounded-xl cursor-pointer transition-all border-2 hover:shadow-md"
                  style={{
                    borderColor: 'transparent',
                    backgroundColor: 'var(--td-bg-color-component)',
                  }}
                  onClick={() => {
                    // 模拟点击发送消息
                    const event = new CustomEvent('quick-question', { detail: q.text });
                    window.dispatchEvent(event);
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = q.color;
                    e.currentTarget.style.backgroundColor = q.bgColor;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'transparent';
                    e.currentTarget.style.backgroundColor = 'var(--td-bg-color-component)';
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: q.bgColor }}
                    >
                      <Icon size={18} color={q.color} />
                    </div>
                    <span className="text-sm font-medium" style={{ color: 'var(--td-text-color-primary)' }}>
                      {q.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* FAQ 知识库预览 */}
        {faqs.length > 0 && (
          <div 
            className="p-4 rounded-xl"
            style={{ backgroundColor: 'var(--td-bg-color-component)' }}
          >
            <div className="flex items-center gap-2 mb-3">
              <HelpCircle size={16} style={{ color: 'var(--td-brand-color)' }} />
              <span className="text-sm font-medium" style={{ color: 'var(--td-text-color-primary)' }}>
                FAQ 知识库 ({faqs.length} 条)
              </span>
            </div>
            <div className="space-y-2 max-h-32 overflow-y-auto">
              {faqs.slice(0, 5).map((faq) => (
                <div key={faq.id} className="flex items-start gap-2 text-xs">
                  <span 
                    className="px-1.5 py-0.5 rounded flex-shrink-0"
                    style={{ backgroundColor: 'var(--td-brand-color-light)', color: 'var(--td-brand-color)' }}
                  >
                    {faq.category}
                  </span>
                  <span className="truncate" style={{ color: 'var(--td-text-color-secondary)' }}>
                    {faq.question}
                  </span>
                </div>
              ))}
              {faqs.length > 5 && (
                <div className="text-xs text-center pt-1" style={{ color: 'var(--td-text-color-placeholder)' }}>
                  还有 {faqs.length - 5} 条...
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* 提示文字 */}
        <p className="text-center text-xs mt-6" style={{ color: 'var(--td-text-color-placeholder)' }}>
          输入消息开始对话 · 智能客服将自动识别您的意图
        </p>
      </div>
    </div>
  );
}
