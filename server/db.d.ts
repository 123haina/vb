import Database from 'better-sqlite3';
declare const db: Database.Database;
export interface DbSession {
    id: string;
    title: string;
    model: string;
    sdk_session_id: string | null;
    intent: string;
    is_escalated: number;
    user_name: string | null;
    created_at: string;
    updated_at: string;
}
export interface DbMessage {
    id: string;
    session_id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    model: string | null;
    intent: string | null;
    created_at: string;
    tool_calls: string | null;
}
export interface DbFaqItem {
    id: string;
    category: string;
    question: string;
    answer: string;
    keywords: string | null;
    created_at: string;
    updated_at: string;
}
export interface DbSatisfactionRating {
    id: string;
    session_id: string;
    message_id: string;
    rating: number;
    comment: string | null;
    created_at: string;
}
export declare function getAllSessions(): DbSession[];
export declare function getSession(id: string): DbSession | undefined;
export declare function createSession(session: DbSession): DbSession;
export declare function updateSession(id: string, updates: Partial<Pick<DbSession, 'title' | 'model' | 'sdk_session_id' | 'intent' | 'is_escalated' | 'user_name'>>): boolean;
export declare function deleteSession(id: string): boolean;
export declare function getMessagesBySession(sessionId: string): DbMessage[];
export declare function createMessage(message: DbMessage): DbMessage;
export declare function updateMessage(id: string, updates: Partial<Pick<DbMessage, 'content' | 'tool_calls' | 'intent'>>): boolean;
export declare function deleteMessage(id: string): boolean;
export declare function getAllFaqs(): DbFaqItem[];
export declare function getFaqsByCategory(category: string): DbFaqItem[];
export declare function createFaq(faq: DbFaqItem): DbFaqItem;
export declare function deleteFaq(id: string): boolean;
export declare function getFaqText(): string;
export declare function createRating(rating: DbSatisfactionRating): DbSatisfactionRating;
export declare function getRatingsBySession(sessionId: string): DbSatisfactionRating[];
export declare function getRatingByMessage(messageId: string): DbSatisfactionRating | undefined;
export declare function getAdminStats(): {
    totalSessions: number;
    totalMessages: number;
    escalatedSessions: number;
    totalRatings: number;
    avgRating: number;
    intentDistribution: {
        intent: string;
        count: number;
    }[];
    ratingDistribution: {
        rating: number;
        count: number;
    }[];
    dailyStats: {
        date: string;
        sessions: number;
    }[];
    dailyRatings: {
        date: string;
        avg_rating: number;
        count: number;
    }[];
};
export declare function getAdminConversations(limit?: number, offset?: number): {
    messageCount: number;
    is_escalated: boolean;
    avgRating: number | null;
    ratingCount: number;
    lastMessage: string;
    id: string;
    title: string;
    model: string;
    sdk_session_id: string | null;
    intent: string;
    user_name: string | null;
    created_at: string;
    updated_at: string;
}[];
export declare function createMessages(messages: DbMessage[]): void;
export declare function clearAllData(): void;
export default db;
