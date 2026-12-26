import { Platform, View } from 'react-native';

import { makeStyles } from '@/hooks/useColors';

/** The bar at the top of a tall sheet on iPhone. Lower sheets get theirs from the system. */
export function Grabber() {
  const styles = useStyles();
  return Platform.OS === 'ios' ? <View style={styles.bar} /> : null;
}

const useStyles = makeStyles((colors) => ({
  bar: {
    position: 'absolute',
    top: 6,
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.textSecondary,
    opacity: 0.5,
  },
}));
