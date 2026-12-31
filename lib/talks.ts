import { api } from '@/lib/api';
import { noteSeller } from '@/lib/listings';
import type { TalkMessages } from '@/lib/market';
import type { Message } from '@/lib/social';

/** Conversations between a buyer and a seller. Social's private chats are apart, in `lib/chats.ts`. */
export const TALKS = '/mavnav/market/conversations';

export async function getTalk(conversationId: number, before?: string) {
  const query = before ? `?before=${encodeURIComponent(before)}` : '';
  const talk = await api<TalkMessages>(`${TALKS}/${conversationId}/messages${query}`, { auth: true });
  if (!talk.selling) noteSeller(talk.listing.listingId, talk.other);
  return talk;
}

export const sendInTalk = (conversationId: number, body: string) =>
  api<Message>(`${TALKS}/${conversationId}/messages`, { method: 'POST', json: { body }, auth: true });

/** Writes to the seller. Resolves to the conversation, which may have been there already. */
export const startTalk = async (listingId: number, body: string) =>
  (await api<{ conversationId: number }>(TALKS, { method: 'POST', json: { listingId, body }, auth: true }))
    .conversationId;
