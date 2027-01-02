import type { ColorName } from '../constants/theme.ts';
import type { Building } from './campus-model.ts';
import type { Box } from './map-labels.ts';
import { touching } from './map-labels.ts';
import { missingFrom, type ClassPlace, type FoundClass } from './schedule.ts';

/** A class on the student's own schedule. */
export type MyClass = FoundClass & { id: number };

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const shortDay = (day: number) => DAY_NAMES[day].slice(0, 3);
/** Monday is 0, as in the schedule. */
export const dayOf = (date: Date) => (date.getDay() + 6) % 7;

const SATURDAY = 5;

/** Monday to Friday, and a day of the weekend only if there is a class on it. */
export const daysShown = (classes: MyClass[]) =>
  DAY_NAMES.map((_, day) => day).filter((day) => day < SATURDAY || classes.some(({ days }) => days.includes(day)));

/** The day the map opens on: today, or Monday when today has no button. */
export const firstDay = (classes: MyClass[], today: number) => (daysShown(classes).includes(today) ? today : 0);

const hourOf = (minutes: number) => `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, '0')}`;
const halfOf = (minutes: number): Half => (minutes < 12 * 60 ? 'AM' : 'PM');
/** "10:00 AM" */
export const clockText = (minutes: number) => `${hourOf(minutes)} ${halfOf(minutes)}`;
/** "10:00 – 11:20 AM", or "11:00 AM – 12:20 PM" */
export const timesText = ({ start, end }: { start: number; end: number }) =>
  `${halfOf(start) === halfOf(end) ? hourOf(start) : clockText(start)} – ${clockText(end)}`;

/** "Mon, Wed · 10:00 – 11:20 AM". Leaves out what isn't known. */
export const whenText = ({ days, time }: FoundClass) =>
  [days.map(shortDay).join(', '), time && timesText(time)].filter(Boolean).join(' · ');

/** Each class's own color, all of which carry white. Orange comes late, since closures have it. */
const CLASS_COLORS = ['blue', 'event', 'clear', 'dangerNight', 'orangeDark', 'heading'] as const satisfies ColorName[];
export type ClassColor = (typeof CLASS_COLORS)[number] | 'disabled';

/** A lab has the same color as its lecture. What can't be on the map is gray. */
export function classColors(classes: MyClass[]): Map<number, ClassColor> {
  const placed = classes.filter(({ place }) => place.kind === 'building' || place.kind === 'unread');
  const courses = [...new Set(placed.map(({ course }) => course))];
  return new Map(
    classes.map((one) => [
      one.id,
      placed.includes(one) ? CLASS_COLORS[courses.indexOf(one.course) % CLASS_COLORS.length] : 'disabled',
    ])
  );
}

export type DayClass = {
  id: number;
  course: string;
  /** Its place in the day, from 1. */
  number: number;
  color: ClassColor;
  time: { start: number; end: number };
  room: string | null;
};
/** One building of a day, with every class in it. */
export type DayStop = { building: number; classes: DayClass[] };

export function dayStops(classes: MyClass[], day: number): DayStop[] {
  const colors = classColors(classes);
  const stops = new Map<number, DayStop>();
  classes
    .flatMap(({ id, course, days, time, place }) =>
      time && place.kind === 'building' && days.includes(day) ? [{ id, course, time, place }] : []
    )
    .sort((a, b) => a.time.start - b.time.start || a.time.end - b.time.end)
    .forEach(({ id, course, time, place: { building, room } }, index) => {
      const stop = stops.get(building) ?? { building, classes: [] };
      stop.classes.push({ id, course, number: index + 1, color: colors.get(id)!, time, room });
      stops.set(building, stop);
    });
  return [...stops.values()];
}

const counted = (many: number) => (many === 0 ? 'No classes' : many === 1 ? '1 class' : `${many} classes`);

/** "3 classes on Monday". Says so when some of them can't be shown, so the map never looks complete when it isn't. */
export function dayText(classes: MyClass[], day: number) {
  const all = classes.filter(({ days }) => days.includes(day)).length;
  const shown = dayStops(classes, day).reduce((sum, stop) => sum + stop.classes.length, 0);
  const text = `${counted(all)} on ${DAY_NAMES[day]}`;
  if (all === shown) return text;
  if (all === 1) return `${text}, not on the map`;
  return shown === 0 ? `${text}, none on the map` : `${text}, ${all - shown} not on the map`;
}

/** The whole day in words, for screen readers: the map itself says nothing to them. */
export const daySpoken = (classes: MyClass[], day: number, nameOf: (building: number) => string) =>
  [
    dayText(classes, day),
    ...dayStops(classes, day)
      .flatMap((stop) => stop.classes.map((one) => ({ ...one, building: stop.building })))
      .sort((a, b) => a.number - b.number)
      .map(
        ({ number, course, time, building, room }) =>
          `${number}: ${course}, ${clockText(time.start)}, ${nameOf(building)}${room ? `, room ${room}` : ''}`
      ),
  ].join('. ');

/** The classes that need an answer, and what is missing from each. */
export const questions = (classes: MyClass[]) =>
  classes.flatMap((one) => {
    const missing = missingFrom(one);
    return missing.length > 0 ? [{ one, missing }] : [];
  });

/** What stands after the building's code: "ZZQ 14" is room 14, whichever building it is. */
export const roomSeen = (place: ClassPlace) =>
  (place.kind === 'unread' && /\s([A-Z]?\d{1,4}[A-Z]?)$/.exec(place.seen ?? '')?.[1]) || null;

/**
 * Which markers have space for the time and the room. The others show only their numbers, so that no
 * class is ever hidden. Both lists are in order of the day.
 */
export function chooseWide(wide: Box[], narrow: Box[]): boolean[] {
  const now = [...narrow];
  return wide.map((box, index) => {
    const fits = now.every((other, i) => i === index || !touching(box, other, 0));
    if (fits) now[index] = box;
    return fits;
  });
}

// Typing a class.

export type Half = 'AM' | 'PM';
/** `half` is null until the student picks one. */
export type TypedTime = { text: string; half: Half | null };
export type ClassForm = {
  /** Null for a new class. */
  id: number | null;
  course: string;
  days: number[];
  start: TypedTime;
  end: TypedTime;
  online: boolean;
  place: ClassPlace;
  room: string;
};

const UNKNOWN: ClassPlace = { kind: 'unread', seen: null };

export function formFor(one: MyClass | null): ClassForm {
  const typed = (minutes: number | undefined): TypedTime =>
    minutes === undefined ? { text: '', half: null } : { text: hourOf(minutes), half: halfOf(minutes) };
  const place = one?.place ?? UNKNOWN;
  return {
    id: one?.id ?? null,
    course: one?.course ?? '',
    days: one?.days ?? [],
    start: typed(one?.time?.start),
    end: typed(one?.time?.end),
    online: place.kind === 'online',
    place: place.kind === 'online' ? UNKNOWN : place,
    room: (place.kind === 'building' ? place.room : roomSeen(place)) ?? '',
  };
}

/** "10", "1020", "10:20" and "10:20 am". Without AM or PM, `guess` decides, and the screen shows it. */
function readClock({ text, half }: TypedTime, guess: (hour: number, minute: number) => Half): number | null {
  const match = /^(\d{1,2})\s*[:.]?\s*(\d{2})?\s*(?:([ap])\.?\s*(?:m\.?)?)?$/i.exec(text.trim());
  if (!match) return null;
  const [hour, minute] = [Number(match[1]), Number(match[2] ?? 0)];
  if (minute > 59 || hour > 23) return null;
  if (hour > 12 || (hour === 0 && match[2])) return hour * 60 + minute;
  if (hour === 0) return null;
  const chosen = match[3] ? (match[3].toLowerCase() === 'a' ? 'AM' : 'PM') : (half ?? guess(hour, minute));
  return ((hour % 12) + (chosen === 'PM' ? 12 : 0)) * 60 + minute;
}

/** Classes start from 7 AM to 6 PM. */
const usualHalf = (hour: number): Half => (hour >= 7 && hour < 12 ? 'AM' : 'PM');

export function typedTimes({ start, end }: Pick<ClassForm, 'start' | 'end'>) {
  const from = readClock(start, usualHalf);
  const to = readClock(end, (hour, minute) =>
    // The first one after the start.
    from !== null && (hour % 12) * 60 + minute > from ? 'AM' : 'PM'
  );
  return { start: from, end: to };
}

/** What to show on an AM and PM button: the choice, or the guess, or null while there is no time. */
export const halfShown = (minutes: number | null, { half }: TypedTime) => (minutes === null ? half : halfOf(minutes));

/** Why the class can't be saved yet, or null. A building may wait: the next screen asks for it. */
export function formProblem(form: ClassForm): string | null {
  const { start, end } = typedTimes(form);
  const noTimes = form.start.text.trim() === '' && form.end.text.trim() === '';
  if (form.course.trim() === '') return 'Add the class, such as CSE 1310';
  // An online class may have no days and no times.
  if (form.online && noTimes) return null;
  if (form.days.length === 0 && !form.online) return 'Choose the days';
  if (start === null) return 'Add when it starts, such as 10:00';
  if (end === null) return 'Add when it ends, such as 11:20';
  if (end <= start) return 'It has to end after it starts';
  return null;
}

/** The class as typed. Only for a form with no problem. */
export function classFrom(form: ClassForm): FoundClass {
  const { start, end } = typedTimes(form);
  const room = form.room.trim() || null;
  return {
    course: form.course.trim(),
    days: [...form.days].sort(),
    time: start !== null && end !== null ? { start, end } : null,
    place: form.online ? { kind: 'online' } : form.place.kind === 'building' ? { ...form.place, room } : form.place,
  };
}

// Keeping it on the phone.

export type Schedule = { classes: MyClass[]; on: boolean };

/** Buildings are kept by name: their ids change whenever the campus model does. */
export const toSaved = ({ classes, on }: Schedule, buildings: Building[]) =>
  JSON.stringify({
    on,
    classes: classes.map(({ id, course, days, time, place }) => ({
      id,
      course,
      days,
      time,
      place: place.kind === 'building' ? { ...place, building: buildings[place.building].name } : place,
    })),
  });

type SavedPlace = Exclude<ClassPlace, { kind: 'building' }> | { kind: 'building'; building: string; room: string | null };

/** Asks again about a building that is no longer on the map. Null for anything it can't read. */
export function fromSaved(text: string | null, buildings: Building[]): Schedule | null {
  if (!text) return null;
  try {
    const { on, classes } = JSON.parse(text) as { on: boolean; classes: (Omit<MyClass, 'place'> & { place: SavedPlace })[] };
    return {
      on: on === true,
      classes: classes.map(({ id, course, days, time, place }) => {
        const saved = { id, course, days: [...days], time: time && { start: time.start, end: time.end } };
        if (place.kind !== 'building') return { ...saved, place };
        const building = buildings.findIndex(({ name, generic }) => !generic && name === place.building);
        return { ...saved, place: building < 0 ? UNKNOWN : { kind: 'building', building, room: place.room } };
      }),
    };
  } catch {
    return null;
  }
}
