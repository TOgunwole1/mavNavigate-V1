import { useSyncExternalStore } from 'react';

import { api, ApiError, session, type TokenResponse } from '@/lib/api';
import { savedEmail, saveEmail } from '@/lib/api/secure-tokens';
import { clearBlocks } from '@/lib/blocks';
import { forgetRules } from '@/lib/sell-rules';
import { forgetRead } from '@/lib/unread';
import { nextStep, wrongCodeText, type Account, type Graduation } from '@/lib/sign-up';

export type AccountState =
  /** `failed`: signed in, but the account couldn't be read. */
  | { status: 'checking' | 'out' | 'failed' }
  /** Accounts wants the email confirmed again. Nothing was deleted. */
  | { status: 'recheck'; email: string | null }
  /** `unfinished`: signed in, with questions left to answer. */
  | { status: 'unfinished' | 'in'; account: Account };

let state: AccountState = { status: 'checking' };
/** Counts sign-ins and sign-outs, so an answer about an earlier one is dropped. */
let visit = 0;
const listeners = new Set<() => void>();

function set(next: AccountState) {
  state = next;
  listeners.forEach((listener) => listener());
}

const setAccount = (account: Account) => set({ status: nextStep(account) ? 'unfinished' : 'in', account });

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => state;

export const useAccount = () => useSyncExternalStore(subscribe, read, read);

/** The signed-in student's account, or null. */
export function useMyAccount(): Account | null {
  const now = useAccount();
  return now.status === 'in' ? now.account : null;
}

/** The session starts or ends: whoever comes next may be someone else, whichever screens are open. */
function newVisit() {
  clearBlocks();
  return ++visit;
}

session.whenRefused((code) => {
  const at = newVisit();
  if (code === 'session_ended') set({ status: 'out' });
  else
    void savedEmail().then((email) => {
      if (at === visit) set({ status: 'recheck', email });
    });
});

/** What to show for a failed request. */
export const failureText = (error: unknown) =>
  error instanceof ApiError
    ? error.code === 'code_wrong'
      ? wrongCodeText(error.details.triesLeft)
      : error.message
    : 'Something went wrong. Try again.';

async function load() {
  const at = visit;
  try {
    if (!(await session.isSignedIn())) {
      if (at === visit) set({ status: 'out' });
      return;
    }
    const account = await api<Account>('/mavnav/account', { auth: true });
    if (at === visit) setAccount(account);
  } catch {
    // A refused session has already said so through `whenRefused`, which counts as a new visit.
    if (at === visit) set({ status: 'failed' });
  }
}

/** Asks who is signed in, unless that's known. Only Social, Market and their screens call it. */
export function checkAccount() {
  if (state.status === 'checking' || state.status === 'failed') void load();
}

export async function retryAccount() {
  set({ status: 'checking' });
  await load();
}

export const sendCode = (email: string) =>
  api('/mavnav/account/login/code', { method: 'POST', json: { email } });

export async function signIn(email: string, code: string) {
  const answer = await api<TokenResponse>('/mavnav/account/login/verify', {
    method: 'POST',
    json: { email, code },
  });
  newVisit();
  await session.start(answer);
  await saveEmail(email);
  await load();
}

export async function signOut() {
  newVisit();
  const refreshToken = await session.end();
  await Promise.all([forgetRead(), forgetRules()]);
  set({ status: 'out' });
  // The phone has already forgotten the session. This ends it on the server too, if it can be reached.
  if (refreshToken) {
    await api('/mavnav/account/session/signout', { method: 'POST', json: { refreshToken } }).catch(() => {});
  }
}

/** Accounts ends every session at once, and removes the rest within minutes. */
export async function deleteAccount() {
  await api('/mavnav/account', { method: 'DELETE', auth: true });
  newVisit();
  await session.end();
  await Promise.all([forgetRead(), forgetRules()]);
  set({ status: 'out' });
}

/** Sends one answer and keeps what Accounts saved. */
async function save(path: string, method: 'POST' | 'PUT', json?: unknown) {
  const at = visit;
  const saved = await api<Partial<Account>>(`/mavnav/account/${path}`, { method, json, auth: true });
  if (at === visit && 'account' in state) setAccount({ ...state.account, ...saved });
}

export const confirmStudent = () => save('uta-affirmation', 'POST');
export const acceptTerms = () => save('terms', 'POST');
export const saveAlias = (alias: string) => save('alias', 'PUT', { alias });

export async function saveGraduation(graduation: Graduation) {
  const at = visit;
  await api('/mavnav/account/graduation', { method: 'PUT', json: graduation, auth: true });
  if (at === visit && 'account' in state) setAccount({ ...state.account, graduation });
}

export const isAliasFree = async (alias: string, signal: AbortSignal) => {
  const { valid, available } = await api<{ valid: boolean; available: boolean }>(
    `/mavnav/account/alias/${encodeURIComponent(alias)}`,
    { auth: true, signal }
  );
  return valid && available;
};
