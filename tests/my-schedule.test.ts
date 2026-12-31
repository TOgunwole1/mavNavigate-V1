/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { Building } from '../lib/campus-model.ts';
import {
  chooseWide, classColors, classFrom, dayOf, daySpoken, dayStops, daysShown, dayText, firstDay, formFor, formProblem, fromSaved,
  questions, roomSeen, timesText, toSaved, typedTimes, whenText, type ClassForm, type MyClass,
} from '../lib/my-schedule.ts';

// Made-up classes.
const buildings: Building[] = JSON.parse(readFileSync(new URL('../data/buildings.json', import.meta.url)).toString());
const at = (name: string, room: string | null) =>
  ({ kind: 'building', building: buildings.findIndex((one) => one.name === name), room }) as const;
const clock = (h1: number, m1: number, h2: number, m2: number) => ({ start: h1 * 60 + m1, end: h2 * 60 + m2 });

const classes: MyClass[] = [
  { id: 1, course: 'MAE 1351', days: [0, 2], time: clock(13, 0, 14, 20), place: at('Woolf Hall', '210') },
  { id: 2, course: 'CSE 3318', days: [0, 2], time: clock(10, 0, 11, 20), place: at('Nedderman Hall', '100') },
  { id: 3, course: 'BIOL 1441', days: [0], time: clock(15, 0, 16, 50), place: at('Life Sciences Building', '124') },
  { id: 4, course: 'MATH 2425', days: [], time: null, place: { kind: 'online' } },
  { id: 5, course: 'HIST 1302', days: [1, 3], time: clock(14, 0, 15, 20), place: { kind: 'unread', seen: 'ZZQ 14' } },
  { id: 6, course: 'CSE 3318', days: [2], time: clock(16, 0, 17, 0), place: at('Nedderman Hall', null) },
];

test('numbers a day in order of time, with one stop for each building', () => {
  const summary = (day: number) =>
    dayStops(classes, day).map((stop) => [buildings[stop.building].name, ...stop.classes.map(({ number, room }) => `${number}:${room}`)]);
  assert.deepEqual(summary(0), [['Nedderman Hall', '1:100'], ['Woolf Hall', '2:210'], ['Life Sciences Building', '3:124']]);
  assert.deepEqual(summary(2), [['Nedderman Hall', '1:100', '3:null'], ['Woolf Hall', '2:210']]);
  assert.deepEqual(summary(1), [], 'an unread building is never shown');
});

test('a class keeps its color, and online is gray', () => {
  const colors = classColors(classes);
  assert.equal(colors.get(2), colors.get(6), 'a lab matches its lecture');
  assert.equal(new Set([1, 2, 3, 5].map((id) => colors.get(id))).size, 4);
  assert.equal(colors.get(4), 'disabled');
  const answered = classes.map((one) => (one.id === 5 ? { ...one, place: at('Trimble Hall', '14') } : one));
  assert.deepEqual(classColors(answered), colors, 'answering a question changes no color');
});

test('the days', () => {
  assert.deepEqual(daysShown(classes), [0, 1, 2, 3, 4]);
  const saturday = [...classes, { ...classes[0], id: 7, days: [5] }];
  assert.deepEqual(daysShown(saturday), [0, 1, 2, 3, 4, 5]);
  assert.equal(firstDay(classes, 5), 0);
  assert.equal(firstDay(saturday, 5), 5);
  assert.equal(firstDay(classes, 3), 3);
  assert.equal(dayOf(new Date(2026, 11, 30)), 2, 'a Wednesday');
  assert.equal(dayOf(new Date(2027, 0, 3)), 6, 'a Sunday');
});

test('says when the map leaves a class out', () => {
  assert.equal(dayText(classes, 0), '3 classes on Monday');
  assert.equal(dayText(classes, 4), 'No classes on Friday');
  assert.equal(dayText(classes, 1), '1 class on Tuesday, not on the map');
  const more = [...classes, { ...classes[4], id: 7, days: [0, 1] }];
  assert.equal(dayText(more, 0), '4 classes on Monday, 1 not on the map');
  assert.equal(dayText(more, 1), '2 classes on Tuesday, none on the map');
  assert.equal(
    daySpoken(classes, 2, (id) => buildings[id].name),
    '3 classes on Wednesday. 1: CSE 3318, 10:00 AM, Nedderman Hall, room 100. 2: MAE 1351, 1:00 PM, Woolf Hall, room 210. 3: CSE 3318, 4:00 PM, Nedderman Hall'
  );
});

test('writes times', () => {
  assert.equal(timesText(clock(10, 0, 11, 20)), '10:00 – 11:20 AM');
  assert.equal(timesText(clock(11, 0, 12, 20)), '11:00 AM – 12:20 PM');
  assert.equal(whenText(classes[0]), 'Mon, Wed · 1:00 – 2:20 PM');
  assert.equal(whenText(classes[3]), '');
});

test('asks about every class that was not read whole', () => {
  assert.deepEqual(questions(classes).map(({ one, missing }) => [one.id, missing]), [[5, ['building']]]);
  assert.equal(roomSeen({ kind: 'unread', seen: 'ZZQ 14' }), '14');
  assert.equal(roomSeen({ kind: 'unread', seen: 'ZZQ14' }), null);
  assert.equal(roomSeen({ kind: 'unread', seen: null }), null);
});

test('no class marker is ever left out: those without space get small', () => {
  const box = (x: number, width: number) => ({ x, y: 0, width, height: 40 });
  assert.deepEqual(chooseWide([box(0, 120), box(100, 120), box(400, 120)], [box(0, 44), box(100, 44), box(400, 44)]), [true, false, true]);
});

const form = (start: string, end: string, more: Partial<ClassForm> = {}): ClassForm => ({
  ...formFor(null), course: 'CSE 3318', days: [2, 0], start: { text: start, half: null }, end: { text: end, half: null }, ...more,
});

test('reads typed times', () => {
  const times = (start: string, end: string) => Object.values(typedTimes(form(start, end)));
  const range = (...of: Parameters<typeof clock>) => Object.values(clock(...of));
  assert.deepEqual(times('10:00', '11:20'), range(10, 0, 11, 20));
  assert.deepEqual(times('1000', '1120'), range(10, 0, 11, 20));
  assert.deepEqual(times('930', '10:50'), range(9, 30, 10, 50));
  assert.deepEqual(times('11', '12.20'), range(11, 0, 12, 20));
  assert.deepEqual(times('1', '2:20'), range(13, 0, 14, 20));
  assert.deepEqual(times('5:30', '6:50'), range(17, 30, 18, 50));
  assert.deepEqual(times('13:00', '14:20'), range(13, 0, 14, 20));
  assert.deepEqual(times('7:00 pm', '9:50pm'), range(19, 0, 21, 50));
  assert.deepEqual(times('7:00 pm', '9:50'), range(19, 0, 21, 50));
  assert.deepEqual(times('10:75', 'noon'), [null, null]);
  const chosen = typedTimes({ start: { text: '7:00', half: 'PM' }, end: { text: '8:20', half: 'PM' } });
  assert.deepEqual(chosen, clock(19, 0, 20, 20));
});

test('says what a typed class still needs', () => {
  assert.equal(formProblem(form('10', '11')), null);
  assert.match(formProblem(form('10', '11', { course: ' ' }))!, /Add the class/);
  assert.match(formProblem(form('10', '11', { days: [] }))!, /days/);
  assert.match(formProblem(form('', '11'))!, /starts/);
  assert.match(formProblem(form('10', ''))!, /ends/);
  assert.match(formProblem(form('2:00 pm', '1:00 pm'))!, /after/);
  assert.equal(formProblem(form('', '', { online: true, days: [] })), null);
  assert.match(formProblem(form('10', '', { online: true }))!, /ends/);
});

test('a class survives being opened and saved', () => {
  for (const { id, ...one } of classes) assert.deepEqual(classFrom(formFor({ id, ...one })), one);
  assert.deepEqual(classFrom(form('10', '11:20')), {
    course: 'CSE 3318', days: [0, 2], time: clock(10, 0, 11, 20), place: { kind: 'unread', seen: null },
  });
});

test('is kept by building name, since a new model has new ids', () => {
  const saved = toSaved({ classes, on: true }, buildings);
  assert.deepEqual(fromSaved(saved, buildings), { classes, on: true });
  const moved = [...buildings].reverse().filter(({ name }) => name !== 'Woolf Hall');
  const later = fromSaved(saved, moved)!.classes;
  assert.deepEqual(later[0].place, { kind: 'unread', seen: null }, 'gone from the map: ask');
  assert.equal(later[1].place.kind === 'building' && moved[later[1].place.building].name, 'Nedderman Hall');
  for (const broken of [null, '', '{', '{}', '{"classes":[{}]}']) assert.equal(fromSaved(broken, buildings), null);
});
