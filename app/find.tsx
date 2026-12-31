import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { MembersOnly } from '@/components/members-only';
import { Message } from '@/components/message-screen';
import { Row } from '@/components/pulse/sheet';
import { SearchField, type SearchFieldHandle } from '@/components/search-field';
import { ShowMore } from '@/components/social/list-state';
import { PostRow } from '@/components/social/post-row';
import { Button } from '@/components/ui/button';
import { RoundButton } from '@/components/ui/round-button';
import { Settings } from '@/constants/settings';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { usePages } from '@/hooks/usePages';
import { searchFor } from '@/lib/chats';
import { useHidden } from '@/lib/hidden';
import { CONNECTION_TEXT, isGone, isHidden, liked, searchWords, type FeedItem, type FoundStudent } from '@/lib/social';

const android = Platform.OS === 'android';
const { searchPauseMs, searchMost } = Settings.social;

export default function FindScreen() {
  return (
    <MembersOnly title="Social" emoji="friends" heading="Meet other UTA students">
      <Find />
    </MembersOnly>
  );
}

/** Students by the start of their alias, and posts by their words. */
function Find() {
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const field = useRef<SearchFieldHandle>(null);
  const [text, setText] = useState('');
  /** What's being looked for: the text, after a pause in typing. */
  const [words, setWords] = useState('');
  useEffect(() => {
    const next = searchWords(text);
    const timer = setTimeout(() => setWords(next), next === '' ? 0 : searchPauseMs);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 4 }]}>
      <View style={styles.top}>
        <View style={!android && styles.raised}>
          <RoundButton
            icon="back"
            label="Back"
            plain={android}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/social'))}
          />
        </View>
        <View style={styles.field}>
          <SearchField
            ref={field}
            autoFocus
            filled
            label="Search students and posts"
            maxLength={searchMost}
            placeholder="Search students and posts"
            onChangeText={setText}
            onSubmit={() => setWords(searchWords(text))}
          />
        </View>
      </View>
      {/* A new search starts over, so an answer never shows under other words. */}
      {words !== '' && <Results key={words} words={words} onClear={() => field.current?.clear()} />}
    </View>
  );
}

function Results({ words, onClear }: { words: string; onClear: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useMinute();
  const hidden = useHidden();
  const allStudents = usePages<FoundStudent>(searchFor('students', words));
  const allPosts = usePages<FeedItem>(searchFor('posts', words));
  const students = allStudents.items.filter(({ studentId }) => !isGone(hidden, studentId));
  const posts = allPosts.items.filter(({ postId, author }) => !isHidden(hidden, 'post', postId, author.studentId));

  if (allStudents.status === 'loading' || allPosts.status === 'loading')
    return (
      <ActivityIndicator accessibilityLabel="Searching" size="large" color={colors.accent} style={styles.loading} />
    );
  if (allStudents.status === 'failed' && allPosts.status === 'failed')
    return (
      <View style={styles.message}>
        <Message emoji="noMatch" heading="The search didn’t work" body="Check your connection.">
          <Button
            label="Try again"
            onPress={() => {
              allStudents.retry();
              allPosts.retry();
            }}
          />
        </Message>
      </View>
    );
  // Only when both answered: never "nothing" when one couldn't be read.
  const both = allStudents.status === 'ready' && allPosts.status === 'ready';
  if (both && students.length === 0 && posts.length === 0 && !allStudents.next && !allPosts.next)
    return (
      <View style={styles.message}>
        <Message
          emoji="noMatch"
          heading={`No student or post matches “${words}”`}
          body="Check the spelling, or try fewer words. Students are found by the start of their alias.">
          <Button label="Clear search" onPress={onClear} />
        </Message>
      </View>
    );

  return (
    <FlatList
      data={posts}
      keyExtractor={({ postId }) => `${postId}`}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      renderItem={({ item }) => (
        <PostRow
          item={item}
          now={now}
          onAuthor={item.mine ? undefined : () => router.push(`/student/${item.author.studentId}`)}
          onLiked={(on) =>
            allPosts.change((items) => items.map((post) => (post.postId === item.postId ? liked(post, on) : post)))
          }
        />
      )}
      initialNumToRender={4}
      windowSize={3}
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      ListHeaderComponent={
        <>
          {(students.length > 0 || allStudents.next || allStudents.status === 'failed') && (
            <View style={styles.students}>
              <Text accessibilityRole="header" style={styles.heading}>
                Students
              </Text>
              {allStudents.status === 'failed' && <Failed what="Students" onRetry={allStudents.retry} />}
              {students.length > 0 && (
                <View style={styles.rows}>
                  {students.map(({ studentId, alias, photo, connection }, index) => (
                    <Row
                      key={studentId}
                      first={index === 0}
                      arrow
                      start={<Avatar alias={alias} size={44} studentId={studentId} photo={photo} />}
                      title={alias}
                      lines={CONNECTION_TEXT[connection] ? [CONNECTION_TEXT[connection]] : []}
                      onPress={() => router.push(`/student/${studentId}`)}
                    />
                  ))}
                </View>
              )}
              {allStudents.next && (
                <ShowMore more={allStudents.more} onPress={() => void allStudents.loadMore()} />
              )}
            </View>
          )}
          {(posts.length > 0 || allPosts.next || allPosts.status === 'failed') && (
            <Text accessibilityRole="header" style={[styles.heading, styles.posts]}>
              Posts
            </Text>
          )}
          {allPosts.status === 'failed' && (
            <View style={styles.more}>
              <Failed what="Posts" onRetry={allPosts.retry} />
            </View>
          )}
        </>
      }
      ListFooterComponent={
        allPosts.next ? (
          <View style={styles.more}>
            <ShowMore more={allPosts.more} onPress={() => void allPosts.loadMore()} />
          </View>
        ) : undefined
      }
    />
  );
}

function Failed({ what, onRetry }: { what: string; onRetry: () => void }) {
  const styles = useStyles();
  return (
    <>
      <Text accessibilityRole="alert" style={styles.failed}>
        {what} didn’t load.
      </Text>
      <Button label="Try again" kind="secondary" onPress={onRetry} />
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.page },
  top: {
    paddingLeft: android ? 4 : 16,
    paddingRight: 16,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: android ? 4 : 10,
  },
  field: { flex: 1 },
  // White on white, so its edge needs a shadow.
  raised: { borderRadius: 24, boxShadow: '0 4px 14px rgba(6, 31, 51, 0.2)' },
  loading: { marginTop: 80 },
  message: { paddingHorizontal: 18 },
  students: { paddingTop: 6, paddingHorizontal: 16, paddingBottom: 14, gap: 10 },
  heading: { marginHorizontal: 4, fontSize: 17, fontWeight: '700', color: colors.text },
  posts: { marginHorizontal: 20, paddingTop: 6 },
  rows: { borderRadius: 22, overflow: 'hidden', backgroundColor: colors.fill },
  more: { paddingVertical: 16, paddingHorizontal: 16, gap: 12 },
  failed: { fontSize: 15, textAlign: 'center', color: colors.textSecondary },
}));
