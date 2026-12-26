import { Text, View } from 'react-native';

import { makeStyles } from '@/hooks/useColors';
import { initials } from '@/lib/sign-up';

/** A student's initials. There are no profile photos. */
export function Avatar({ alias, size }: { alias: string; size: number }) {
  const styles = useStyles();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text allowFontScaling={false} style={[styles.letters, { fontSize: size * 0.36 }]}>
        {initials(alias)}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  circle: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blue },
  letters: { fontWeight: '700', color: colors.white },
}));
