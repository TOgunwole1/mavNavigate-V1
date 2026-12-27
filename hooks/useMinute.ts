import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

const MINUTE = 60_000;

/** The time, updated each minute while the screen is in sight, for "Starts in" and "Today". */
export function useMinute() {
  const [now, setNow] = useState(Date.now);
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), MINUTE);
      return () => clearInterval(timer);
    }, [])
  );
  return now;
}
