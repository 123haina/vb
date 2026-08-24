import { useState, useEffect, useCallback } from 'react';
import { AdminStats, AdminConversation } from '../types';

export function useAdmin() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [conversations, setConversations] = useState<AdminConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/stats');
      const data = await res.json();
      setStats(data);
    } catch (err) {
      setError('获取统计数据失败');
    }
  }, []);

  const fetchConversations = useCallback(async (limit = 50, offset = 0) => {
    try {
      const res = await fetch(`/api/admin/conversations?limit=${limit}&offset=${offset}`);
      const data = await res.json();
      setConversations(data.conversations || []);
    } catch (err) {
      setError('获取对话记录失败');
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    await Promise.all([fetchStats(), fetchConversations()]);
    setLoading(false);
  }, [fetchStats, fetchConversations]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { stats, conversations, loading, error, refresh };
}
