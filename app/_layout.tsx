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
import { Colors, NightColors } from '@/constants/theme';
import { SheetColors } from '@/hooks/useColors';
import { isSheet, useDarkMap, useDarkSheets } from '@/hooks/useNight';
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

/**
 * A tall sheet on iPhone, a whole screen on Android. Not a `formSheet`: on iPhone that has no height
 * of its own, so a list in it can't scroll without being moved over what is above it.
 */
const fullSheet = { headerShown: false, presentation: 'modal' as const };

/** A sheet as tall as what's in it. */
const lowSheet = {
  headerShown: false,
  presentation: 'formSheet' as const,
  sheetAllowedDetents: 'fitToContents' as const,
  sheetGrabberVisible: true,
};

const isFromMap = (params: object | undefined) =>
  params !== undefined && 'from' in params && params.from === 'map';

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
  const darkMap = useDarkMap();
  // Solid, not glass: text has to stay readable over any part of the map.
  const sheetBackground = (useDarkSheets() ? NightColors : Colors).screen;
  // A missing icon font must not keep the app closed.
  const ready = loaded || error !== null;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <TamaguiProvider config={config} defaultTheme="light">
      <ThemeProvider value={navigationTheme}>
        <Stack
          screenOptions={({ route }) =>
            isSheet(route.name) ? { contentStyle: { backgroundColor: sheetBackground } } : {}
          }
          screenLayout={({ route, children }) =>
            isSheet(route.name) ? <SheetColors>{children}</SheetColors> : <>{children}</>
          }>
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
            }}
          />
          <Stack.Screen
            name="directions"
            options={{
              headerShown: false,
              presentation: 'formSheet',
              sheetAllowedDetents: 'fitToContents',
              sheetGrabberVisible: true,
              // The map behind shows the route, and its start and end can be changed there.
              sheetLargestUndimmedDetentIndex: 'last',
            }}
          />
          <Stack.Screen
            name="location"
            options={{
              headerShown: false,
              presentation: 'formSheet',
              sheetAllowedDetents: 'fitToContents',
              sheetGrabberVisible: true,
            }}
          />
          <Stack.Screen name="right-now" options={lowSheet} />
          <Stack.Screen name="layers" options={lowSheet} />
          {/* The route shows on the map above, which can still be moved. */}
          <Stack.Screen name="shuttle" options={{ ...lowSheet, sheetLargestUndimmedDetentIndex: 'last' }} />
          <Stack.Screen
            name="condition"
            options={({ route }) => ({
              ...lowSheet,
              // Opened from its marker, the map stays clear and can still be moved and tapped.
              ...(isFromMap(route.params) && { sheetLargestUndimmedDetentIndex: 'last' as const }),
            })}
          />
          <Stack.Screen
            name="report"
            options={
              ios
                ? lowSheet
                : { headerShown: false, presentation: 'transparentModal', animation: 'fade' }
            }
          />
          <Stack.Screen
            name="sign-in"
            options={{ headerShown: false, presentation: ios ? 'fullScreenModal' : 'modal' }}
          />
          <Stack.Screen name="account" options={{ headerShown: false }} />
          <Stack.Screen name="search" options={fullSheet} />
          <Stack.Screen name="start" options={fullSheet} />
        </Stack>
        <StatusBar style={darkMap ? 'light' : 'dark'} />
      </ThemeProvider>
    </TamaguiProvider>
  );
}
