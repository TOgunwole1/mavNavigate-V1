/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { Building } from '../lib/campus-model.ts';
import { createClassFinder, createPlaceReader, missingFrom, readDays, readTimes, type ReadText } from '../lib/schedule.ts';

// Made-up classes. The layouts are what student systems usually print, not yet checked against a real
// UTA schedule: see revamp/16-schedule-import.md.
const read = (path: string) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url)).toString());
const buildings: Building[] = read('data/buildings.json');
const { buildings: details } = read('data/building-departments.json');
const find = createClassFinder(buildings, details);
const place = createPlaceReader(buildings, details);

const id = (name: string) => buildings.find((building) => building.name === name)!.id;
const at = (name: string, room: string | null) => ({ kind: 'building', building: id(name), room }) as const;
const clock = (h1: number, m1: number, h2: number, m2: number) => ({ start: h1 * 60 + m1, end: h2 * 60 + m2 });

const LETTER = 6;
const HIGH = 12;
/** Text at a column and a line, 16 points apart. */
const put = (text: string, x: number, line: number, page?: number): ReadText => ({
  text, x, y: line * 16, width: text.length * LETTER, height: HIGH, page,
});
/** A table row: [column, text] pairs. */
const row = (line: number, ...cells: [number, string][]) => cells.map(([x, text]) => put(text, x, line));

test('reads class times', () => {
  const times = (text: string) => {
    const found = readTimes(text);
    return found && [found.start, found.end];
  };
  const range = (...of: Parameters<typeof clock>) => Object.values(clock(...of));
  assert.deepEqual(times('MoWe 1:00PM - 2:20PM'), range(13, 0, 14, 20));
  assert.deepEqual(times('11:00 - 12:20 PM'), range(11, 0, 12, 20));
  assert.deepEqual(times('1:00 - 2:20 pm'), range(13, 0, 14, 20));
  assert.deepEqual(times('13:00 to 14:20'), range(13, 0, 14, 20));
  assert.deepEqual(times('l:OOPM - 2:2OPM'), range(13, 0, 14, 20));
  assert.deepEqual(times('9.30 a.m. – 10.50 a.m.'), range(9, 30, 10, 50));
  assert.equal(times('1:00 - 2:20'), null, 'morning or afternoon is not known');
  assert.equal(times('01/20/2027 - 05/04/2027'), null);
  assert.equal(times('2:20PM - 1:00PM'), null);
  assert.equal(times('1:75PM - 2:90PM'), null);
});

test('reads days', () => {
  assert.deepEqual(readDays('MoWe'), [0, 2]);
  assert.deepEqual(readDays('TuTh'), [1, 3]);
  assert.deepEqual(readDays('MWF'), [0, 2, 4]);
  assert.deepEqual(readDays('TR'), [1, 3]);
  assert.deepEqual(readDays('TTh'), [1, 3]);
  assert.deepEqual(readDays('Mon, Wed'), [0, 2]);
  assert.deepEqual(readDays('Days: Tuesday Thursday'), [1, 3]);
  assert.deepEqual(readDays('Fr'), [4]);
  for (const text of ['', 'Matt', 'Lecture', 'TBA', 'Mo Farah', '001']) assert.equal(readDays(text), null, text);
});

test('reads a building and a room', () => {
  assert.deepEqual(place.read('NH 100'), at('Nedderman Hall', '100'));
  assert.deepEqual(place.read('Nedderman Hall 100'), at('Nedderman Hall', '100'));
  assert.deepEqual(place.read('Room: PKH 1O5'), at('Pickard Hall', '105'));
  assert.deepEqual(place.read('5H 212A'), at('Science Hall', '212A'));
  assert.deepEqual(place.read('LSB 124'), at('Life Sciences Building', '124'));
  assert.deepEqual(place.read('Chemistry and Physics Building 303'), at('Chemistry & Physics Building', '303'));
  assert.deepEqual(place.read('Trimble Hall'), at('Trimble Hall', null));
  assert.deepEqual(place.read('Online'), { kind: 'online' });
  assert.deepEqual(place.read('TBA'), { kind: 'not set' });
});

test('every named building is read by its name and by its code', () => {
  for (const building of buildings.filter(({ generic }) => !generic)) {
    for (const name of [building.name, building.abbr]) {
      if (name) assert.deepEqual(place.read(`${name} 210`), at(building.name, '210'), name);
    }
  }
});

test('never guesses a building', () => {
  assert.deepEqual(place.read('ZZQ 100'), { kind: 'unread', seen: 'ZZQ 100' });
  assert.equal(place.read('Academic Building')?.kind ?? 'unread', 'unread', 'A or B?');
  assert.notEqual(place.read('Engineering Research 100')?.kind, 'building');
  assert.notEqual(place.read('Texas Hall Annex 100')?.kind, 'building');
});

test('a teacher is never taken for a place, or shown back', () => {
  for (const text of ['Jordan Example', 'Dr. T. Hall', 'Sam Woolf', 'Web Example', 'Staff']) assert.equal(place.read(text), null, text);
});

const list = [
  put('Jordan Example   ID 1001234567', 10, 0),
  put('CSE 3318 - ALGORITHMS & DATA STRUCTURES', 10, 2),
  ...row(3, [10, 'Class Nbr'], [90, 'Section'], [160, 'Component'], [250, 'Days & Times'], [420, 'Room'], [560, 'Instructor']),
  ...row(4, [10, '24051'], [90, '001'], [160, 'Lecture'], [250, 'MoWe 1:00PM - 2:20PM'], [420, 'NH 100'], [560, 'Pat Hall']),
  ...row(6, [10, '24052'], [90, '101'], [160, 'Laboratory'], [250, 'Fr 9:00AM - 10:50AM'], [420, 'ERB 124'], [560, 'Staff']),
  put('ARCH 1301 - DESIGN AND SOCIETY', 10, 8),
  ...row(9, [10, '20011'], [90, '002'], [160, 'Lecture'], [250, 'TuTh 11:00AM -'], [420, 'Fine Arts'], [560, 'Robin']),
  ...row(10, [250, '12:20PM'], [420, 'Building 2102'], [560, 'Woolf']),
  put('ENGL 1301 - RHETORIC AND COMPOSITION I', 10, 12),
  ...row(13, [10, '21111'], [90, '700'], [160, 'Lecture'], [250, 'TBA'], [420, 'Online'], [560, 'Staff']),
  put('HIST 1302 - HISTORY OF THE UNITED STATES', 10, 15),
  ...row(16, [10, '22222'], [90, '004'], [160, 'Lecture'], [250, 'TuTh 2:00PM - 3:20PM'], [420, 'ZZQ 14'], [560, 'Staff']),
  put('MATH 2425 - CALCULUS II', 10, 18),
  ...row(19, [10, '23333'], [90, '005'], [160, 'Lecture'], [250, 'MoWeFr 8:00AM - 8:50AM'], [420, 'TBA'], [560, 'Staff']),
];
const fromList = [
  { course: 'CSE 3318', days: [0, 2], time: clock(13, 0, 14, 20), place: at('Nedderman Hall', '100') },
  { course: 'CSE 3318', days: [4], time: clock(9, 0, 10, 50), place: at('Engineering Research Building', '124') },
  { course: 'ARCH 1301', days: [1, 3], time: clock(11, 0, 12, 20), place: at('Fine Arts Building', '2102') },
  { course: 'ENGL 1301', days: [], time: null, place: { kind: 'online' } },
  { course: 'HIST 1302', days: [1, 3], time: clock(14, 0, 15, 20), place: { kind: 'unread', seen: 'ZZQ 14' } },
  { course: 'MATH 2425', days: [0, 2, 4], time: clock(8, 0, 8, 50), place: { kind: 'not set' } },
];

test('finds the classes in a list', () => {
  assert.deepEqual(find(list), fromList);
  assert.deepEqual(find([...list].reverse()), fromList, 'in any order');
  assert.deepEqual(find(list.map((one) => ({ ...one, y: one.y + ((one.x * 7) % 5) - 2 }))), fromList, 'a little crooked');
  assert.deepEqual(find(list.map((one) => ({ ...one, x: one.x / 700, width: one.width / 700, y: one.y / 700, height: one.height / 700 }))), fromList, 'in shares of the page');
});

/** What the native reader returns: each word on its own, as tall as its line's tallest, in pixels. */
const asRead = (texts: ReadText[]): ReadText[] =>
  texts.flatMap((one) =>
    [...one.text.matchAll(/\S+/g)].map((word) => ({
      text: word[0],
      x: (one.x + word.index * LETTER) * 3 + 1,
      y: one.y * 3 + (word.index % 2),
      width: word[0].length * LETTER * 3 - 2,
      height: HIGH * 3,
      page: 0,
    }))
  );

test('finds the same classes in single words, as the phone reads them', () => {
  assert.deepEqual(find(asRead(list)), fromList);
});

test('nothing it finds holds a name or a student ID', () => {
  assert.doesNotMatch(JSON.stringify(find(list)), /Jordan|1001234567|Pat|Robin|Woolf/);
});

test('a list over two pages', () => {
  const pages = list.map((one) => (one.y >= 12 * 16 ? { ...one, page: 1, y: one.y - 12 * 16 } : { ...one, page: 0 }));
  assert.deepEqual(find(pages), fromList);
});

test('a card for each class, with labels', () => {
  const cards = [
    put('CSE 3318 - 001', 10, 0),
    put('Days: Monday Wednesday', 10, 1),
    put('Times: 1:00PM to 2:20PM', 10, 2),
    put('Room: Nedderman Hall 100', 10, 3),
    put('PHYS 1443 - 003', 10, 6),
    put('Days: Tuesday Thursday', 10, 7),
    put('Times: 9:30AM to 10:50AM', 10, 8),
    put('Room: Science Hall 101', 10, 9),
  ];
  assert.deepEqual(find(cards), [
    { course: 'CSE 3318', days: [0, 2], time: clock(13, 0, 14, 20), place: at('Nedderman Hall', '100') },
    { course: 'PHYS 1443', days: [1, 3], time: clock(9, 30, 10, 50), place: at('Science Hall', '101') },
  ]);
});

test('a whole class on one line', () => {
  const lines = [put('CSE 3318 001 MoWe 1:00PM - 2:20PM NH 100', 10, 0), put('PHYS 1443 003 TuTh 9:30AM - 10:50AM SH 101', 10, 1)];
  assert.deepEqual(find(lines), [
    { course: 'CSE 3318', days: [0, 2], time: clock(13, 0, 14, 20), place: at('Nedderman Hall', '100') },
    { course: 'PHYS 1443', days: [1, 3], time: clock(9, 30, 10, 50), place: at('Science Hall', '101') },
  ]);
});

test('rooms, terms and a student ID in pieces are not courses', () => {
  assert.deepEqual(find(['ID 1001 234 567', 'FALL 2026', 'MAC 1200', 'FA 2102', 'JAN 2027'].map((text, i) => put(text, 10, i))), []);
});

test('finds the classes in a week', () => {
  const x = (day: number) => 70 + day * 130;
  const box = (day: number, line: number, ...lines: string[]) => lines.map((text, i) => put(text, x(day), line + i));
  const week = [
    put('Time', 5, 0),
    ...['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((day, i) => put(day, x(i) + 20, 0)),
    ...['Jan 25', 'Jan 26', 'Jan 27', 'Jan 28', 'Jan 29'].map((day, i) => put(day, x(i) + 20, 1)),
    put('9:00AM', 5, 3), put('10:00AM', 5, 7), put('1:00PM', 5, 13),
    ...[0, 2].flatMap((day) => box(day, 13, 'CSE 3318 - 001', 'Lecture', '1:00PM - 2:20PM', 'Nedderman Hall', '100')),
    ...[1, 3].flatMap((day) => box(day, 3, 'PHYS 1443 - 003', 'Lecture', '9:30AM -', '10:50AM', 'SH 101')),
    ...box(1, 8, 'PHYS 1443 - 103', 'Laboratory', '11:00AM - 12:50PM', 'SH 115'),
    ...box(4, 3, 'HIST 1302 - 004', 'Lecture', '9:00AM - 9:50AM', 'Hall of Nowhere 12'),
  ];
  assert.deepEqual(find(week), [
    { course: 'CSE 3318', days: [0, 2], time: clock(13, 0, 14, 20), place: at('Nedderman Hall', '100') },
    { course: 'PHYS 1443', days: [1, 3], time: clock(9, 30, 10, 50), place: at('Science Hall', '101') },
    { course: 'PHYS 1443', days: [1], time: clock(11, 0, 12, 50), place: at('Science Hall', '115') },
    { course: 'HIST 1302', days: [4], time: clock(9, 0, 9, 50), place: { kind: 'unread', seen: null } },
  ]);
});

test('asks only for what it could not read', () => {
  assert.deepEqual(find(list).map(missingFrom), [[], [], [], [], ['building'], []]);
  assert.deepEqual(missingFrom({ course: 'CSE 3318', days: [], time: null, place: { kind: 'unread', seen: null } }), ['days', 'time', 'building']);
});

test('a picture of something else has no classes', () => {
  assert.deepEqual(find([]), []);
  assert.deepEqual(find([put('Pickup volleyball on Fridays', 10, 0), put('We meet at the MAC at 5:00PM', 10, 1)]), []);
});
