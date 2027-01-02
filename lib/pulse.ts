/** What MavPulse sends, and what the app says about it. No screens or requests here, so it's tested. */

type Source = 'official' | 'posted' | 'students';
type Place = { placeId: number; slug: string; name: string };

export type Crossing = Place & {
  /** confirmed: blocked, from 2 students. reported: from one. likely: near a confirmed one. */
  state: 'confirmed' | 'reported' | 'likely' | 'clear' | 'no_reports';
  reportedAt: string | null;
};

export type Closure = Place & {
  latitude: number;
  longitude: number;
  kind: string | null;
  reportedAt: string | null;
  reporters: number;
  source: Source;
};

type Report = { status: string; reportedAt: string; source: Source };

export type StudySpot = Place & {
  latitude: number;
  longitude: number;
  report: Report | null;
  hours: { openNow: boolean | null; label: string; source: Source; stale: boolean } | null;
  headcount: { level: 'low' | 'medium' | 'high' | 'full'; stale: boolean } | null;
};

export type ParkingLot = Place & { latitude: number; longitude: number; report: Report | null };
/** Somewhere a path can be reported closed. */
export type ClosurePlace = Place & { latitude: number; longitude: number };

/** An outside feed. Null means that it couldn't be reached, never that there's nothing. */
export type Feed<T> = { stale: boolean; items: T[] } | null;

export type RoadWork = { id: string; description: string; streets: string[]; until: string };
export type WeatherAlert = {
  id: string;
  event: string;
  headline: string | null;
  description: string | null;
  instruction: string | null;
  endsAt: string | null;
};
export type HighwayIncident = {
  id: string;
  kind: string;
  road: string;
  at: string | null;
  direction: string | null;
  laneBlocked: boolean;
};

export type Conditions = {
  asOf: string;
  crossings: Crossing[];
  closures: Closure[];
  closurePlaces: ClosurePlace[];
  parking: ParkingLot[];
  studySpots: StudySpot[];
  roadWork: Feed<RoadWork>;
  weatherAlerts: Feed<WeatherAlert>;
  highwayTraffic: Feed<HighwayIncident>;
};

export type Bus = {
  latitude: number;
  longitude: number;
  /** "At Lot 27" while the bus stands at that stop. */
  nextStop: string | null;
  minutes: number | null;
  /** Its position is over 3 minutes old. */
  stale: boolean;
};
export type Shuttle = {
  id: string;
  name: string;
  color: string;
  running: boolean;
  schedule: string | null;
  buses: Bus[];
};
export type Shuttles = { source: 'official' | 'posted'; stale: boolean; routes: Shuttle[] };

/** "Cooper St" reads "Cooper", as in the designs. */
export const crossingName = ({ name }: Place) => name.replace(/ (St|Dr|Rd)$/, '');

const ORDER = ['cooper', 'center', 'mesquite', 'davis', 'collins', 'bowen'];

export const inOrder = (crossings: Crossing[]) =>
  [...crossings].sort((a, b) => ORDER.indexOf(a.slug) - ORDER.indexOf(b.slug));

/**
 * The crossings a route goes around: only confirmed ones, since one report may be wrong. Routes refuses
 * the whole request over a name it doesn't know, so a new crossing waits until it's in `ORDER`.
 */
export const blockedCrossings = (crossings: Crossing[]) =>
  inOrder(crossings)
    .filter(({ slug, state }) => state === 'confirmed' && ORDER.includes(slug))
    .map(({ slug }) => slug);

export type CrossingLook = 'blocked' | 'unsure' | 'clear' | 'none';

export function crossingText({ state }: Crossing): { look: CrossingLook; text: string } {
  if (state === 'confirmed') return { look: 'blocked', text: 'Blocked' };
  if (state === 'reported') return { look: 'unsure', text: '1 report' };
  if (state === 'likely') return { look: 'unsure', text: 'Likely blocked' };
  if (state === 'clear') return { look: 'clear', text: 'Clear' };
  return { look: 'none', text: 'No reports' };
}

const FEEDS = [
  { key: 'weatherAlerts', name: 'weather' },
  { key: 'roadWork', name: 'city road work' },
  { key: 'highwayTraffic', name: 'highway traffic' },
] as const;

/** Splits the official feeds that have nothing to show into quiet ones and unreachable ones. */
export function quietFeeds(conditions: Conditions) {
  const quiet: string[] = [];
  const missing: string[] = [];
  for (const { key, name } of FEEDS) {
    const feed = conditions[key];
    // An old empty answer doesn't prove that there's nothing now.
    if (!feed || (feed.stale && feed.items.length === 0)) missing.push(name);
    else if (feed.items.length === 0) quiet.push(name);
  }
  return { quiet, missing };
}

export type Headline = {
  kind: 'crossing' | 'closure' | 'weather' | 'quiet' | 'unknown';
  /** What follows "Right now: ". */
  text: string;
};

export const UNREACHABLE: Headline = { kind: 'unknown', text: 'can’t be reached' };

/** The most serious thing first: a blocked crossing, then a closure, then a weather alert. */
export function headline(conditions: Conditions): Headline {
  const inState = (state: Crossing['state']) =>
    inOrder(conditions.crossings).filter((crossing) => crossing.state === state);
  for (const [state, words] of [
    ['confirmed', 'blocked'],
    ['reported', 'reported blocked'],
  ] as const) {
    const found = inState(state);
    if (found.length === 1) return { kind: 'crossing', text: `${crossingName(found[0])} ${words}` };
    if (found.length > 1) return { kind: 'crossing', text: `${found.length} crossings ${words}` };
  }

  // Official closures stand for months. Named here, they would hide every weather alert after them,
  // so they stay in the sheet.
  const closures = conditions.closures.filter(({ source }) => source === 'students');
  if (closures.length === 1) return { kind: 'closure', text: `${closures[0].name} closed` };
  if (closures.length > 1) return { kind: 'closure', text: `${closures.length} paths closed` };

  const alerts = conditions.weatherAlerts?.items ?? [];
  if (alerts.length > 0) return { kind: 'weather', text: alerts[0].event };

  const { missing } = quietFeeds(conditions);
  if (missing.length > 0) return { kind: 'unknown', text: `${missing[0]} can’t be reached` };
  return { kind: 'quiet', text: 'all quiet' };
}

/** "just now", "25 min ago", "3 h ago". */
export function agoText(at: string, now: number) {
  const minutes = Math.floor((now - Date.parse(at)) / 60_000);
  if (minutes < 1) return 'just now';
  return minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)} h ago`;
}

const sourceText = { official: 'Official', posted: 'Posted', students: 'Reported by students' };

export function closureText({ source, reportedAt, reporters }: Closure, now: number) {
  if (source !== 'students') return sourceText[source];
  const who = reporters > 1 ? `Reported by ${reporters} students` : 'Student report';
  return reportedAt ? `${who}, ${agoText(reportedAt, now)}` : who;
}

export type SpotLook = 'seats' | 'open' | 'busy' | 'closed' | 'none';

/** What a study spot is like now, and who says so. */
export function spotText({ hours, headcount, report }: StudySpot, now: number) {
  const lines: string[] = [];
  if (hours) lines.push(`${hours.label} · ${sourceText[hours.source]}`);
  if (report) lines.push(`Student report, ${agoText(report.reportedAt, now)}`);

  let look: SpotLook = hours?.openNow ? 'open' : 'none';
  if (hours?.openNow === false) look = 'closed';
  else if (headcount && !headcount.stale)
    look = headcount.level === 'high' || headcount.level === 'full' ? 'busy' : 'seats';
  else if (report) look = report.status === 'busy' ? 'busy' : 'seats';

  const chip = { seats: 'Seats open', open: 'Open', busy: 'Busy', closed: 'Closed', none: 'No reports' };
  return { look, chip: chip[look], lines };
}

export function studySummary(spots: StudySpot[], now: number) {
  const looks = spots.map((spot) => spotText(spot, now).look);
  const count = (look: SpotLook) => looks.filter((item) => item === look).length;
  if (count('seats') > 0) return `${count('seats')} open with seats`;
  const open = count('open') + count('busy');
  if (open > 0) return `${open} open`;
  return count('none') === 0 ? 'All closed now' : 'No reports';
}

/** The building in the model for each study spot. */
export const SPOT_BUILDINGS: Record<string, string> = {
  'central-library': 'Central Library',
  'science-engineering-library': 'Nedderman Hall',
  'west-campus-library': 'CAPPA Building',
  seir: 'SEIR Building',
  'nedderman-hall': 'Nedderman Hall',
  'life-science': 'Life Sciences Building',
};

/** The buses with a position that is still true, the one that reaches its next stop first in front. */
export const runningBuses = ({ buses }: Pick<Shuttle, 'buses'>) =>
  buses
    .filter(({ stale }) => !stale)
    .sort((a, b) => (a.minutes ?? Infinity) - (b.minutes ?? Infinity));

export const minutesToStop = ({ minutes }: Bus) =>
  minutes === null ? undefined : minutes < 1 ? 'Now' : `${Math.round(minutes)} min`;

/** Where a bus is going, with `label` before the stop, or "At Lot 27" as the service says it. */
export function nextStopText({ nextStop }: Bus, label: string): string {
  if (nextStop === null) return 'Running';
  return nextStop.startsWith('At ') ? nextStop : `${label}: ${nextStop}`;
}

export type ShuttleRow = { id: string; name: string; color: string; detail: string; time?: string };

/**
 * The routes running now. The service calls a live route running while any bus reports, even a parked one
 * with an old position, so a live route needs a bus with a fresh one.
 */
export function shuttleRows({ routes, source }: Shuttles): ShuttleRow[] {
  return routes
    .filter((route) => route.running && (source === 'posted' || runningBuses(route).length > 0))
    .map(({ id, name, color, schedule, buses }) => {
      const row = { id, name: name.replace(/ Route$/, ''), color };
      if (source === 'posted') return { ...row, detail: `${schedule ?? 'Running'} · Posted` };
      const [next] = runningBuses({ buses });
      return { ...row, detail: nextStopText(next, 'Next'), time: minutesToStop(next) };
    });
}

/** What the list says without rows. Old positions don't prove that nothing runs. */
export const noShuttlesText = ({ routes }: Shuttles) =>
  routes.some(({ running }) => running) ? 'No shuttle has a recent position.' : 'No shuttles are running now.';

/** "2026-12-28" reads "Dec 28". */
export const dayText = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  });

/** "until Dec 24, 9:00 PM", in Arlington's time. */
export const untilText = (at: string) =>
  `until ${new Date(at).toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })}`;
