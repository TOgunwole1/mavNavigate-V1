/** The student's own account, from `GET /mavnav/account`. Nobody else ever sees the email. */
export type Account = {
  email: string;
  alias: string | null;
  termsAcceptedAt: string | null;
  utaAffirmedAt: string | null;
  graduation: Graduation | null;
};

export const SEMESTERS = ['spring', 'summer', 'fall'] as const;
export type Semester = (typeof SEMESTERS)[number];
export type Graduation = { semester: Semester; year: number };

export type SignUpStep = 'student' | 'terms' | 'graduation' | 'alias';

/** What the student still has to answer, one at a time. Null when the account is ready. */
export function nextStep(account: Account): SignUpStep | null {
  if (!account.utaAffirmedAt) return 'student';
  if (!account.termsAcceptedAt) return 'terms';
  if (!account.graduation) return 'graduation';
  return account.alias ? null : 'alias';
}

export const semesterName = (semester: Semester) => semester[0].toUpperCase() + semester.slice(1);

/** The month each semester ends in, as Accounts counts them. */
const LAST_MONTH: Record<Semester, number> = { spring: 5, summer: 8, fall: 12 };

/** The years a student can pick for a semester: the ones that haven't ended yet. */
export function graduationYears(semester: Semester, today: Date, mostYearsAhead: number): number[] {
  const year = today.getFullYear();
  const first = today.getMonth() + 1 > LAST_MONTH[semester] ? year + 1 : year;
  return Array.from({ length: year + mostYearsAhead - first + 1 }, (_, index) => first + index);
}

/** 3 to 30 letters, numbers and single hyphens, as Accounts checks it. */
export const isAlias = (text: string) =>
  text.length >= 3 && text.length <= 30 && /^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/.test(text);

/** "maverick-42" shows as M4, "owl" as OW. */
export function initials(alias: string): string {
  const [first = '', second = ''] = alias.split('-').filter(Boolean);
  return (second ? first[0] + second[0] : first.slice(0, 2)).toUpperCase();
}

/** What a wrong code says. After the last try only a new code works. */
export function wrongCodeText(triesLeft: unknown): string {
  if (typeof triesLeft !== 'number') return 'That code isn’t right.';
  if (triesLeft <= 0) return 'That code isn’t right. Ask for a new one.';
  return `That code isn’t right. You have ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left.`;
}
