import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { TabIcons, TabIconsFilled } from '@/components/ui/icon-font';
import { ICONS, type IconName } from '@/components/ui/icon-names';
import { Colors } from '@/constants/theme';
import { useTrip } from '@/lib/trip';

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'map', label: 'Map', icon: 'map' },
  { name: 'on-campus', label: 'On Campus', icon: 'campus' },
  { name: 'grubs', label: 'Grubs', icon: 'grubs' },
  { name: 'market', label: 'Market', icon: 'market' },
  { name: 'social', label: 'Social', icon: 'social' },
];

const android = Platform.OS === 'android';
const ios = Platform.OS === 'ios';

/** Each phone's own tab bar: Liquid Glass on iOS 26, Material 3 on Android. */
export default function TabLayout() {
  const going = useTrip()?.going ?? false;
  return (
    <NativeTabs
      hidden={going}
      // Every color is set, so Android never falls back to the wallpaper's colors.
      backgroundColor={ios ? undefined : Colors.surface}
      indicatorColor={Colors.tint}
      rippleColor={Colors.soft}
      tintColor={Colors.blue}
      iconColor={{
        default: android ? Colors.textSecondary : Colors.heading,
        selected: android ? Colors.heading : Colors.blue,
      }}
      labelStyle={{
        default: { color: android ? Colors.textSecondary : Colors.heading },
        selected: { color: android ? Colors.text : Colors.blue },
      }}
      labelVisibilityMode="labeled">
      {TABS.map(({ name, label, icon }) => (
        <NativeTabs.Trigger key={name} name={name}>
          <NativeTabs.Trigger.Label>{label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={ICONS[icon].ios}
            src={{
              default: <NativeTabs.Trigger.VectorIcon family={TabIcons} name={icon} />,
              selected: <NativeTabs.Trigger.VectorIcon family={TabIconsFilled} name={icon} />,
            }}
          />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
