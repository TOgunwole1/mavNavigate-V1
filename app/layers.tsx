import { useRouter } from 'expo-router';
import { StyleSheet, Switch, View } from 'react-native';

import { Row, Rows, Sheet } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useColors } from '@/hooks/useColors';
import { useLayers } from '@/hooks/useLayers';

/** Chooses what the map shows. */
export default function LayersScreen() {
  const colors = useColors();
  const router = useRouter();
  const { layers, change } = useLayers();
  const toggle = (key: keyof typeof layers, label: string) => (
    <Switch
      accessibilityLabel={label}
      value={layers[key]}
      onValueChange={(on) => void change({ [key]: on })}
      trackColor={{ true: colors.blue, false: colors.disabled }}
      thumbColor={colors.white}
    />
  );
  return (
    <Sheet title="Show on the map" onClose={() => router.back()}>
      <Rows>
        <Row
          first
          icon={{ name: 'closedPath', circle: 'orange', on: 'onBright' }}
          title="Closures"
          lines={['Always on']}
          end={<Icon name="clear" size={26} color="clearText" filled />}
        />
        <Row
          icon={{ name: 'car', circle: 'blue' }}
          title="Parking lots"
          lines={['How full they are']}
          end={toggle('parking', 'Parking lots')}
        />
        <Row
          icon={{ name: 'studySpot', circle: 'studySpot' }}
          title="Study spots"
          lines={['Open or busy']}
          end={toggle('study', 'Study spots')}
        />
      </Rows>
      <View style={styles.report}>
        <Button
          kind="report"
          icon="report"
          label="Report something"
          onPress={() => router.replace('/report')}
        />
        {/* Until the import screens exist. */}
        {__DEV__ && (
          <Button
            kind="secondary"
            label="Schedule reader test"
            onPress={() => router.replace('/reader-check')}
          />
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ report: { marginTop: 14, gap: 10 } });
