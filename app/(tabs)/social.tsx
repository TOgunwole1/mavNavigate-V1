import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, RefreshControl, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MembersOnly } from '@/components/members-only';
import { Message } from '@/components/message-screen';
import { PostRow } from '@/components/social/post-row';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles, PageColors, useColors } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { useRegularly } from '@/hooks/useRegularly';
import { Settings } from '@/constants/settings';
import { clearFeeds, loadFeed, loadMore, retryFeed, useFeeds, type Feed, type Tab } from '@/lib/board';
import { clearHidden, useHidden } from '@/lib/hidden';
import { clearMyProfile } from '@/lib/my-profile';
import { clearNewPost, forgetPosted, useNewPost } from '@/lib/new-post';
import { isHidden } from '@/lib/social';
import { checkChats, clearLatest, useAnyUnread } from '@/lib/unread';

const android = Platform.OS === 'android';

const TABS: { tab: Tab; label: string }[] = [
  { tab: 'everyone', label: 'Everyone' },
  { tab: 'connections', label: 'Connections' },
];

export default function SocialScreen() {
  return (
    <PageColors>
      <MembersOnly title="Social" emoji="friends" heading="Meet other UTA students">
        <Board />
      </MembersOnly>
    </PageColors>
  );
}

function Board() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useMinute();
  const [tab, setTab] = useState<Tab>('everyone');
  const [refreshing, setRefreshing] = useState(false);
  const feed = useFeeds()[tab];
  const hidden = useHidden();
  const items = feed.items.filter(({ postId, author }) => !isHidden(hidden, 'post', postId, author.studentId));
  const unread = useAnyUnread(hidden);
  useFocusEffect(useCallback(() => void checkChats(), []));
  useRegularly(() => void checkChats(), Settings.social.chatsEveryMs);
  const { posted } = useNewPost();
  const list = useRef<FlatList>(null);

  // The board goes away when the student signs out, and the posts and the draft with it.
  useEffect(
    () => () => {
      clearFeeds();
      clearNewPost();
      clearHidden();
      clearMyProfile();
      clearLatest();
    },
    []
  );

  // A post that just went up is at the top. "Your post is up" stays until the student leaves.
  useEffect(() => {
    if (posted) list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [posted]);
  useFocusEffect(useCallback(() => forgetPosted, []));

  const waiting = feed.status === 'loading';
  useEffect(() => {
    if (waiting) void loadFeed(tab);
  }, [tab, waiting]);

  const refresh = () => {
    setRefreshing(true);
    forgetPosted();
    void loadFeed(tab).then(() => setRefreshing(false));
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 6 }]}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={styles.title}>
          Social
        </Text>
        <TopButton icon="add" label="New post" onPress={() => router.navigate('/new-post')} />
        <TopButton icon="search" label="Search" onPress={() => router.navigate('/find')} />
        <TopButton
          icon="chat"
          label={unread ? 'Chats, new messages' : 'Chats'}
          dot={unread}
          onPress={() => router.navigate('/chats')}
        />
        <TopButton icon="profile" label="My profile" onPress={() => router.navigate('/my-profile')} />
      </View>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {TABS.map(({ tab: name, label }) => (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: name === tab }}
            android_ripple={{ color: colors.soft }}
            onPress={() => setTab(name)}
            style={[styles.tab, name === tab && styles.tabOn]}>
            <Text style={[styles.tabText, name === tab && styles.tabTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <FlatList
        key={tab}
        ref={list}
        data={items}
        keyExtractor={({ postId }) => `${postId}`}
        renderItem={({ item }) => (
          <PostRow
            item={item}
            now={now}
            onAuthor={item.mine ? undefined : () => router.push(`/student/${item.author.studentId}`)}
          />
        )}
        // Photos load when their post does, so keep little beyond the screen.
        initialNumToRender={4}
        windowSize={3}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 100 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.accent}
            colors={[colors.blue]}
          />
        }
        onEndReachedThreshold={0.6}
        onEndReached={() => void loadMore(tab)}
        ListHeaderComponent={
          <>
            {posted && (
              <View accessible accessibilityLiveRegion="polite" style={styles.posted}>
                <Icon name="clear" size={26} color="clear" filled />
                <View>
                  <Text style={styles.postedTitle}>Your post is up</Text>
                  <Text style={styles.postedText}>
                    {posted === 'students' ? 'All students can see it now.' : 'Your connections can see it now.'}
                  </Text>
                </View>
              </View>
            )}
            {feed.refreshFailed && (
              <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.notUpdated}>
                Posts didn’t update. Check your connection.
              </Text>
            )}
          </>
        }
        ListEmptyComponent={<NoPosts tab={tab} status={feed.status} />}
        ListFooterComponent={<More tab={tab} more={feed.more} />}
      />
    </View>
  );
}

type TopButtonProps = { icon: IconName; label: string; dot?: boolean; onPress: () => void };

function TopButton({ icon, label, dot = false, onPress }: TopButtonProps) {
  const styles = useStyles();
  return (
    <View style={!android && styles.raised}>
      <RoundButton icon={icon} label={label} plain={android} onPress={onPress} />
      {dot && <View pointerEvents="none" style={styles.dot} />}
    </View>
  );
}

function NoPosts({ tab, status }: { tab: Tab; status: Feed['status'] }) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  if (status === 'loading') {
    return <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={styles.loading} />;
  }
  return (
    <View style={styles.message}>
      {status === 'failed' ? (
        <Message emoji="friends" heading="Posts didn’t load" body="Check your connection. The map still works offline.">
          <Button label="Try again" onPress={() => retryFeed(tab)} />
        </Message>
      ) : (
        <Message emoji="message" heading="Nothing here yet" body="Write the first post, or find students to connect with.">
          <Button label="Write a post" icon="add" onPress={() => router.navigate('/new-post')} />
          <Button label="Find students" kind="secondary" onPress={() => router.navigate('/find')} />
        </Message>
      )}
    </View>
  );
}

function More({ tab, more }: { tab: Tab; more: Feed['more'] }) {
  const colors = useColors();
  const styles = useStyles();
  if (more === 'loading') return <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} style={styles.more} />;
  if (more === 'idle') return null;
  return (
    <View style={styles.moreFailed}>
      <Text accessibilityRole="alert" style={styles.moreText}>
        More posts didn’t load.
      </Text>
      <Button label="Try again" kind="secondary" onPress={() => void loadMore(tab, true)} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.page },
  top: {
    paddingLeft: 20,
    paddingRight: android ? 8 : 16,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: android ? 36 : 34,
    fontWeight: android ? '600' : '700',
    color: colors.text,
  },
  // White on white, so its edge needs a shadow.
  raised: { borderRadius: 24, boxShadow: '0 4px 14px rgba(6, 31, 51, 0.2)' },
  // Its label says it too, for screen readers.
  dot: {
    position: 'absolute',
    top: android ? 6 : 0,
    right: android ? 6 : 0,
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: android ? colors.page : colors.card,
    backgroundColor: colors.accent,
  },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: {
    flex: 1,
    minHeight: android ? 48 : 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabOn: { borderBottomColor: colors.accent },
  tabText: { marginTop: 3, fontSize: 15, fontWeight: '500', color: colors.textSecondary },
  tabTextOn: { fontWeight: '700', color: colors.text },
  posted: {
    marginTop: 12,
    marginHorizontal: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 22,
    backgroundColor: colors.clearSoft,
  },
  postedTitle: { fontSize: 16, fontWeight: '700', color: colors.onBright },
  postedText: { fontSize: 15, color: colors.onBright },
  notUpdated: { paddingTop: 12, paddingHorizontal: 16, fontSize: 15, color: colors.errorText },
  loading: { marginTop: 80 },
  message: { paddingHorizontal: 18 },
  more: { marginVertical: 24 },
  moreFailed: { paddingVertical: 20, paddingHorizontal: 16, gap: 12 },
  moreText: { fontSize: 15, textAlign: 'center', color: colors.textSecondary },
}));
