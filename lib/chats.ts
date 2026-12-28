import { api } from '@/lib/api';
import type { Message, Messages, Student } from '@/lib/social';

const SOCIAL = '/mavnav/social';

export const CHATS = `${SOCIAL}/chats`;
export const CHAT_REQUESTS = `${CHATS}/requests`;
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

/** A first message to a student who isn't a connection. Answers with its chat. */
export const sendRequest = async (studentId: number, body: string) =>
  (await api<{ chatId: number }>(CHAT_REQUESTS, { method: 'POST', json: { studentId, body }, auth: true })).chatId;
export const acceptChat = (chatId: number) => api(`${CHATS}/${chatId}/accept`, { method: 'POST', auth: true });
/** They aren't told. */
export const declineChat = (chatId: number) => api(`${CHATS}/${chatId}/request`, { method: 'DELETE', auth: true });

/** For this student only: the other one keeps theirs. Declines a request that waits for an answer. */
export const deleteChat = (chatId: number) => api(`${CHATS}/${chatId}`, { method: 'DELETE', auth: true });

export const getMessages = (chatId: number, before?: string) =>
  api<Messages>(`${CHATS}/${chatId}/messages${before ? `?before=${encodeURIComponent(before)}` : ''}`, { auth: true });

export const sendMessage = (chatId: number, body: string) =>
  api<Message>(`${CHATS}/${chatId}/messages`, { method: 'POST', json: { body }, auth: true });
