import { useSegments } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { TabIcons, TabIconsFilled } from '@/components/ui/icon-font';
import { ICONS, type IconName } from '@/components/ui/icon-names';
import { Colors } from '@/constants/theme';
import { useDarkScreen } from '@/hooks/useNight';
import { useMapPhase } from '@/lib/map-phase';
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
  const [, tab] = useSegments();
  // The first load has the screen to itself. An app opened on another tab doesn't wait for the map.
  // On Android the bar takes its space from the map, so it comes while the loading screen still covers that.
  const phase = useMapPhase();
  const loading = tab === 'map' && (android ? phase === 'loading' : phase !== 'ready');
  const dark = useDarkScreen();
  const tint = dark ? Colors.blueOnDark : Colors.blue;
  const resting = android
    ? dark ? Colors.disabled : Colors.textSecondary
    : dark ? Colors.surface : Colors.heading;
  const chosen = dark ? Colors.surface : Colors.heading;
  const chosenText = dark ? Colors.surface : Colors.text;
  return (
    <NativeTabs
      hidden={going || loading}
      // Every color is set, so Android never falls back to the wallpaper's colors.
      backgroundColor={ios ? undefined : dark ? Colors.text : Colors.surface}
      blurEffect={ios && dark ? 'systemMaterialDark' : undefined}
      indicatorColor={dark ? Colors.blue : Colors.tint}
      rippleColor={dark ? Colors.blue : Colors.soft}
      tintColor={tint}
      iconColor={{ default: resting, selected: android ? chosen : tint }}
      labelStyle={{
        default: { color: resting },
        selected: { color: android ? chosenText : tint },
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
