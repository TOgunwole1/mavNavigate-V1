import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { Settings } from '@/constants/settings';
import { ApiError } from '@/lib/api';
import { socialFailure } from '@/lib/board';
import { acceptChat, getMessages, sendMessage } from '@/lib/chats';
import { markRead } from '@/lib/unread';
import { addNewest, addOlder, type Author, type Message, type RequestState } from '@/lib/social';

type Chat = {
  status: 'loading' | 'ready' | 'missing' | 'failed';
  other: Author | null;
  /** False when it can only be read: it ended, or its first message waits for an answer. */
  open: boolean;
  request: RequestState;
  /** Newest first. */
  items: Message[];
  nextCursor: string | null;
  older: 'idle' | 'loading' | 'failed';
};

const NEW: Chat = { status: 'loading', other: null, open: true, request: null, items: [], nextCursor: null, older: 'idle' };

/** One chat. It asks for new messages only while it's on the screen and the app is open. */
export function useChat(chatId: number) {
  const [chat, setChat] = useState(NEW);
  const asking = useRef(false);
  const askingOlder = useRef(false);
  const [inSight, setInSight] = useState(false);

  const ask = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    await getMessages(chatId).then(
      ({ other, open, request, items, nextCursor }) =>
        setChat((now) => ({ ...now, ...addNewest(now, { items, nextCursor }), status: 'ready', other, open, request })),
      (error: unknown) => {
        const missing = error instanceof ApiError && error.code === 'chat_not_found';
        // One that's already showing stays, and asks again.
        setChat((now) => (now.status === 'ready' && !missing ? now : { ...NEW, status: missing ? 'missing' : 'failed' }));
      }
    );
    asking.current = false;
  }, [chatId]);

  useFocusEffect(
    useCallback(() => {
      setInSight(true);
      return () => setInSight(false);
    }, [])
  );
  // An answer that comes after leaving hasn't been seen.
  const newest = chat.items[0];
  const otherId = chat.other?.studentId;
  useEffect(() => {
    if (inSight && newest && otherId !== undefined) void markRead(chatId, otherId, newest);
  }, [chatId, inSight, newest, otherId]);

  useFocusEffect(
    useCallback(() => {
      void ask();
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') void ask();
      }, Settings.social.chatEveryMs);
      return () => clearInterval(timer);
    }, [ask])
  );

  const retry = () => {
    setChat(NEW);
    void ask();
  };

  /** After a failure, only `again` asks again. */
  const loadOlder = async (again = false) => {
    if (askingOlder.current || !chat.nextCursor || (chat.older === 'failed' && !again)) return;
    askingOlder.current = true;
    setChat((now) => ({ ...now, older: 'loading' }));
    await getMessages(chatId, chat.nextCursor).then(
      (page) => setChat((now) => ({ ...now, ...addOlder(now, page), older: 'idle' })),
      () => setChat((now) => ({ ...now, older: 'failed' }))
    );
    askingOlder.current = false;
  };

  /** Resolves to what to say if it failed, or null. */
  const send = async (text: string): Promise<string | null> => {
    try {
      const message = await sendMessage(chatId, text.trim());
      setChat((now) => ({ ...now, ...addOlder(now, { items: [message], nextCursor: now.nextCursor }) }));
      return null;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'chat_closed') setChat((now) => ({ ...now, open: false }));
      return socialFailure(error);
    }
  };

  const accept = async () => {
    await acceptChat(chatId);
    setChat((now) => ({ ...now, open: true, request: null }));
  };

  return { ...chat, retry, loadOlder, send, accept };
}
