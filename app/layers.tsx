import { useRouter } from 'expo-router';
import { StyleSheet, Switch, View } from 'react-native';

import { Row, Rows, Sheet } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useColors } from '@/hooks/useColors';
import { useLayers } from '@/hooks/useLayers';
import { showSchedule, useSchedule } from '@/hooks/useSchedule';
import { dayText } from '@/lib/my-schedule';

const HIDDEN = 'Hidden with My schedule on';

/** Chooses what the map shows. */
export default function LayersScreen() {
  const colors = useColors();
  const router = useRouter();
  const { layers, change } = useLayers();
  const { classes, on: scheduleOn, day } = useSchedule();
  const toggle = (key: keyof typeof layers, label: string) => (
    <Switch
      accessibilityLabel={label}
      value={layers[key] && !scheduleOn}
      disabled={scheduleOn}
      onValueChange={(on) => void change({ [key]: on })}
      trackColor={{ true: colors.blue, false: colors.disabled }}
      thumbColor={colors.white}
    />
  );
  return (
    <Sheet title="Show on the map" onClose={() => router.back()}>
      <View style={styles.schedule}>
        <Rows>
          {classes.length === 0 ? (
            <Row
              first
              icon={{ name: 'event', circle: 'event' }}
              title="Import my class schedule"
              lines={['See your classes on the map']}
              onPress={() => router.replace('/add-classes')}
            />
          ) : (
            <>
              <Row
                first
                icon={{ name: 'event', circle: 'event' }}
                title="My schedule"
                lines={[dayText(classes, day)]}
                end={
                  <Switch
                    accessibilityLabel="My schedule"
                    value={scheduleOn}
                    onValueChange={(on) => void showSchedule(on)}
                    trackColor={{ true: colors.blue, false: colors.disabled }}
                    thumbColor={colors.white}
                  />
                }
              />
              <Row
                arrow
                title="Change my classes"
                lines={['Add, change or remove']}
                onPress={() => router.replace('/classes')}
              />
            </>
          )}
        </Rows>
      </View>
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
          lines={[scheduleOn ? HIDDEN : 'How full they are']}
          end={toggle('parking', 'Parking lots')}
        />
        <Row
          icon={{ name: 'studySpot', circle: 'studySpot' }}
          title="Study spots"
          lines={[scheduleOn ? HIDDEN : 'Open or busy']}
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
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ schedule: { marginBottom: 14 }, report: { marginTop: 14 } });
