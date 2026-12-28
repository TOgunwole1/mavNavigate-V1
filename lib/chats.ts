import { api } from '@/lib/api';
import type { Message, Messages, Student } from '@/lib/social';

const SOCIAL = '/mavnav/social';

export const CHATS = `${SOCIAL}/chats`;
export const CONNECTIONS = `${SOCIAL}/connections`;
export const REQUESTS = `${CONNECTIONS}/requests`;
export const postsOf = (studentId: number) => `${SOCIAL}/students/${studentId}/posts`;

export const searchFor = (type: 'students' | 'posts', words: string) =>
  `${SOCIAL}/search?type=${type}&q=${encodeURIComponent(words)}`;

export const getStudent = (studentId: number) => api<Student>(`${SOCIAL}/students/${studentId}`, { auth: true });

export const connect = (studentId: number) =>
  api(CONNECTIONS, { method: 'POST', json: { studentId }, auth: true });
export const acceptRequest = (studentId: number) =>
  api(`${CONNECTIONS}/${studentId}/accept`, { method: 'POST', auth: true });
/** Declines, cancels or ends it. The other student isn't told. */
export const removeConnection = (studentId: number) =>
  api(`${CONNECTIONS}/${studentId}`, { method: 'DELETE', auth: true });

/** The chat with a connection, new or not. */
export const openChat = async (studentId: number) =>
  (await api<{ chatId: number }>(CHATS, { method: 'POST', json: { studentId }, auth: true })).chatId;

export const getMessages = (chatId: number, before?: string) =>
  api<Messages>(`${CHATS}/${chatId}/messages${before ? `?before=${encodeURIComponent(before)}` : ''}`, { auth: true });

export const sendMessage = (chatId: number, body: string) =>
  api<Message>(`${CHATS}/${chatId}/messages`, { method: 'POST', json: { body }, auth: true });
