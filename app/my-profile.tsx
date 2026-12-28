import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { MembersOnly } from '@/components/members-only';
import { Message } from '@/components/message-screen';
import { Row } from '@/components/pulse/sheet';
import { ShowMore } from '@/components/social/list-state';
import { PostRow } from '@/components/social/post-row';
import { Button } from '@/components/ui/button';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { usePages } from '@/hooks/usePages';
import { useAccount, useMyAccount } from '@/lib/account';
import { CONNECTIONS, postsOf, REQUESTS } from '@/lib/chats';
import { useHidden } from '@/lib/hidden';
import { loadMyProfile, useMyProfile } from '@/lib/my-profile';
import { connectionsText, isGone, isHidden, liked, type Connected, type FeedItem } from '@/lib/social';

const android = Platform.OS === 'android';

export default function MyProfileScreen() {
  const router = useRouter();
  const signedOut = useAccount().status === 'out';
  // Signed out in Account, on top of this. Social then asks to sign in.
  useFocusEffect(
    useCallback(() => {
      if (signedOut) router.dismissTo('/social');
    }, [router, signedOut])
  );
  return (
    <MembersOnly title="Social" icon="social" heading="Meet other UTA students">
      <Mine />
    </MembersOnly>
  );
}

function Mine() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useMinute();
  const alias = useMyAccount()?.alias ?? '';
  const mine = useMyProfile();
  const profile = mine.status === 'ready' ? mine.profile : null;
  useFocusEffect(useCallback(() => void loadMyProfile(), []));

  const hidden = useHidden();
  const posts = usePages<FeedItem>(profile ? postsOf(profile.studentId) : null);
  const connected = usePages<Connected>(CONNECTIONS);
  const requests = usePages<Connected>(REQUESTS);
  const count = ({ items, next }: typeof connected) => ({
    count: items.filter(({ student }) => !isGone(hidden, student.studentId)).length,
    more: next !== null,
  });
  const shown = posts.items
    .filter(({ postId }) => !isHidden(hidden, 'post', postId))
    // Social hears of a new alias a little later.
    .map((item) => ({ ...item, author: { ...item.author, alias } }));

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
        <Text accessibilityRole="header" style={styles.title}>
          My profile
        </Text>
        <View style={!android && styles.raised}>
          <RoundButton icon="settings" label="Account" plain={android} onPress={() => router.navigate('/account')} />
        </View>
      </View>
      {!profile ? (
        <View style={styles.message}>
          {mine.status === 'loading' ? (
            <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={styles.loading} />
          ) : (
            <Message icon="profile" heading="Your profile didn’t load" body="Check your connection.">
              <Button label="Try again" onPress={() => void loadMyProfile()} />
            </Message>
          )}
        </View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={({ postId }) => `${postId}`}
          renderItem={({ item }) => (
            <PostRow
              item={item}
              now={now}
              onLiked={(on) =>
                posts.change((items) => items.map((post) => (post.postId === item.postId ? liked(post, on) : post)))
              }
            />
          )}
          initialNumToRender={4}
          windowSize={3}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          ListHeaderComponent={
            <>
              <View style={styles.about}>
                <Avatar alias={alias} size={92} studentId={profile.studentId} photo={profile.photo} />
                <Text accessibilityRole="header" style={styles.alias}>
                  {alias}
                </Text>
                {profile.hidden && <Text style={styles.hidden}>Reported by students · Hidden</Text>}
                {profile.about && <Text style={styles.words}>{profile.about}</Text>}
                <Text style={styles.note}>
                  {profile.visibleTo === 'students' ? 'Visible to all students' : 'Visible to connections only'}
                </Text>
              </View>
              <View style={styles.actions}>
                <Button label="Edit profile" kind="secondary" onPress={() => router.navigate('/edit-profile')} />
                <View style={styles.connections}>
                  <Row
                    first
                    icon={{ name: 'social', circle: 'blue' }}
                    title="Connections"
                    // Without both answers there's no count, never "None".
                    lines={
                      connected.status === 'ready' && requests.status === 'ready'
                        ? [connectionsText(count(connected), count(requests))]
                        : []
                    }
                    onPress={() => router.navigate('/connections')}
                  />
                </View>
              </View>
              <Text accessibilityRole="header" style={styles.posts}>
                My posts
              </Text>
            </>
          }
          ListEmptyComponent={
            <View style={styles.more}>
              {posts.status === 'loading' ? (
                <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} />
              ) : posts.status === 'failed' ? (
                <>
                  <Text accessibilityRole="alert" style={styles.note}>
                    Posts didn’t load.
                  </Text>
                  <Button label="Try again" kind="secondary" onPress={posts.retry} />
                </>
              ) : (
                !posts.next && (
                  <>
                    <Text style={styles.note}>Nothing here yet</Text>
                    <Button label="Write a post" icon="add" onPress={() => router.navigate('/new-post')} />
                  </>
                )
              )}
            </View>
          }
          ListFooterComponent={
            posts.next ? (
              <View style={styles.more}>
                <ShowMore more={posts.more} onPress={() => void posts.loadMore()} />
              </View>
            ) : undefined
          }
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.page },
  top: { paddingHorizontal: android ? 8 : 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 24, lineHeight: 29, fontWeight: '700', color: colors.text },
  // White on white, so its edge needs a shadow.
  raised: { borderRadius: 24, boxShadow: '0 4px 14px rgba(6, 31, 51, 0.2)' },
  message: { paddingHorizontal: 18 },
  loading: { marginTop: 80 },
  about: { paddingTop: 8, paddingHorizontal: 32, alignItems: 'center', gap: 6 },
  alias: { marginTop: 8, fontSize: 25, fontWeight: '700', color: colors.text },
  hidden: { fontSize: 15, fontWeight: '600', color: colors.errorText },
  words: { fontSize: 17, lineHeight: 24, textAlign: 'center', color: colors.text },
  note: { fontSize: 15, textAlign: 'center', color: colors.textSecondary },
  actions: { paddingTop: 16, paddingBottom: 10, paddingHorizontal: 16, gap: 12 },
  connections: { borderRadius: 22, overflow: 'hidden', backgroundColor: colors.fill },
  posts: { paddingTop: 12, paddingHorizontal: 20, fontSize: 17, fontWeight: '700', color: colors.text },
  more: { paddingVertical: 20, paddingHorizontal: 16, gap: 12 },
}));
