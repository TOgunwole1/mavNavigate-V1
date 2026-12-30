import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { PrivatePhoto } from '@/components/social/private-photo';
import { makeStyles } from '@/hooks/useColors';

type Props = {
  paths: string[];
  height: number;
  /** As wide as the screen without it. */
  width?: number;
  onPress?: () => void;
  /** Puts the count at the bottom, where buttons lie over the top, and leaves out the dots. */
  countBelow?: boolean;
};

/** The photos of a post or a listing, edge to edge, one at a time. Each loads only once it starts to show. */
export function PhotoStrip({ paths, height, width: given, onPress, countBelow = false }: Props) {
  const styles = useStyles();
  const screen = useWindowDimensions();
  const width = given ?? screen.width;
  const [index, setIndex] = useState(0);
  const [reached, setReached] = useState(0);
  const last = paths.length - 1;
  const several = last > 0;

  return (
    <View style={{ height }}>
      <ScrollView
        horizontal
        pagingEnabled
        scrollEnabled={several}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => {
          const at = nativeEvent.contentOffset.x / width;
          setIndex(Math.max(0, Math.min(Math.round(at), last)));
          setReached((before) => Math.max(before, Math.min(Math.ceil(at - 0.02), last)));
        }}>
        {paths.map((path, position) => (
          <Pressable
            key={path}
            accessible
            accessibilityRole={onPress ? 'button' : 'image'}
            accessibilityLabel={`Photo ${position + 1} of ${paths.length}`}
            disabled={!onPress}
            onPress={onPress}
            style={[styles.slide, { width, height }]}>
            {position <= reached && <PrivatePhoto path={path} />}
          </Pressable>
        ))}
      </ScrollView>
      {several && (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.over}>
          <View style={[styles.count, countBelow && styles.below]}>
            <Text allowFontScaling={false} style={styles.countText}>
              {index + 1}/{paths.length}
            </Text>
          </View>
          {!countBelow && (
            <View style={styles.dots}>
              {paths.map((path, position) => (
                <View key={path} style={[styles.dot, position === index && styles.dotOn]} />
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  slide: { backgroundColor: colors.soft },
  over: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  count: {
    position: 'absolute',
    right: 12,
    top: 12,
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(6, 31, 51, 0.72)',
  },
  below: { top: 'auto', bottom: 12 },
  countText: { fontSize: 13, fontWeight: '600', color: colors.white },
  dots: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    boxShadow: '0 0 2px rgba(6, 31, 51, 0.5)',
  },
  dotOn: { backgroundColor: colors.white },
}));
