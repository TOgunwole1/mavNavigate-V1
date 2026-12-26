/** What a student can report, and how a place reads. No screens or requests here, so it's tested. */
import {
  agoText,
  closureText,
  crossingName,
  crossingText,
  inOrder,
  spotText,
  SPOT_BUILDINGS,
  type Conditions,
} from './pulse.ts';

export type PlaceType = 'crossing' | 'closure' | 'parking' | 'study';

export type ReportPlace = {
  id: number;
  type: PlaceType;
  title: string;
  /** What is known about it now, and who says so. */
  state: string;
  detail?: string;
  /** Someone already reported the problem, so the question is whether it's still there. */
  active: boolean;
  /** An official closure takes no reports. */
  official: boolean;
};

/** The service's words for each answer: first the problem, then that there is none. */
export const STATUSES = {
  crossing: ['blocked', 'clear'],
  closure: ['closed', 'open'],
  parking: ['full', 'space'],
  study: ['busy', 'open'],
} as const satisfies Record<PlaceType, readonly [string, string]>;

/** The buttons under "What do you see?". */
export function answersFor({ type, active }: Pick<ReportPlace, 'type' | 'active'>): [string, string] {
  if (type === 'crossing') return [active ? 'Still blocked' : 'It’s blocked', 'It’s clear'];
  if (type === 'closure') return [active ? 'Still closed' : 'It’s closed', 'It’s open'];
  if (type === 'parking') return [active ? 'Still full' : 'It’s full', 'It has space'];
  return [active ? 'Still busy' : 'It’s busy', 'Seats open'];
}

/** Every place of one type that a student can report. */
export function reportPlaces(conditions: Conditions, type: PlaceType, now: number): ReportPlace[] {
  if (type === 'crossing')
    return inOrder(conditions.crossings).map((crossing) => {
      const { text, look } = crossingText(crossing);
      const { reportedAt } = crossing;
      return {
        id: crossing.placeId,
        type,
        title: `${crossingName(crossing)} crossing`,
        state: reportedAt && look !== 'none' ? `${text} · ${agoText(reportedAt, now)}` : text,
        active: look === 'blocked' || crossing.state === 'reported',
        official: false,
      };
    });

  if (type === 'closure') {
    const closed = conditions.closures.map((closure) => {
      const { placeId, name, reportedAt, reporters, source } = closure;
      const official = source !== 'students';
      return {
        id: placeId,
        type,
        title: `${name} closed`,
        state: official
          ? closureText(closure, now)
          : `Reported by ${reporters === 1 ? '1 student' : `${reporters} students`}`,
        detail: reportedAt ? `Last report ${agoText(reportedAt, now)}` : undefined,
        active: true,
        official,
      };
    });
    const known = new Set(closed.map(({ id }) => id));
    const others = conditions.closurePlaces
      .filter(({ placeId }) => !known.has(placeId))
      .map(({ placeId, name }) => ({
        id: placeId,
        type,
        title: name,
        state: 'No reports',
        active: false,
        official: false,
      }));
    return [...closed, ...others];
  }

  if (type === 'parking')
    return conditions.parking.map(({ placeId, name, report }) => ({
      id: placeId,
      type,
      title: name,
      state: !report ? 'No reports' : report.status === 'full' ? 'Full' : 'Has space',
      detail: report ? `Student report, ${agoText(report.reportedAt, now)}` : undefined,
      active: report?.status === 'full',
      official: false,
    }));

  return conditions.studySpots.map((spot) => {
    const { chip, lines } = spotText(spot, now);
    return {
      id: spot.placeId,
      type,
      title: spot.name,
      state: chip,
      detail: lines.length > 0 ? lines.join('\n') : undefined,
      active: spot.report?.status === 'busy',
      official: false,
    };
  });
}

const TYPES: PlaceType[] = ['crossing', 'closure', 'parking', 'study'];

export function findPlace(conditions: Conditions, id: number, now: number): ReportPlace | null {
  for (const type of TYPES) {
    const place = reportPlaces(conditions, type, now).find((item) => item.id === id);
    if (place) return place;
  }
  return null;
}

/** What to say after a report. Only a blocked crossing needs a second person. */
export function thanksText(type: PlaceType, status: string): string {
  if (status === 'blocked')
    return 'It shows as confirmed when a second person reports the same thing within 5 minutes.';
  const lasts = { crossing: '20 minutes', closure: '12 hours', parking: '90 minutes', study: '60 minutes' };
  return `It counts for the next ${lasts[type]}.`;
}

export type SentReport = { placeId: number; status: string; at: number };
export type ReportLimits = { samePlaceMs: number; windowMs: number; most: number };

/** The service's own refusals, checked here first. "It's clear" never counts toward the six. */
export function refusalFor(
  sent: SentReport[],
  { placeId, status, at }: SentReport,
  { samePlaceMs, windowMs, most }: ReportLimits
): string | null {
  if (sent.some((report) => report.placeId === placeId && at - report.at < samePlaceMs))
    return 'You just reported this place. Wait 2 minutes and try again.';
  if (status === 'clear') return null;
  const recent = sent.filter((report) => report.status !== 'clear' && at - report.at < windowMs);
  return recent.length < most
    ? null
    : 'You’ve sent 6 reports in 10 minutes. Wait a few minutes and try again.';
}

/** Which kinds of marker the map shows. Closures always show. */
export type Layers = { parking: boolean; study: boolean };

export type Marker = {
  id: number;
  type: Exclude<PlaceType, 'crossing'>;
  latitude: number;
  longitude: number;
  /** The building it stands on, if it has one in the model. */
  building?: string;
};

/** The map's markers, the ones that matter most first. Crossings are never on the map. */
export function markersFor(conditions: Conditions, layers: Layers): Marker[] {
  const { closures, parking, studySpots } = conditions;
  return [
    ...closures.map((place) => ({ ...at(place), type: 'closure' as const, building: place.name })),
    ...(layers.study
      ? studySpots.map((place) => ({
          ...at(place),
          type: 'study' as const,
          building: SPOT_BUILDINGS[place.slug],
        }))
      : []),
    ...(layers.parking
      ? parking.map((place) => ({ ...at(place), type: 'parking' as const, building: place.name }))
      : []),
  ];
}

const at = ({ placeId, latitude, longitude }: { placeId: number; latitude: number; longitude: number }) => ({
  id: placeId,
  latitude,
  longitude,
});
