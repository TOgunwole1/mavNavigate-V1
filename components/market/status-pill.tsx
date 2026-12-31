import { Text, View } from 'react-native';

import { makeStyles } from '@/hooks/useColors';
import { STATUS_TEXT, type ListingStatus } from '@/lib/market';

export function StatusPill({ status }: { status: ListingStatus }) {
  const styles = useStyles();
  return (
    <View style={[styles.pill, styles[status]]}>
      <Text style={[styles.text, status === 'hidden' && styles.hiddenText]}>{STATUS_TEXT[status]}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  pill: { minHeight: 30, paddingHorizontal: 12, paddingVertical: 5, justifyContent: 'center', borderRadius: 15 },
  available: { backgroundColor: colors.clearSoft },
  sold: { backgroundColor: colors.grayPill },
  hidden: { backgroundColor: colors.dangerSoft },
  text: { fontSize: 14, fontWeight: '600', color: colors.onBright },
  hiddenText: { color: colors.dangerText },
}));
