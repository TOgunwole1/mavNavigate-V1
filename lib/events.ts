export type Event = {
  id: number;
  title: string;
  /** Empty when the calendar gives none, as for online events. */
  place: string;
  /** Null when the calendar has no photo. */
  image: string | null;
  description: string;
  time: string;
  /** Null when the calendar doesn't say. That doesn't mean free. */
  price: string | null;
};

export type CalendarDate = { start: string; end: string | null; all_day: boolean };
export type CalendarEvent = {
  id: number;
  title: string;
  location_name?: string | null;
  room_number?: string | null;
  photo_url?: string | null;
  description_text?: string | null;
  ticket_cost?: string | null;
  free?: boolean;
  event_instances?: { event_instance: CalendarDate }[];
};

const HOUR = 3_600_000;

/** Campus time, wherever the phone is. */
function timeText({ start, all_day }: CalendarDate) {
  return new Date(start).toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(!all_day && { hour: 'numeric', minute: '2-digit' }),
  });
}

/** An all-day date runs to the end of its last day. Without an end, others count as an hour. */
function endOf({ start, end, all_day }: CalendarDate) {
  if (all_day) return Date.parse(end ?? start) + 24 * HOUR;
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

export function toEvent(event: CalendarEvent, now: number): Event {
  const date = nextDate(event, now);
  return {
    id: event.id,
    title: event.title.trim(),
    place: placeText(event.location_name?.trim() ?? '', event.room_number?.trim() ?? ''),
    image: event.photo_url || null,
    // The calendar leaves runs of blank lines where its page had spacing.
    description: event.description_text?.trim().replace(/\s*\n\s*\n\s*/g, '\n\n') ?? '',
    time: date ? timeText(date) : '',
    price: event.ticket_cost?.trim() || (event.free ? 'Free' : null),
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
