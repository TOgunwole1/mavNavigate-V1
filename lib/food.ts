export type DayGroup = 'monThu' | 'fri' | 'sat' | 'sun';

/** Opening times by day, such as "11:00-14:00". A day left out isn't listed, which doesn't mean closed. */
export type FoodHours = Partial<Record<DayGroup, string[]>>;

export type FoodPlace = {
  id: string;
  name: string;
  /** What it serves. */
  food: string;
  /** The building's name in the model. */
  building: string;
  /** Where in or outside the building. */
  spot: string | null;
  /** Null when no hours were found. */
  hours: FoodHours | null;
};

/** The days that the hours are for, as campus dates. */
export type FoodTerm = { name: string; from: string; until: string; except: string[] };

export type FoodStatus = { state: 'open' | 'closed' | 'unknown'; text: string };

const campusClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** The date, day and minutes since midnight on campus, wherever the phone is. */
function onCampus(now: number) {
  const parts = Object.fromEntries(campusClock.formatToParts(now).map((p) => [p.type, p.value]));
  const day: DayGroup =
    parts.weekday === 'Fri' ? 'fri'
    : parts.weekday === 'Sat' ? 'sat'
    : parts.weekday === 'Sun' ? 'sun'
    : 'monThu';
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    day,
    // Some engines write midnight as 24.
    minutes: (Number(parts.hour) % 24) * 60 + Number(parts.minute),
  };
}

const toMinutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};

/** "7 AM", "7:30 AM". */
function clock(time: string) {
  const [hour, minute] = time.split(':');
  const short = `${Number(hour) % 12 || 12}${minute === '00' ? '' : `:${minute}`}`;
  return `${short} ${Number(hour) < 12 ? 'AM' : 'PM'}`;
}

/** Whether the hours are for today. They aren't between semesters and on holidays. */
export function hoursApply(term: FoodTerm, now: number) {
  const { date } = onCampus(now);
  return date >= term.from && date <= term.until && !term.except.includes(date);
}

export function foodStatus(place: FoodPlace, term: FoodTerm, now: number): FoodStatus {
  if (!place.hours) return { state: 'unknown', text: 'Hours not listed' };
  if (!hoursApply(term, now)) return { state: 'unknown', text: 'Today’s hours aren’t known' };
  const { day, minutes } = onCampus(now);
  const spans = place.hours[day]?.map((span) => span.split('-'));
  if (!spans) return { state: 'unknown', text: 'No hours listed for today' };
  for (const [from, to] of spans) {
    if (minutes < toMinutes(from)) return { state: 'closed', text: `Opens at ${clock(from)}` };
    if (minutes < toMinutes(to)) return { state: 'open', text: `Open until ${clock(to)}` };
  }
  return { state: 'closed', text: 'Closed for today' };
}

const DAYS: [DayGroup, string][] = [
  ['monThu', 'Monday to Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
];

/** The week, one line for each day or run of days. */
export const weekHours = (hours: FoodHours) =>
  DAYS.map(([day, label]) => ({
    label,
    times: hours[day]?.map((span) => span.split('-').map(clock).join(' to ')) ?? ['Not listed'],
  }));

export type FoodGroup = { title: string; places: FoodPlace[] };

/** What's open comes first. When today's hours aren't known, places are grouped by building instead. */
export function groupFood(places: FoodPlace[], term: FoodTerm, now: number): FoodGroup[] {
  if (!hoursApply(term, now)) {
    return [...new Set(places.map((place) => place.building))].map((building) => ({
      title: building,
      places: places.filter((place) => place.building === building),
    }));
  }
  const titles = { open: 'Open now', closed: 'Closed now', unknown: 'Hours not listed' } as const;
  return (['open', 'closed', 'unknown'] as const)
    .map((state) => ({
      title: titles[state],
      places: places.filter((place) => foodStatus(place, term, now).state === state),
    }))
    .filter((group) => group.places.length > 0);
}
