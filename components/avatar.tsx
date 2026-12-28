import { Text, View } from 'react-native';

import type { ColorName } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';
import { initials } from '@/lib/sign-up';

/** Each carries white text, day and night. */
const TONES: ColorName[] = ['orangeDark', 'blue', 'clear', 'event'];

type Props = {
  alias: string;
  size: number;
  /** Gives each student their own color. Blue without it, as for the student's own. */
  studentId?: number;
  tone?: ColorName;
};

/** A student's initials. There are no profile photos. */
export function Avatar({ alias, size, studentId, tone: chosen }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const tone = chosen ?? (studentId === undefined ? 'blue' : TONES[studentId % TONES.length]);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors[tone] }]}>
      <Text allowFontScaling={false} style={[styles.letters, { fontSize: size * 0.36 }]}>
        {initials(alias)}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  circle: { alignItems: 'center', justifyContent: 'center' },
  letters: { fontWeight: '700', color: colors.white },
}));
