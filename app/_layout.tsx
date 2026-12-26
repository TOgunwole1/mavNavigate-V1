import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { LogBox, Platform } from 'react-native';
import 'react-native-reanimated';
import { TamaguiProvider } from 'tamagui';

import { iconFonts } from '@/components/ui/icon-font';
import { Colors } from '@/constants/theme';
import config from '../tamagui.config';

// Prevent the splash screen from auto-hiding before the first screen is drawn.
SplashScreen.preventAutoHideAsync();

// Ignore specific logs that are known issues with Expo/Three.js
LogBox.ignoreLogs([
  "EXGL: gl.pixelStorei() doesn't support this parameter yet!",
  "THREE.WebGLRenderer: EXT_color_buffer_float extension not supported."
]);

export const unstable_settings = {
  anchor: '(tabs)',
};

const ios = Platform.OS === 'ios';
// iOS 26 draws its own Liquid Glass sheet behind a clear screen.
const glass = ios && Number.parseInt(String(Platform.Version), 10) >= 26;
const sheetStyle = { backgroundColor: glass ? 'transparent' : Colors.screen };

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.blue,
    background: Colors.screen,
    card: Colors.surface,
    text: Colors.text,
    border: Colors.line,
  },
};

export default function RootLayout() {
  const [loaded, error] = useFonts(iconFonts);
  // A missing icon font must not keep the app closed.
  const ready = loaded || error !== null;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <TamaguiProvider config={config} defaultTheme="light">
      <ThemeProvider value={navigationTheme}>
        <Stack>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="event/[id]" options={{ headerShown: false }} />
          <Stack.Screen
            name="building"
            options={{
              headerShown: false,
              presentation: 'formSheet',
              sheetAllowedDetents: 'fitToContents',
              sheetGrabberVisible: true,
              // The map behind stays clear and can still be moved and tapped.
              sheetLargestUndimmedDetentIndex: 'last',
              contentStyle: sheetStyle,
            }}
          />
          <Stack.Screen
            name="location"
            options={{
              headerShown: false,
              presentation: 'formSheet',
              sheetAllowedDetents: 'fitToContents',
              sheetGrabberVisible: true,
              contentStyle: sheetStyle,
            }}
          />
          <Stack.Screen
            name="search"
            options={{
              headerShown: false,
              ...(ios && {
                presentation: 'formSheet' as const,
                sheetAllowedDetents: [1],
                sheetGrabberVisible: true,
                contentStyle: sheetStyle,
              }),
            }}
          />
        </Stack>
        <StatusBar style="dark" />
      </ThemeProvider>
    </TamaguiProvider>
  );
}
