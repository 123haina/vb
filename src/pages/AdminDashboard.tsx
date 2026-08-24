import { useState, useMemo } from 'react';
import { Card, Table, Tag, Button, Input, Loading } from 'tdesign-react';
import { RefreshIcon, ChevronRightIcon, EarphoneIcon } from 'tdesign-icons-react';
import { 
  MessageCircle, Users, Star, AlertTriangle, Headphones
} from 'lucide-react';
import { useAdmin } from '../hooks/useAdmin';
import { AdminConversation, AdminStats, INTENT_CONFIG } from '../types';

export function AdminDashboard() {
  const { stats, conversations, loading, error, refresh } = useAdmin();
  const [searchKeyword, setSearchKeyword] = useState('');
  const [intentFilter, setIntentFilter] = useState<string>('all');

  const filteredConversations = useMemo(() => {
    let result = conversations;
    if (searchKeyword) {
      result = result.filter(c => 
        c.title.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        (c.user_name && c.user_name.toLowerCase().includes(searchKeyword.toLowerCase()))
      );
    }
    if (intentFilter !== 'all') {
      result = result.filter(c => c.intent === intentFilter);
    }
    return result;
  }, [conversations, searchKeyword, intentFilter]);

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loading size="large" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <AlertTriangle size={48} color="#e34d59" />
          <p className="mt-4 text-lg" style={{ color: 'var(--td-text-color-primary)' }}>{error}</p>
          <Button className="mt-4" onClick={refresh} icon={<RefreshIcon />}>重试</Button>
        </div>
      </div>
    );
  }

  const stats_ = stats as AdminStats;

  // 意图分布最大值（用于进度条）
  const maxIntentCount = Math.max(...(stats_.intentDistribution?.map(d => d.count) || [1]), 1);

  return (
    <div className="flex-1 overflow-y-auto p-6" style={{ backgroundColor: 'var(--td-bg-color-page)' }}>
      <div className="max-w-6xl mx-auto">
        {/* 页面标题 */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--td-text-color-primary)' }}>
              管理后台
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--td-text-color-secondary)' }}>
              对话记录与满意度统计
            </p>
          </div>
          <Button icon={<RefreshIcon />} variant="outline" onClick={refresh}>
            刷新数据
          </Button>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard
            icon={<Users size={20} />}
            label="总会话数"
            value={stats_.totalSessions}
            color="#0052d9"
            bgColor="#e8f3ff"
          />
          <StatCard
            icon={<MessageCircle size={20} />}
            label="总消息数"
            value={stats_.totalMessages}
            color="#2ba471"
            bgColor="#e8f7f0"
          />
          <StatCard
            icon={<Star size={20} />}
            label="平均满意度"
            value={`${stats_.avgRating} / 5`}
            subValue={`${stats_.totalRatings} 条评分`}
            color="#f5a623"
            bgColor="#fff7e6"
          />
          <StatCard
            icon={<Headphones size={20} />}
            label="转人工次数"
            value={stats_.escalatedSessions}
            color="#e34d59"
            bgColor="#fdecee"
          />
        </div>

        {/* 意图分布 + 评分分布 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {/* 意图分布 */}
          <Card title="意图分布" className="shadow-sm">
            <div className="space-y-3">
              {(stats_.intentDistribution || []).map((item) => {
                const config = INTENT_CONFIG[item.intent];
                const percentage = Math.round((item.count / maxIntentCount) * 100);
                return (
                  <div key={item.intent}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium" style={{ color: config?.color || 'var(--td-text-color-primary)' }}>
                        {config?.label || item.intent}
                      </span>
                      <span className="text-sm" style={{ color: 'var(--td-text-color-secondary)' }}>
                        {item.count} 次
                      </span>
                    </div>
                    <div 
                      className="h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--td-bg-color-component)' }}
                    >
                      <div 
                        className="h-full rounded-full transition-all duration-500"
                        style={{ 
                          width: `${percentage}%`,
                          backgroundColor: config?.color || '#0052d9'
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              {(!stats_.intentDistribution || stats_.intentDistribution.length === 0) && (
                <div className="text-center py-8 text-sm" style={{ color: 'var(--td-text-color-placeholder)' }}>
                  暂无数据
                </div>
              )}
            </div>
          </Card>

          {/* 评分分布 */}
          <Card title="评分分布" className="shadow-sm">
            <div className="space-y-3">
              {[5, 4, 3, 2, 1].map(rating => {
                const item = stats_.ratingDistribution?.find(d => d.rating === rating);
                const count = item?.count || 0;
                const total = stats_.totalRatings || 1;
                const percentage = Math.round((count / total) * 100);
                return (
                  <div key={rating} className="flex items-center gap-3">
                    <div className="flex items-center gap-1 w-16 flex-shrink-0">
                      <span className="text-sm font-medium">{rating}</span>
                      <Star size={12} fill="#f5a623" color="#f5a623" />
                    </div>
                    <div 
                      className="flex-1 h-6 rounded overflow-hidden"
                      style={{ backgroundColor: 'var(--td-bg-color-component)' }}
                    >
                      <div 
                        className="h-full rounded flex items-center justify-end pr-2 transition-all duration-500"
                        style={{ 
                          width: `${Math.max(percentage, count > 0 ? 8 : 0)}%`,
                          backgroundColor: rating >= 4 ? '#2ba471' : rating >= 3 ? '#f5a623' : '#e34d59'
                        }}
                      >
                        {count > 0 && (
                          <span className="text-xs text-white font-medium">{count}</span>
                        )}
                      </div>
                    </div>
                    <span className="text-xs w-10 text-right" style={{ color: 'var(--td-text-color-secondary)' }}>
                      {percentage}%
                    </span>
                  </div>
                );
              })}
              {(!stats_.ratingDistribution || stats_.ratingDistribution.length === 0) && (
                <div className="text-center py-8 text-sm" style={{ color: 'var(--td-text-color-placeholder)' }}>
                  暂无评分数据
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* 每日会话趋势 */}
        <Card title="近7天会话趋势" className="shadow-sm mb-6">
          <div className="flex items-end justify-between gap-2 h-40 px-2">
            {[...stats_.dailyStats].reverse().map((day) => {
              const maxSessions = Math.max(...(stats_.dailyStats?.map(d => d.sessions) || [1]), 1);
              const height = Math.max((day.sessions / maxSessions) * 100, 4);
              return (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-2">
                  <span className="text-xs font-medium" style={{ color: 'var(--td-text-color-secondary)' }}>
                    {day.sessions}
                  </span>
                  <div 
                    className="w-full rounded-t transition-all duration-500"
                    style={{ 
                      height: `${height}%`,
                      backgroundColor: 'var(--td-brand-color)',
                      minHeight: '4px'
                    }}
                  />
                  <span className="text-xs" style={{ color: 'var(--td-text-color-placeholder)' }}>
                    {day.date.slice(5)}
                  </span>
                </div>
              );
            })}
            {(!stats_.dailyStats || stats_.dailyStats.length === 0) && (
              <div className="w-full text-center py-8 text-sm" style={{ color: 'var(--td-text-color-placeholder)' }}>
                暂无趋势数据
              </div>
            )}
          </div>
        </Card>

        {/* 对话记录表格 */}
        <Card className="shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold" style={{ color: 'var(--td-text-color-primary)' }}>
              对话记录
            </h3>
            <div className="flex items-center gap-2">
              <Input
                value={searchKeyword}
                onChange={(v) => setSearchKeyword(v as string)}
                placeholder="搜索对话标题或用户名..."
                style={{ width: 240 }}
                size="small"
              />
            </div>
          </div>

          {/* 意图筛选 */}
          <div className="flex gap-2 mb-4">
            <TagBtn 
              active={intentFilter === 'all'} 
              onClick={() => setIntentFilter('all')}
              label="全部"
            />
            {Object.entries(INTENT_CONFIG).map(([key, config]) => (
              <TagBtn
                key={key}
                active={intentFilter === key}
                onClick={() => setIntentFilter(key)}
                label={config.label}
                color={config.color}
              />
            ))}
          </div>

          <Table
            data={filteredConversations}
            rowKey="id"
            columns={[
              {
                colKey: 'title',
                title: '对话标题',
                ellipsis: true,
                width: 200,
              },
              {
                colKey: 'intent',
                title: '意图',
                width: 100,
                cell: ({ row }) => {
                  const config = INTENT_CONFIG[row.intent];
                  return config ? (
                    <Tag size="small" variant="light" style={{ color: config.color, backgroundColor: config.bgColor, border: 'none' }}>
                      {config.label}
                    </Tag>
                  ) : row.intent;
                },
              },
              {
                colKey: 'is_escalated',
                title: '转人工',
                width: 80,
                cell: ({ row }) => row.is_escalated ? (
                  <Tag size="small" theme="warning" variant="light">
                    <EarphoneIcon size={12} /> 是
                  </Tag>
                ) : (
                  <span style={{ color: 'var(--td-text-color-placeholder)' }}>—</span>
                ),
              },
              {
                colKey: 'messageCount',
                title: '消息数',
                width: 80,
                align: 'center' as const,
              },
              {
                colKey: 'avgRating',
                title: '满意度',
                width: 100,
                cell: ({ row }) => row.avgRating ? (
                  <span style={{ color: '#f5a623', fontWeight: 600 }}>
                    {row.avgRating}
                    <Star size={11} fill="#f5a623" color="#f5a623" className="inline ml-1" />
                  </span>
                ) : (
                  <span style={{ color: 'var(--td-text-color-placeholder)' }}>未评</span>
                ),
              },
              {
                colKey: 'user_name',
                title: '用户',
                width: 100,
                cell: ({ row }) => row.user_name || '匿名用户',
              },
              {
                colKey: 'updated_at',
                title: '最后更新',
                width: 160,
                cell: ({ row }) => new Date(row.updated_at).toLocaleString('zh-CN'),
              },
              {
                colKey: 'op',
                title: '操作',
                width: 80,
                cell: ({ row }) => (
                  <Button
                    variant="text"
                    shape="square"
                    size="small"
                    onClick={() => window.open(`/chat/${row.id}`, '_self')}
                  >
                    <ChevronRightIcon />
                  </Button>
                ),
              },
            ]}
            pagination={{
              defaultPageSize: 10,
              showJumper: true,
            }}
            style={{ fontSize: '14px' }}
          />
        </Card>
      </div>
    </div>
  );
}

// 统计卡片组件
function StatCard({ icon, label, value, subValue, color, bgColor }: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subValue?: string;
  color: string;
  bgColor: string;
}) {
  return (
    <Card className="shadow-sm" style={{ padding: '16px' }}>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-sm mb-1" style={{ color: 'var(--td-text-color-secondary)' }}>
            {label}
          </div>
          <div className="text-2xl font-bold" style={{ color: 'var(--td-text-color-primary)' }}>
            {value}
          </div>
          {subValue && (
            <div className="text-xs mt-1" style={{ color: 'var(--td-text-color-placeholder)' }}>
              {subValue}
            </div>
          )}
        </div>
        <div 
          className="w-10 h-10 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: bgColor, color }}
        >
          {icon}
        </div>
      </div>
    </Card>
  );
}

// 筛选标签按钮
function TagBtn({ active, onClick, label, color }: {
  active: boolean;
  onClick: () => void;
  label: string;
  color?: string;
}) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1 rounded-full text-sm transition-all cursor-pointer"
      style={{
        backgroundColor: active ? (color || '#0052d9') : 'var(--td-bg-color-component)',
        color: active ? 'white' : 'var(--td-text-color-secondary)',
        border: active ? 'none' : '1px solid var(--td-component-stroke)',
        fontWeight: active ? 600 : 400,
      }}
    >
      {label}
    </button>
  );
}
