import { Settings } from '../constants/settings.ts';

export type Event = {
  id: number;
  title: string;
  /** The building and room together, for search and the phone's own map app. Empty when none. */
  place: string;
  /** The building or place alone, and the room alone. Empty when the calendar gives none. */
  placeName: string;
  room: string;
  /** True for an event held online only. */
  online: boolean;
  /** Null when the calendar has no photo. */
  image: string | null;
  description: string;
  /** The next date, as one line, such as "Tue, Dec 29, 7:00 AM". Empty without a date. */
  time: string;
  /** The next date, in milliseconds. Null without a date. */
  start: number | null;
  end: number | null;
  allDay: boolean;
  /** Null when the calendar doesn't say. That doesn't mean free. */
  price: string | null;
  /** The calendar's first type for it, such as "Arts & Culture". */
  category: string | null;
  /** Where to sign up, when it asks for that. */
  registerUrl: string | null;
  /** The calendar's file for adding it to the phone's calendar. */
  calendarUrl: string | null;
  /** The event on UTA's calendar site, for sharing. */
  pageUrl: string | null;
};

export type CalendarDate = {
  start: string;
  end: string | null;
  all_day: boolean;
};
export type CalendarEvent = {
  id: number;
  title: string;
  location_name?: string | null;
  room_number?: string | null;
  photo_url?: string | null;
  description_text?: string | null;
  ticket_cost?: string | null;
  ticket_url?: string | null;
  has_register?: boolean;
  free?: boolean;
  experience?: string | null;
  localist_url?: string | null;
  localist_ics_url?: string | null;
  filters?: { event_types?: { name: string }[] } | null;
  event_instances?: { event_instance: CalendarDate }[];
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const CAMPUS = 'America/Chicago';

/** Campus time, wherever the phone is. */
function timeText({ start, all_day }: CalendarDate) {
  return new Date(start).toLocaleString('en-US', {
    timeZone: CAMPUS,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(!all_day && { hour: 'numeric', minute: '2-digit' }),
  });
}

/** An all-day date runs to the end of its last day. Without an end, others count as an hour. */
function endOf({ start, end, all_day }: CalendarDate) {
  if (all_day) return Date.parse(end ?? start) + DAY;
  return end ? Date.parse(end) : Date.parse(start) + HOUR;
}

/** An event without a date goes last. */
const startOf = (date: CalendarDate | undefined) =>
  date ? Date.parse(date.start) : Number.MAX_SAFE_INTEGER;

/** A repeating event has many dates, so find the one that's on now or next, or else the last. */
function nextDate(event: CalendarEvent, now: number) {
  const dates = (event.event_instances ?? [])
    .map((item) => item.event_instance)
    .sort((a, b) => startOf(a) - startOf(b));
  return dates.find((date) => endOf(date) > now) ?? dates.at(-1);
}

function placeText(name: string, room: string) {
  if (!name || !room) return name || room;
  return /^\d/.test(room) ? `${name}, room ${room}` : `${name}, ${room}`;
}

const roomText = (room: string) => (/^\d/.test(room) ? `Room ${room}` : room);

const link = (url: string | null | undefined) => (url && /^https:\/\//.test(url) ? url : null);

export function toEvent(event: CalendarEvent, now: number): Event {
  const date = nextDate(event, now);
  const placeName = event.location_name?.trim() ?? '';
  const room = event.room_number?.trim() ?? '';
  return {
    id: event.id,
    title: event.title.trim(),
    place: placeText(placeName, room),
    placeName,
    room: room && roomText(room),
    online: event.experience === 'virtual',
    image: event.photo_url || null,
    // The calendar leaves runs of blank lines where its page had spacing.
    description: event.description_text?.trim().replace(/\s*\n\s*\n\s*/g, '\n\n') ?? '',
    time: date ? timeText(date) : '',
    start: date ? Date.parse(date.start) : null,
    end: date ? endOf(date) : null,
    allDay: date?.all_day ?? false,
    price: event.ticket_cost?.trim() || (event.free ? 'Free' : null),
    category: event.filters?.event_types?.[0]?.name.trim() || null,
    registerUrl: link(event.ticket_url) ?? (event.has_register ? link(event.localist_url) : null),
    calendarUrl: link(event.localist_ics_url),
    pageUrl: link(event.localist_url),
  };
}

/** The calendar sends a repeating event once for each date. Gives each event once, soonest first. */
export function toEvents(items: CalendarEvent[], now: number): Event[] {
  const merged = new Map<number, CalendarEvent>();
  for (const item of items) {
    const earlier = merged.get(item.id)?.event_instances ?? [];
    merged.set(item.id, {
      ...item,
      event_instances: [...earlier, ...(item.event_instances ?? [])],
    });
  }
  return [...merged.values()]
    .map((event) => ({ event, date: nextDate(event, now) }))
    .filter(({ date }) => !date || endOf(date) > now)
    .sort((a, b) => startOf(a.date) - startOf(b.date))
    .map(({ event }) => toEvent(event, now));
}

// Days on campus.

const dayParts = new Intl.DateTimeFormat('en-US', {
  timeZone: CAMPUS,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  weekday: 'short',
});

/** The campus date as a day count, and its weekday (0 is Sunday). */
function campusDay(ms: number) {
  const parts = Object.fromEntries(dayParts.formatToParts(ms).map((p) => [p.type, p.value]));
  const day = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / DAY;
  return {
    day,
    weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday),
  };
}

/** How many campus days from today an event starts. One that began earlier and is still on counts as today. */
function daysAway(event: Event, now: number) {
  if (event.start === null) return Infinity;
  return Math.max(0, campusDay(event.start).day - campusDay(now).day);
}

const clock = (ms: number) =>
  new Date(ms).toLocaleString('en-US', {
    timeZone: CAMPUS,
    hour: 'numeric',
    minute: '2-digit',
  });

/** "Today", "Tomorrow", or "Sat, Jan 9". */
export function dayHeading(event: Event, now: number) {
  const away = daysAway(event, now);
  if (away === 0) return 'Today';
  if (away === 1) return 'Tomorrow';
  if (event.start === null) return 'Date to be announced';
  return new Date(event.start).toLocaleString('en-US', {
    timeZone: CAMPUS,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/** The time in a day's list: "4:30 PM", "All day", or "On now" for one that began on an earlier day. */
export function rowTime(event: Event, now: number) {
  if (event.start === null) return '';
  if (event.start < now && campusDay(event.start).day < campusDay(now).day) return 'On now';
  return event.allDay ? 'All day' : clock(event.start);
}

/** "Today, 2:00 to 5:00 PM", "Fri, Jan 22, all day". */
export function whenText(event: Event, now: number) {
  if (event.start === null || event.end === null) return '';
  const day = dayHeading(event, now);
  if (event.allDay) return `${day}, all day`;
  const from = clock(event.start);
  const to = clock(event.end);
  const sameHalf = from.slice(-2) === to.slice(-2);
  return `${day}, ${sameHalf ? from.slice(0, -3) : from} to ${to}`;
}

/** "On now", "Starts in 40 min", or null when it isn't close. */
export function startsText(event: Event, now: number) {
  if (event.start === null || event.end === null || event.allDay) return null;
  if (event.start <= now && now < event.end) return 'On now';
  const minutes = Math.ceil((event.start - now) / MINUTE);
  if (minutes > 0 && minutes <= Settings.events.startsSoonMinutes)
    return `Starts in ${minutes} min`;
  return null;
}

// The tab's parts.

export type Chip = 'all' | 'today' | 'saved' | 'weekend' | 'inPerson';

/** Events to list for a chip, soonest first. */
export function chipEvents(
  events: Event[],
  chip: Chip,
  saved: (id: number) => boolean,
  now: number
) {
  switch (chip) {
    case 'all':
      return events;
    case 'today':
      return events.filter((event) => daysAway(event, now) === 0);
    case 'saved':
      return events.filter((event) => saved(event.id));
    case 'inPerson':
      return events.filter((event) => !event.online);
    case 'weekend': {
      // Saturday and Sunday of this week; on a Sunday, just today.
      const today = campusDay(now).weekday;
      const first = today === 0 ? 0 : 6 - today;
      const last = today === 0 ? 0 : first + 1;
      return events.filter((event) => {
        const away = daysAway(event, now);
        return away >= first && away <= last;
      });
    }
  }
}

/** The carousel: events from today to the end of the week, the one on now or next first. */
export const thisWeek = (events: Event[], now: number) =>
  events
    .filter((event) => daysAway(event, now) < Settings.events.weekDays)
    .slice(0, Settings.events.weekMost);

/** Events grouped under their day's heading, in order. */
export function byDay(events: Event[], now: number) {
  const days: { title: string; events: Event[] }[] = [];
  for (const event of events) {
    const title = dayHeading(event, now);
    const last = days.at(-1);
    if (last?.title === title) last.events.push(event);
    else days.push({ title, events: [event] });
  }
  return days;
}
