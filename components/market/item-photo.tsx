import { View } from 'react-native';

import { PrivatePhoto } from '@/components/social/private-photo';
import { Icon } from '@/components/ui/icon';
import { makeStyles } from '@/hooks/useColors';

type Props = { path: string | null; size?: number };

/** An item's first photo, small in a list, or as wide as its place in the grid. */
export function ItemPhoto({ path, size }: Props) {
  const styles = useStyles();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.photo, size === undefined ? styles.large : { width: size, height: size, borderRadius: size * 0.28 }]}>
      {path ? <PrivatePhoto key={path} path={path} /> : <Icon name="market" size={size ? size * 0.45 : 48} color="textSecondary" />}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  photo: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.soft },
  large: { width: '100%', aspectRatio: 1.05, borderRadius: 24 },
}));
