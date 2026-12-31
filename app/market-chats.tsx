import { useRouter } from 'expo-router';
import { Text } from 'react-native';

import { FormPage } from '@/components/form-page';
import { ItemPhoto } from '@/components/market/item-photo';
import { MarketOnly } from '@/components/market/market-only';
import { Message } from '@/components/message-screen';
import { Row, Rows } from '@/components/pulse/sheet';
import { ListState, ShowMore } from '@/components/social/list-state';
import { Settings } from '@/constants/settings';
import { makeStyles } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { usePages } from '@/hooks/usePages';
import { useRegularly } from '@/hooks/useRegularly';
import { useHidden } from '@/lib/hidden';
import { asAuthor, STATUS_TEXT, type Talk } from '@/lib/market';
import { chatTime } from '@/lib/social';
import { TALKS } from '@/lib/talks';

export default function MarketChatsScreen() {
  return (
    <MarketOnly>
      <Talks />
    </MarketOnly>
  );
}

/** With buyers and with sellers, the latest message first. */
function Talks() {
  const styles = useStyles();
  const router = useRouter();
  const now = useMinute();
  const { status, items: all, next, more, reload, retry, loadMore } = usePages<Talk>(TALKS);
  const hidden = useHidden();
  const items = all.filter(({ other }) => !hidden.students.has(other.studentId));
  useRegularly(() => {
    // Reloading goes back to the first page, so not once the student has asked for more.
    if (all.length <= Settings.social.pageSize) void reload();
  }, Settings.social.chatsEveryMs);

  return (
    <FormPage title="Messages" leave="back" onLeave={() => router.back()}>
      {status !== 'ready' ? (
        <ListState status={status} emoji="message" what="Your messages" onRetry={retry} />
      ) : items.length === 0 && !next ? (
        <Message emoji="message" heading="Nothing here yet" body="Open an item, then tap Message seller." />
      ) : (
        <>
          <Rows>
            {items.map(({ conversationId, listing, other, selling, lastMessageAt }, index) => (
              <Row
                key={conversationId}
                first={index === 0}
                start={<ItemPhoto path={listing.thumbnail} size={52} />}
                title={asAuthor(other).alias}
                lines={[
                  `${selling ? 'Buyer' : 'Seller'} · ${listing.title}`,
                  ...(listing.status === 'available' ? [] : [STATUS_TEXT[listing.status]]),
                ]}
                end={<Text style={styles.time}>{chatTime(lastMessageAt, now)}</Text>}
                onPress={() => router.navigate(`/market-chat/${conversationId}`)}
              />
            ))}
          </Rows>
          {next && <ShowMore more={more} onPress={() => void loadMore()} />}
        </>
      )}
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  time: { alignSelf: 'flex-start', paddingTop: 4, fontSize: 14, color: colors.textSecondary },
}));
