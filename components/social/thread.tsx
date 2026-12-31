import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Settings } from '@/constants/settings';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { messageTime, startsAfterPause, type Message } from '@/lib/social';

type Props = {
  /** Newest first. */
  items: Message[];
  /** Whose the other messages are, for screen readers. */
  alias: string;
  nextCursor: string | null;
  older: 'idle' | 'loading' | 'failed';
  onOlder: (again?: boolean) => void;
  /** Touching and holding one of theirs. */
  onReport: (messageId: number) => void;
  /** Above the first message of all. */
  note?: string;
};

/** The messages of a chat, in Social and in Marketplace. */
export function Thread({ items, alias, nextCursor, older, onOlder, onReport, note }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const now = useMinute();
  return (
    <FlatList
      inverted
      data={items}
      keyExtractor={({ messageId }) => `${messageId}`}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.thread}
      onEndReachedThreshold={0.4}
      onEndReached={() => onOlder()}
      renderItem={({ item, index }) => {
        const before = items[index + 1];
        // The oldest one here isn't the first of the chat while there are more to load.
        const timed = (before || !nextCursor) && startsAfterPause(item, before, Settings.social.chatPauseMs);
        return (
          <View>
            {timed && <Text style={styles.time}>{messageTime(item.sentAt, now)}</Text>}
            <Pressable
              accessible
              // Their words can be reported, and mine can be selected to copy.
              disabled={item.mine}
              accessibilityHint={item.mine ? undefined : 'Touch and hold to report it'}
              onLongPress={() => onReport(item.messageId)}
              accessibilityLabel={`${item.mine ? 'You' : alias}: ${item.body}`}
              style={[styles.bubble, item.mine ? styles.mine : styles.theirs]}>
              <Text selectable={item.mine} style={[styles.words, item.mine && styles.myWords]}>
                {item.body}
              </Text>
            </Pressable>
          </View>
        );
      }}
      // Upside down like the list, so this is at the top.
      ListFooterComponent={
        older === 'loading' ? (
          <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} style={styles.older} />
        ) : older === 'failed' ? (
          <View style={styles.older}>
            <Button label="Load older messages" kind="secondary" onPress={() => onOlder(true)} />
          </View>
        ) : nextCursor || !note ? undefined : (
          <Text style={styles.note}>{note}</Text>
        )
      }
    />
  );
}

const useStyles = makeStyles((colors) => ({
  thread: { paddingVertical: 10, paddingHorizontal: 14 },
  time: { marginTop: 18, marginBottom: 8, fontSize: 13, fontWeight: '600', textAlign: 'center', color: colors.textSecondary },
  bubble: { maxWidth: '80%', marginTop: 6, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 22 },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: 6, backgroundColor: colors.blue },
  theirs: { alignSelf: 'flex-start', borderBottomLeftRadius: 6, backgroundColor: colors.fill },
  words: { fontSize: 17, lineHeight: 23, color: colors.text },
  myWords: { color: colors.white },
  older: { paddingVertical: 16 },
  note: { paddingVertical: 16, paddingHorizontal: 30, fontSize: 14, lineHeight: 20, textAlign: 'center', color: colors.textSecondary },
}));
