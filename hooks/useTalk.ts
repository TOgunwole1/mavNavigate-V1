import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { Settings } from '@/constants/settings';
import { failureText } from '@/lib/account';
import { ApiError } from '@/lib/api';
import type { TalkMessages } from '@/lib/market';
import { addNewest, addOlder } from '@/lib/social';
import { getTalk, sendInTalk } from '@/lib/talks';

type State =
  | { status: 'loading' | 'missing' | 'failed' }
  | { status: 'ready'; talk: TalkMessages; older: 'idle' | 'loading' | 'failed' };

/** One conversation in Marketplace. Like Social's `useChat`, it asks only while it's on the screen and the app is open. */
export function useTalk(conversationId: number) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const asking = useRef(false);
  const askingOlder = useRef(false);
  const change = (update: (talk: TalkMessages) => TalkMessages, older?: 'idle' | 'loading' | 'failed') =>
    setState((now) => (now.status === 'ready' ? { ...now, talk: update(now.talk), older: older ?? now.older } : now));

  const ask = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    await getTalk(conversationId).then(
      (page) =>
        setState((now) =>
          now.status === 'ready'
            ? { ...now, talk: { ...page, ...addNewest(now.talk, page) } }
            : { status: 'ready', talk: page, older: 'idle' }
        ),
      (error: unknown) => {
        const missing = error instanceof ApiError && error.code === 'conversation_not_found';
        // One that's already showing stays, and asks again.
        setState((now) => (now.status === 'ready' && !missing ? now : { status: missing ? 'missing' : 'failed' }));
      }
    );
    asking.current = false;
  }, [conversationId]);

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
    setState({ status: 'loading' });
    void ask();
  };

  /** After a failure, only `again` asks again. */
  const loadOlder = async (again = false) => {
    if (askingOlder.current || state.status !== 'ready' || !state.talk.nextCursor) return;
    if (state.older === 'failed' && !again) return;
    askingOlder.current = true;
    change((talk) => talk, 'loading');
    await getTalk(conversationId, state.talk.nextCursor).then(
      (page) => change((talk) => ({ ...talk, ...addOlder(talk, page) }), 'idle'),
      () => change((talk) => talk, 'failed')
    );
    askingOlder.current = false;
  };

  /** Resolves to what to say if it failed, or null. */
  const send = async (text: string): Promise<string | null> => {
    try {
      const message = await sendInTalk(conversationId, text.trim());
      change((talk) => ({ ...talk, ...addOlder(talk, { items: [message], nextCursor: talk.nextCursor }) }));
      return null;
    } catch (error) {
      // Sold or closed since the last answer: ask at once, so the page says so.
      if (error instanceof ApiError && (error.code === 'item_sold' || error.code === 'conversation_closed')) void ask();
      return failureText(error);
    }
  };

  return { state, retry, loadOlder, send };
}
