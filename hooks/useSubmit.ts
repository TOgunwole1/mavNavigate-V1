import { useRef, useState } from 'react';

import { failureText } from '@/lib/account';

/** Runs one request at a time for a form, and holds what to say when it fails. */
export function useSubmit(textFor = failureText) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Resolves to whether it worked. */
  const submit = async (work: () => Promise<unknown>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError(null);
    let worked = true;
    await work().catch((failure) => {
      worked = false;
      setError(textFor(failure));
    });
    running.current = false;
    setBusy(false);
    return worked;
  };

  return { busy, error, submit, clearError: () => setError(null) };
}
