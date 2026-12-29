import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, TextInput, type TextInputInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { Settings } from '@/constants/settings';
import { NightColors } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';

const android = Platform.OS === 'android';

export type ReplyTo = { parentId: number; alias: string };

type Props = {
  replyTo?: ReplyTo | null;
  onCancelReply?: () => void;
  placeholder?: string;
  /** The most characters it takes. */
  most?: number;
  /** Leaves the keyboard open after sending, for a chat. */
  stayOpen?: boolean;
  /** Resolves to what to say if it failed, or null. */
  onSend: (text: string) => Promise<string | null>;
};

/** Stays at the bottom of a post or a chat. The words stay in it when sending fails. */
export function CommentBox({
  replyTo = null,
  onCancelReply,
  placeholder = 'Add a comment',
  most = Settings.social.commentMost,
  stayOpen = false,
  onSend,
}: Props) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const input = useRef<TextInputInstance>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = text.trim() !== '' && !busy;

  useEffect(() => {
    if (replyTo) input.current?.focus();
  }, [replyTo]);

  const send = async () => {
    setBusy(true);
    setError(null);
    const failure = await onSend(text);
    setBusy(false);
    setError(failure);
    if (failure) return;
    // In a chat, the next message may already be started.
    setText((now) => (now === text ? '' : now));
    if (!stayOpen) input.current?.blur();
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {replyTo && (
        <View style={styles.replying}>
          <Text numberOfLines={1} style={styles.replyingText}>
            Reply to {replyTo.alias}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel reply"
            disabled={busy}
            onPress={onCancelReply}
            style={styles.cancel}>
            <Icon name="close" size={18} color="textSecondary" />
          </Pressable>
        </View>
      )}
      <View style={styles.box}>
        <TextInput
          ref={input}
          accessibilityLabel={replyTo ? `Reply to ${replyTo.alias}` : placeholder}
          editable={!busy || stayOpen}
          keyboardAppearance={colors === NightColors ? 'dark' : 'light'}
          maxLength={most}
          multiline
          placeholder={replyTo ? 'Reply' : placeholder}
          placeholderTextColor={colors.textSecondary}
          style={styles.input}
          value={text}
          onChangeText={setText}
        />
        {(text.trim() !== '' || busy) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send"
            accessibilityState={{ disabled: !ready, busy }}
            disabled={!ready}
            onPress={() => void send()}
            style={styles.send}>
            {busy ? <ActivityIndicator color={colors.white} /> : <Icon name="send" size={20} color="white" />}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: { paddingTop: 10, paddingHorizontal: 14, backgroundColor: android ? colors.fill : colors.page },
  error: { marginBottom: 8, marginHorizontal: 6, fontSize: 15, lineHeight: 21, color: colors.errorText },
  replying: { marginLeft: 8, flexDirection: 'row', alignItems: 'center' },
  replyingText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  cancel: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  box: {
    minHeight: 54,
    paddingLeft: 20,
    paddingRight: 5,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    borderRadius: 27,
    // White on white by day, so its edge needs a shadow.
    backgroundColor: android ? colors.page : colors.card,
    boxShadow: android ? undefined : '0 4px 18px rgba(6, 31, 51, 0.2)',
  },
  input: {
    flex: 1,
    minWidth: 0,
    maxHeight: 130,
    paddingTop: 16,
    paddingBottom: 16,
    fontSize: 17,
    lineHeight: 22,
    textAlignVertical: 'center',
    color: colors.text,
  },
  send: {
    width: 44,
    height: 44,
    marginBottom: 5,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blue,
  },
}));
