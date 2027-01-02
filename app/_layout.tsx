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
import { Colors, NightColors, type Palette } from '@/constants/theme';
import { PageColors, SheetColors } from '@/hooks/useColors';
import { isLightVeil, isSheet, useDarkScreen, useDarkSheets, useNight } from '@/hooks/useNight';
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

const navigationTheme = (colors: Palette) => ({
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.accent,
    background: colors.screen,
    card: colors.fill,
    text: colors.text,
    border: colors.line,
  },
});
const dayTheme = navigationTheme(Colors);
const nightTheme = navigationTheme(NightColors);

/** The tabs give themselves their colors: the map's differ from the others'. */
const hasOwnColors = (route: string) => route === '(tabs)' || isLightVeil(route);

export default function RootLayout() {
  const [loaded, error] = useFonts(iconFonts);
  const night = useNight();
  const darkScreen = useDarkScreen();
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
      <ThemeProvider value={night ? nightTheme : dayTheme}>
        <Stack
          screenOptions={({ route }) =>
            isSheet(route.name) ? { contentStyle: { backgroundColor: sheetBackground } } : {}
          }
          screenLayout={({ route, children }) =>
            isSheet(route.name) ? (
              <SheetColors>{children}</SheetColors>
            ) : hasOwnColors(route.name) ? (
              <>{children}</>
            ) : (
              <PageColors>{children}</PageColors>
            )
          }>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="event/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="food/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="post/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="new-post" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="post-place" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="student/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="find" options={{ headerShown: false }} />
          <Stack.Screen name="my-profile" options={{ headerShown: false }} />
          <Stack.Screen name="edit-profile" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="connections" options={{ headerShown: false }} />
          <Stack.Screen name="find-item" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="listing/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="new-listing" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="edit-listing/[id]" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="my-listings" options={{ headerShown: false }} />
          <Stack.Screen name="market-chats" options={{ headerShown: false }} />
          <Stack.Screen name="market-chat/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="market-message/[id]" options={{ headerShown: false }} />
          {/* Over pages, so it takes their colors, not those of sheets over the map. */}
          <Stack.Screen
            name="report-or-block"
            options={{ ...lowSheet, contentStyle: { backgroundColor: (night ? NightColors : Colors).screen } }}
          />
          <Stack.Screen name="chats" options={{ headerShown: false }} />
          <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="chat-requests" options={{ headerShown: false }} />
          <Stack.Screen name="message/[id]" options={{ headerShown: false }} />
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
          <Stack.Screen name="add-classes" options={lowSheet} />
          <Stack.Screen name="classes" options={fullSheet} />
          <Stack.Screen name="class" options={fullSheet} />
          <Stack.Screen name="class-building" options={fullSheet} />
          <Stack.Screen name="search" options={fullSheet} />
          <Stack.Screen name="start" options={fullSheet} />
          <Stack.Screen name="steps" options={fullSheet} />
        </Stack>
        <StatusBar style={darkScreen ? 'light' : 'dark'} />
      </ThemeProvider>
    </TamaguiProvider>
  );
}
