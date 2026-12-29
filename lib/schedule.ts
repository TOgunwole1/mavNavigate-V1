import type { Building } from './campus-model.ts';

/** A piece of text read off the file, and where it was. y grows downward. Any unit, but one for all. */
export type ReadText = { text: string; x: number; y: number; width: number; height: number; page?: number };

/** Where a class meets. "unread" means the student must be asked: never guess a building. */
export type ClassPlace =
  | { kind: 'building'; building: number; room: string | null }
  | { kind: 'online' }
  | { kind: 'not set' }
  | { kind: 'unread'; seen: string | null };

/** One class at one time. A lab, or another time on another day, is one more of these. */
export type FoundClass = {
  /** "CSE 3318" */
  course: string;
  /** Monday is 0. Empty if none was found. */
  days: number[];
  /** Minutes after midnight, or null if none was found. */
  time: { start: number; end: number } | null;
  place: ClassPlace;
};

type Details = Record<string, { searchAliases?: string[] }>;
type Word = { text: string; x: number; right: number; y: number; middle: number; height: number };
/** Words side by side, with only the usual space between them. */
type Cell = { text: string; x: number; right: number; y: number; middle: number; height: number };

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const LETTERS: Record<string, number> = { m: 0, t: 1, tu: 1, w: 2, r: 3, th: 3, f: 4, sa: 5, su: 6 };
const EARLIEST = 6 * 60;
/** "TBA" may be about the time or the teacher, so any other answer beats it. */
const SURE = { building: 3, online: 2, unread: 1, 'not set': 0 } as const;

/** Text readers mix these up, so a number may hold letters. */
const digits = (text: string) =>
  text.replace(/[oq]/gi, '0').replace(/[il|]/gi, '1').replace(/s/gi, '5').replace(/b/gi, '8');
/** The same for a name or a code: "5H" and "SH" become one. */
const look = (text: string) =>
  digits(
    text
      .toUpperCase()
      .replace(/&/g, ' AND ')
      .replace(/['’.]/g, '')
      .replace(/[^A-Z0-9+|]+/g, ' ')
      .trim()
  );

const DIGIT = '[0-9OQILSB|]';
const COURSE = new RegExp(`^([A-Z]{2,5})(?:\\s*-\\s*|\\s*)([1-9ILSB|]${DIGIT}{3})(?![A-Z0-9])(.*)$`);
const CLOCK = `(${DIGIT}{1,2})\\s*[:.]\\s*(${DIGIT}{2})\\s*([ap])?\\.?\\s*(?:m\\b\\.?)?`;
const TIMES = new RegExp(`(?<![0-9:.])${CLOCK}\\s*(?:-|–|—|to)\\s*${CLOCK}`, 'i');
const ONLINE = /\bon-?\s?line\b|\binternet\b|^(web|remote|virtual)( (class|course|room))?$/i;
/** Capital letters before a number that aren't a course: above all, a student ID. */
const NOT_A_SUBJECT = /^(ID|UTAID|ROOM|RM|BLDG|PAGE|TERM|YEAR|FALL|JAN|FEB|MAR|APR|MAY|JUN|JUNE|JUL|JULY|AUG|SEP|SEPT|OCT|NOV|DEC|MARCH|APRIL)$/;
const NOT_SET = /\b(tba|tbd|to be (announced|arranged|determined)|arranged|no room)\b/i;

/** Finds a class time, "1:00PM - 2:20PM" or "13:00 to 14:20". */
export function readTimes(text: string): { start: number; end: number; at: number; length: number } | null {
  const match = TIMES.exec(text);
  if (!match) return null;
  const [, h1, m1, half1, h2, m2, half2] = match;
  const minutes = (hour: string, minute: string, half?: string) => {
    const [h, m] = [Number(digits(hour)), Number(digits(minute))];
    if (m > 59 || h > (half ? 12 : 23) || (half && h === 0)) return NaN;
    return (half ? (h % 12) + (half.toLowerCase() === 'p' ? 12 : 0) : h) * 60 + m;
  };
  const end = minutes(h2, m2, half2 ?? half1);
  let start = minutes(h1, m1, half1 ?? half2);
  // "11:00 - 12:20PM" starts in the morning.
  if (!half1 && half2 && start >= end) start -= 12 * 60;
  if (!(start >= EARLIEST && end > start)) return null;
  return { start, end, at: match.index, length: match[0].length };
}

/** "MoWe", "TuTh", "MWF", "Mon, Wed" and "Monday Wednesday". Null if it holds anything else. */
export function readDays(text: string): number[] | null {
  const found = new Set<number>();
  const words = text.replace(/\bdays?\b:?/i, '').split(/[\s,/&]+|\band\b/).filter(Boolean);
  for (const word of words) {
    const plain = word.replace(/[.:]$/, '').toLowerCase();
    const named = plain.length >= 3 ? DAYS.findIndex((day) => day.startsWith(plain) || plain === `${day.slice(0, 4)}s`) : -1;
    if (named >= 0) {
      found.add(named);
      continue;
    }
    // Two letters each first, since "MoTh" isn't Monday, "o" and so on.
    const pairs = /^(mo|tu|we|th|fr|sa|su)+$/.test(plain) ? plain.match(/../g)! : null;
    const singles = /^(th|tu|sa|su|[mtwrf])+$/.test(plain) ? plain.match(/th|tu|sa|su|[mtwrf]/g)! : null;
    if (pairs) for (const pair of pairs) found.add(DAYS.findIndex((day) => day.startsWith(pair)));
    else if (singles && word === (word.toUpperCase().includes('TH') ? word : word.toUpperCase()))
      for (const letter of singles) found.add(LETTERS[letter]);
    else return null;
  }
  return found.size > 0 ? [...found].sort() : null;
}

/** The days right before a time, whatever comes before them: "CSE 3318 001 MoWe". */
function daysBefore(text: string): number[] | null {
  const words = text.replace(/\btimes?\b:?/i, '').split(/\s+/).filter(Boolean);
  let days: number[] | null = null;
  for (let from = words.length - 1; from >= 0; from--) {
    const more = readDays(words.slice(from).join(' '));
    if (!more) break;
    days = more;
  }
  return days;
}

/** Reads a place such as "NH 100" or "Nedderman Hall 100". Null if the text isn't one. */
export function createPlaceReader(buildings: Building[], details: Details) {
  const names = new Map<string, number | null>();
  const codes = new Set<string>();
  for (const building of buildings) {
    if (building.generic) continue;
    const all = [building.name, building.abbr, ...(details[building.name]?.searchAliases ?? [])];
    for (const name of new Set(all.filter((one) => one !== undefined).map(look))) {
      // Two buildings that a text reader can't tell apart: ask.
      names.set(name, names.has(name) && names.get(name) !== building.id ? null : building.id);
    }
    if (building.abbr) codes.add(building.abbr);
  }
  const longestFirst = [...names].sort(([a], [b]) => b.length - a.length);

  const read = (text: string): ClassPlace | null => {
    const plain = text.replace(/^\s*(room|location|where|bldg|building)\s*:\s*/i, '').trim();
    if (plain === '') return null;
    if (ONLINE.test(plain)) return { kind: 'online' };
    if (NOT_SET.test(plain)) return { kind: 'not set' };
    const seen = look(plain);
    for (const [name, building] of longestFirst) {
      if (seen !== name && !seen.startsWith(`${name} `)) continue;
      const rest = seen.slice(name.length).replace(/^ (R00M|RM) /, ' ').trim();
      // Anything but a room after it means the name goes on, so this may be another building.
      if (rest !== '' && !/^[A-Z]?\d{1,4}[A-Z0-9]?$/.test(rest)) return { kind: 'unread', seen: null };
      if (building === null) return { kind: 'unread', seen: plain };
      return { kind: 'building', building, room: rest === '' ? null : roomIn(plain) };
    }
    // Only what looks like a code and a room is shown back, so a teacher's name never is.
    return /^[A-Z]{2,6}\s?-?\s?[A-Z]?\d{1,4}[A-Z]?$/.test(plain) ? { kind: 'unread', seen: plain } : null;
  };
  return { read, isCode: (text: string) => codes.has(text) };
}

/** The last word, as printed: "1O5" is 105, and "212A" keeps its letter. */
function roomIn(text: string) {
  const [, first, middle, last] = /([A-Z]?)([0-9OQILSB|]*?)([A-Z0-9|]?)$/i.exec(text.split(/[\s-]+/).at(-1)!)!;
  const number = digits(middle);
  return `${/\d/.test(digits(first)) && number === '' ? digits(first) : first}${number}${last}`.toUpperCase();
}

const byPlace = (a: { y: number; x: number }, b: { y: number; x: number }) => a.y - b.y || a.x - b.x;

/** A reader may give a whole line as one piece, so cut it into words. */
function wordsOf(texts: ReadText[]): Word[] {
  // Later pages go below earlier ones.
  const pages = [...new Set(texts.map(({ page = 0 }) => page))].sort((a, b) => a - b);
  const tall = Math.max(0, ...texts.map(({ y, height }) => y + height)) * 1.1;
  return texts.flatMap(({ text, x, y, width, height, page = 0 }) => {
    const top = y + pages.indexOf(page) * tall;
    const letter = width / Math.max(1, text.length);
    return [...text.matchAll(/\S+/g)].map((match) => ({
      text: match[0],
      x: x + match.index * letter,
      right: x + (match.index + match[0].length) * letter,
      y: top,
      middle: top + height / 2,
      height,
    }));
  });
}

/** Puts words into lines, and each line into cells at the wide gaps. */
function linesOf(words: Word[]): Cell[][] {
  const lines: Word[][] = [];
  for (const word of [...words].sort((a, b) => a.middle - b.middle)) {
    const line = lines.at(-1);
    const last = line?.at(-1);
    if (line && last && word.middle - last.middle < Math.min(word.height, last.height) * 0.5) line.push(word);
    else lines.push([word]);
  }
  return lines.map((line) => {
    const cells: Cell[] = [];
    for (const word of line.sort((a, b) => a.x - b.x)) {
      const cell = cells.at(-1);
      if (cell && word.x - cell.right < word.height * 0.9) {
        cell.text += ` ${word.text}`;
        cell.right = word.right;
      } else cells.push({ ...word });
    }
    return cells;
  });
}

/** Joins the lines of one table cell: what stands under it, with no wider gap than between lines. */
function joinDown(lines: Cell[][]): (Cell & { parts: string[] })[] {
  const joined: (Cell & { parts: string[]; bottom: number })[] = [];
  for (const cell of lines.flat().sort(byPlace)) {
    const above = joined.find(
      (one) =>
        cell.x < one.right &&
        cell.right > one.x &&
        cell.y - one.bottom < cell.height * 0.9 &&
        cell.middle - one.bottom > 0
    );
    if (above) {
      above.parts.push(cell.text);
      above.text += ` ${cell.text}`;
      above.x = Math.min(above.x, cell.x);
      above.right = Math.max(above.right, cell.right);
      above.bottom = cell.y + cell.height;
    } else joined.push({ ...cell, parts: [cell.text], bottom: cell.y + cell.height });
  }
  return joined;
}

/** Finds the classes in the words of a schedule, as a list or as a week with a column for each day. */
export function createClassFinder(buildings: Building[], details: Details) {
  const { read: readPlace, isCode } = createPlaceReader(buildings, details);

  const courseIn = (text: string) => {
    const match = COURSE.exec(text);
    if (!match) return null;
    const [, subject, number, rest] = match;
    if (NOT_A_SUBJECT.test(subject)) return null;
    // "FA 2102" is a room, but "ARCH 1301 - 001" is a class.
    if (isCode(subject) && !/^\s*-/.test(rest)) return null;
    return `${subject} ${digits(number)}`;
  };

  /** Every line of a cell, then neighbors together, since a name and its room may be on two lines. */
  const placeIn = (parts: string[]): ClassPlace | null => {
    let best: ClassPlace | null = null;
    for (let from = 0; from < parts.length; from++) {
      for (let to = parts.length; to > from; to--) {
        const place = readPlace(parts.slice(from, to).join(' '));
        if (place && (!best || SURE[place.kind] > SURE[best.kind])) best = place;
      }
    }
    return best;
  };

  /** One meeting, from the cells that belong to it. */
  const meeting = (course: string, cells: { text: string; parts: string[] }[], days: number[] | null): FoundClass => {
    let time: FoundClass['time'] = null;
    let place: ClassPlace | null = null;
    for (const { text, parts } of cells) {
      const times: ReturnType<typeof readTimes> = time ? null : readTimes(text);
      if (times) {
        time = { start: times.start, end: times.end };
        days ??= daysBefore(text.slice(0, times.at));
        // In a week's box, the place comes after the time.
        const after = text.slice(times.at + times.length).trim();
        if (after) place ??= placeIn([after, ...parts.slice(1)]);
        continue;
      }
      days ??= readDays(text);
      const found = placeIn(parts);
      if (found && (!place || SURE[found.kind] > SURE[place.kind])) place = found;
    }
    return { course, days: days ?? [], time, place: place ?? { kind: 'unread', seen: null } };
  };

  const inList = (words: Word[]): FoundClass[] => {
    const lines = linesOf(words);
    const starts = lines.flatMap((line, index) => {
      const course = courseIn(line[0].text) ?? null;
      return course ? [{ course, index }] : [];
    });
    return starts.flatMap(({ course, index }, n) => {
      const block = lines.slice(index, starts[n + 1]?.index);
      // A time may go on in the next line, so look at each line with the one under it.
      const at = block.flatMap((line, row) => {
        const under = block[row + 1] ?? [];
        const has = line.some((cell) => {
          const below = under.find((one) => one.x < cell.right && one.right > cell.x);
          return readTimes(cell.text) || (/[:.]\s*\d\d.*(-|to)\s*$/.test(cell.text) && readTimes(`${cell.text} ${below?.text ?? ''}`));
        });
        return has ? [row] : [];
      });
      if (at.length === 0) return [meeting(course, joinDown(block.slice(1)), null)];
      return at.map((row, m) => {
        // Days on their own line stand just above the time.
        const above = row > 0 && !at.includes(row - 1) && block[row - 1].some((cell) => readDays(cell.text)) ? 1 : 0;
        const next = at[m + 1];
        const nextAbove = next && next - 1 > row && block[next - 1].some((cell) => readDays(cell.text)) ? 1 : 0;
        return meeting(course, joinDown(block.slice(row - above, next && next - nextAbove)), null);
      });
    });
  };

  const inWeek = (words: Word[], heads: { day: number; middle: number; y: number }[]): FoundClass[] => {
    const wide = Math.min(...heads.slice(1).map((head, i) => head.middle - heads[i].middle));
    const found = heads.flatMap(({ day, middle, y }) => {
      const column = words.filter(
        (word) => word.y > y && (word.x + word.right) / 2 > middle - wide / 2 && (word.x + word.right) / 2 < middle + wide / 2
      );
      const lines = linesOf(column).map((line) => ({ ...line[0], text: line.map((cell) => cell.text).join(' ') }));
      const starts = lines.flatMap((line, index) => {
        const course = courseIn(line.text);
        return course ? [{ course, index }] : [];
      });
      return starts.map(({ course, index }, n) => {
        const parts = lines.slice(index + 1, starts[n + 1]?.index).map((line) => line.text);
        // Its time, from the line it starts on, and what follows.
        const at = parts.findIndex((_, i) => readTimes(parts.slice(i, i + 2).join(' ')));
        if (at < 0) return meeting(course, [{ text: parts.join(' '), parts }], [day]);
        const whole = parts.slice(at).join(' ');
        const times = readTimes(whole)!;
        const lineOne = parts[at].length >= times.at + times.length ? 1 : 2;
        const rest = whole.slice(times.at + times.length).trim();
        const after = parts.slice(at + lineOne);
        const left = rest.slice(0, rest.length - after.join(' ').length).trim();
        const cells = [{ text: whole.slice(times.at, times.at + times.length), parts: [] }];
        const places = [left, ...after].filter(Boolean);
        return meeting(course, places.length ? [...cells, { text: places.join(' '), parts: places }] : cells, [day]);
      });
    });
    return merge(found);
  };

  return (texts: ReadText[]): FoundClass[] => {
    const words = wordsOf(texts);
    const heads = weekHeads(words);
    return heads ? inWeek(words, heads) : merge(inList(words));
  };
}

/** The days across the top of a week, or null for a list. */
function weekHeads(words: Word[]) {
  for (const line of linesOf(words)) {
    const heads = line.flatMap((cell) => {
      const first = cell.text.split(/[\s,]/)[0].toLowerCase();
      const day = first.length < 3 ? -1 : DAYS.findIndex((name) => name.startsWith(first));
      return day < 0 ? [] : [{ day, middle: (cell.x + cell.right) / 2, y: cell.y }];
    });
    if (new Set(heads.map(({ day }) => day)).size >= 4) return heads;
  }
  return null;
}

/** The same class at the same time and place on more days is one. */
function merge(classes: FoundClass[]): FoundClass[] {
  const merged = new Map<string, FoundClass>();
  for (const one of classes) {
    const key = JSON.stringify([one.course, one.time, one.place]);
    const same = merged.get(key);
    if (same) same.days = [...new Set([...same.days, ...one.days])].sort();
    else merged.set(key, { ...one });
  }
  return [...merged.values()];
}

/** What the student must fill in before this class can go on the map. */
export function missingFrom({ days, time, place }: FoundClass): ('days' | 'time' | 'building')[] {
  // An online class may have no time, and one that isn't scheduled yet has nothing to ask about.
  if (place.kind === 'online' || (place.kind === 'not set' && !time)) return [];
  return [
    ...(days.length === 0 ? (['days'] as const) : []),
    ...(time ? [] : (['time'] as const)),
    ...(place.kind === 'unread' ? (['building'] as const) : []),
  ];
}
