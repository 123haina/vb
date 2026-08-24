import { Tag } from 'tdesign-react';
import { INTENT_CONFIG, IntentType } from '../types';

interface IntentBadgeProps {
  intent: IntentType;
  size?: 'small' | 'medium';
}

export function IntentBadge({ intent, size = 'small' }: IntentBadgeProps) {
  if (!intent) return null;
  
  const config = INTENT_CONFIG[intent];
  if (!config) return null;
  
  return (
    <Tag
      size={size}
      variant="light"
      style={{
        color: config.color,
        backgroundColor: config.bgColor,
        border: 'none',
        fontWeight: 500,
      }}
    >
      {config.label}
    </Tag>
  );
}
