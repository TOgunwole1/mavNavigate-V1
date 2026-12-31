import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { ItemPhoto } from '@/components/market/item-photo';
import { makeStyles } from '@/hooks/useColors';
import { priceText, STATUS_TEXT, type TalkItem } from '@/lib/market';

/** The item that a conversation is about, on top of its messages. */
export function TalkItemCard({ item }: { item: TalkItem }) {
  const styles = useStyles();
  const router = useRouter();
  const { listingId, title, price, status, thumbnail } = item;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${priceText(price)}, ${STATUS_TEXT[status]}`}
      accessibilityHint={status === 'unavailable' ? undefined : 'Opens the listing'}
      disabled={status === 'unavailable'}
      onPress={() => router.navigate(`/listing/${listingId}`)}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <ItemPhoto path={thumbnail} size={48} />
      <View style={styles.words}>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <Text style={styles.status}>{STATUS_TEXT[status]}</Text>
      </View>
      <Text style={styles.price}>{priceText(price)}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  item: {
    marginHorizontal: 14,
    minHeight: 64,
    paddingVertical: 9,
    paddingLeft: 10,
    paddingRight: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    backgroundColor: colors.fill,
  },
  pressed: { opacity: 0.6 },
  words: { flex: 1 },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  status: { marginTop: 1, fontSize: 14, color: colors.textSecondary },
  price: { fontSize: 18, fontWeight: '700', color: colors.text },
}));
