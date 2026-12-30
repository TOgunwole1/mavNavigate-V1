import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { FormPage } from '@/components/form-page';
import { Chip } from '@/components/market/chip';
import { Heading } from '@/components/market/details-form';
import { MarketOnly } from '@/components/market/market-only';
import { PriceInput } from '@/components/market/price-input';
import { SearchField } from '@/components/search-field';
import { Button } from '@/components/ui/button';
import { Settings } from '@/constants/settings';
import { makeStyles } from '@/hooks/useColors';
import { filterListings, useBrowse } from '@/lib/listings';
import { CATEGORIES, CONDITIONS, NO_FILTER, parsePrice, priceText, type Filter } from '@/lib/market';
import { oneLine } from '@/lib/social';

export default function FindItemScreen() {
  return (
    <MarketOnly>
      <FindItem />
    </MarketOnly>
  );
}

const typed = (price: number | null) => (price === null ? '' : priceText(price));

/** Words, category, price and condition. What matches shows in Marketplace's own grid. */
function FindItem() {
  const styles = useStyles();
  const router = useRouter();
  const now = useBrowse().filter;
  const [draft, setDraft] = useState<Filter>(now);
  const [lowest, setLowest] = useState(typed(now.lowest));
  const [highest, setHighest] = useState(typed(now.highest));
  /** Counts clears: the boxes keep their own text, so a new one takes their place. */
  const [clears, setClears] = useState(0);
  const change = (part: Partial<Filter>) => setDraft((before) => ({ ...before, ...part }));

  const from = parsePrice(lowest);
  const to = parsePrice(highest);
  const wrong =
    (lowest !== '' && from === null) || (highest !== '' && to === null)
      ? 'Enter a price from $0 to $999,999.99.'
      : from !== null && to !== null && from > to
        ? 'The lowest price is above the highest.'
        : null;

  const show = () => {
    if (wrong) return;
    filterListings({ ...draft, words: oneLine(draft.words), lowest: from, highest: to });
    router.back();
  };
  const clear = () => {
    setDraft(NO_FILTER);
    setLowest('');
    setHighest('');
    setClears(clears + 1);
  };

  return (
    <FormPage
      title="Find an item"
      leave="close"
      onLeave={() => router.back()}
      error={wrong}
      footer={
        <View style={styles.buttons}>
          <Button label="Clear" kind="secondary" onPress={clear} />
          <View style={styles.show}>
            <Button label="Show items" disabled={wrong !== null} onPress={show} />
          </View>
        </View>
      }>
      <SearchField
        key={`words${clears}`}
        initialText={draft.words}
        label="Search items for sale"
        maxLength={Settings.market.searchMost}
        placeholder="Search items"
        onChangeText={(words) => change({ words })}
        onSubmit={show}
      />
      <View>
        <Heading text="Category" />
        <View style={styles.chips}>
          <Chip label="All" on={draft.category === null} onPress={() => change({ category: null })} />
          {CATEGORIES.map((category) => (
            <Chip key={category} label={category} on={draft.category === category} onPress={() => change({ category })} />
          ))}
        </View>
      </View>
      <View>
        <Heading text="Price" />
        <View style={styles.prices}>
          <Price key={`lowest${clears}`} label="Lowest" placeholder="$0" text={lowest} onChangeText={setLowest} />
          <Price key={`highest${clears}`} label="Highest" placeholder="Any" text={highest} onChangeText={setHighest} />
        </View>
      </View>
      <View>
        <Heading text="Condition" />
        <View style={styles.chips}>
          {CONDITIONS.map((condition) => (
            <Chip
              key={condition}
              label={condition}
              on={draft.condition === condition}
              // Tapping the chosen one again takes it off.
              onPress={() => change({ condition: draft.condition === condition ? null : condition })}
            />
          ))}
        </View>
      </View>
    </FormPage>
  );
}

type PriceProps = { label: string; placeholder: string; text: string; onChangeText: (text: string) => void };

function Price({ label, ...input }: PriceProps) {
  const styles = useStyles();
  return (
    <View style={styles.price}>
      <Text style={styles.priceLabel}>{label}</Text>
      <PriceInput accessibilityLabel={`${label} price in dollars`} style={styles.priceInput} {...input} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  prices: { flexDirection: 'row', gap: 10 },
  price: { flex: 1, paddingTop: 10, paddingHorizontal: 18, borderRadius: 20, backgroundColor: colors.card },
  priceLabel: { fontSize: 13, color: colors.textSecondary },
  priceInput: {
    minWidth: 0,
    paddingTop: Platform.OS === 'android' ? 0 : 2,
    paddingBottom: 10,
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  buttons: { flexDirection: 'row', gap: 10 },
  show: { flex: 1 },
}));
