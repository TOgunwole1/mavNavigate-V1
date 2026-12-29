import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PrivatePhoto } from '@/components/social/private-photo';
import { Settings } from '@/constants/settings';
import type { ColorName } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';
import { needMyProfile, useMyProfile } from '@/lib/my-profile';
import { initials } from '@/lib/sign-up';
import type { PhotoLinks } from '@/lib/social';

/** Each carries white text, day and night. */
const TONES: ColorName[] = ['orangeDark', 'blue', 'clear', 'event'];

type Props = {
  alias: string;
  size: number;
  /** Gives each student their own color. Blue without it, as for the student's own. */
  studentId?: number;
  tone?: ColorName;
  photo?: PhotoLinks | null;
  /** A photo on this phone that isn't sent yet. */
  chosen?: string;
};

/** A student's photo, or their initials: without a photo, while it loads, and if it can't be shown. */
export function Avatar({ alias, size, studentId, tone: given, photo, chosen }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const tone = given ?? (studentId === undefined ? 'blue' : TONES[studentId % TONES.length]);
  const path = photo && (size > Settings.profilePhoto.thumbUpTo ? photo.fullUrl : photo.thumbUrl);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors[tone] }]}>
      <Text allowFontScaling={false} style={[styles.letters, { fontSize: size * 0.36 }]}>
        {initials(alias)}
      </Text>
      {chosen ? (
        <Image source={{ uri: chosen }} cachePolicy="memory" contentFit="cover" style={StyleSheet.absoluteFill} />
      ) : (
        path && <PrivatePhoto key={path} path={path} bare />
      )}
    </View>
  );
}

/** The signed-in student's own. `photo` is what a list says, which is older than their profile. */
export function MyAvatar({ photo, ...props }: Omit<Props, 'chosen' | 'tone'>) {
  const mine = useMyProfile();
  useEffect(needMyProfile, []);
  return <Avatar {...props} photo={mine.status === 'ready' ? mine.profile.photo : photo} />;
}

const useStyles = makeStyles((colors) => ({
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  letters: { fontWeight: '700', color: colors.white },
}));
