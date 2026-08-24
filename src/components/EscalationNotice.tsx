import { AlertTriangle, Phone } from 'lucide-react';

interface EscalationNoticeProps {
  visible: boolean;
}

export function EscalationNotice({ visible }: EscalationNoticeProps) {
  if (!visible) return null;
  
  return (
    <div
      className="flex items-start gap-2 px-4 py-3 rounded-lg mt-2"
      style={{
        backgroundColor: '#fff7e6',
        border: '1px solid #ffd591',
      }}
    >
      <AlertTriangle size={16} color="#fa8c16" className="flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        <div className="text-sm font-medium" style={{ color: '#d46b08' }}>
          已为您转接人工客服
        </div>
        <div className="text-xs mt-1" style={{ color: '#ad6800' }}>
          您的问题已提交给人工客服团队，客服热线：
          <span className="font-medium inline-flex items-center gap-1">
            <Phone size={11} /> 400-XXX-XXXX
          </span>
          （工作时间 9:00-22:00）
        </div>
      </div>
    </div>
  );
}
