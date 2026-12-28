import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** Runs something again and again while the screen is in sight and the app is open, and on coming back to the app. */
export function useRegularly(run: () => void, everyMs: number) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useFocusEffect(
    useCallback(() => {
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') latest.current();
      }, everyMs);
      const back = AppState.addEventListener('change', (now) => {
        if (now === 'active') latest.current();
      });
      return () => {
        clearInterval(timer);
        back.remove();
      };
    }, [everyMs])
  );
}
