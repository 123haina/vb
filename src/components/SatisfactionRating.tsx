import { useState, useEffect } from 'react';
import { Star } from 'lucide-react';
import { Message } from '../types';

interface SatisfactionRatingProps {
  message: Message;
  sessionId: string;
  onRate?: (rating: number) => void;
}

export function SatisfactionRating({ message, sessionId, onRate }: SatisfactionRatingProps) {
  const [rating, setRating] = useState<number | null>(message.satisfactionRating || null);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(Boolean(message.satisfactionRating));

  useEffect(() => {
    setRating(message.satisfactionRating || null);
    setSubmitted(Boolean(message.satisfactionRating));
  }, [message.id, message.satisfactionRating]);

  const handleRate = async (value: number) => {
    if (submitting || submitted) return;
    
    setSubmitting(true);
    setRating(value);
    
    try {
      const response = await fetch('/api/satisfaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          messageId: message.id,
          rating: value,
        }),
      });
      
      if (response.ok) {
        setSubmitted(true);
        onRate?.(value);
      }
    } catch (error) {
      console.error('Failed to submit rating:', error);
      setRating(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="flex items-center gap-1 mt-1">
        <span className="text-xs" style={{ color: 'var(--td-text-color-placeholder)' }}>
          您的评分：
        </span>
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map(i => (
            <Star
              key={i}
              size={12}
              fill={i <= (rating || 0) ? '#f5a623' : 'none'}
              color={i <= (rating || 0) ? '#f5a623' : 'var(--td-text-color-placeholder)'}
            />
          ))}
        </div>
        <span className="text-xs ml-1" style={{ color: '#f5a623' }}>
          {rating}星
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1 mt-1">
      <span className="text-xs" style={{ color: 'var(--td-text-color-placeholder)' }}>
        对回答满意吗？
      </span>
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map(i => (
          <button
            key={i}
            disabled={submitting}
            className="transition-transform hover:scale-110 cursor-pointer disabled:opacity-50"
            onClick={() => handleRate(i)}
            onMouseEnter={() => setHoverRating(i)}
            onMouseLeave={() => setHoverRating(null)}
            style={{
              background: 'none',
              border: 'none',
              padding: '2px',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Star
              size={14}
              fill={i <= (hoverRating || rating || 0) ? '#f5a623' : 'none'}
              color={i <= (hoverRating || rating || 0) ? '#f5a623' : 'var(--td-text-color-placeholder)'}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
