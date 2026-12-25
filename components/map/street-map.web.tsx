import { StyleSheet, View } from 'react-native';

import type { StreetMapProps } from '@/components/map/street-map-props';
import { Colors } from '@/constants/theme';

/** react-native-maps has no web version, and the web is only for looking at screens. */
export function StreetMap(_: StreetMapProps) {
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: Colors.mapBackground }]} />;
}
