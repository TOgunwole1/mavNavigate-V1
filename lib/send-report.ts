import AsyncStorage from '@react-native-async-storage/async-storage';
import { uuid } from 'expo';

import { Settings } from '@/constants/settings';
import { api, ApiError } from '@/lib/api';
import { refusalFor, type SentReport } from '@/lib/reports';

const STORAGE_KEY = '@mavNavigate_reportCode';

let code: Promise<string> | undefined;

/**
 * The random code that lets the service limit reports without knowing who sent them. It's made with
 * the first report. Never show it, log it, or send it with a login.
 */
function reportCode() {
  code ??= (async () => {
    const saved = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
    if (saved) return saved;
    const made = uuid.v4();
    await AsyncStorage.setItem(STORAGE_KEY, made).catch(() => {});
    return made;
  })();
  return code;
}

let sent: SentReport[] = [];

/** Sends one report about a place the student chose. Returns what to say if it's refused. */
export async function sendReport(placeId: number, status: string): Promise<string | null> {
  const { reports } = Settings.pulse;
  const report = { placeId, status, at: Date.now() };
  const refusal = refusalFor(sent, report, reports);
  if (refusal) return refusal;
  try {
    await api('/mavnav/pulse/reports', {
      method: 'POST',
      json: { placeId, status, code: await reportCode() },
    });
    sent = [...sent.filter(({ at }) => report.at - at < reports.windowMs), report];
    return null;
  } catch (error) {
    return error instanceof ApiError ? error.message : 'Something went wrong. Try again.';
  }
}
