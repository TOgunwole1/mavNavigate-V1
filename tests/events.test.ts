/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  byDay,
  chipEvents,
  dayHeading,
  rowTime,
  startsText,
  thisWeek,
  toEvent,
  toEvents,
  whenText,
  type CalendarDate,
  type CalendarEvent,
} from '../lib/events.ts';

const now = Date.parse('2026-12-24T16:00:00-06:00');

const date = (start: string, end: string | null = null, all_day = false): CalendarDate => ({
  start: `${start}-06:00`,
  end: end && `${end}-06:00`,
  all_day,
});
const event = (
  id: number,
  dates: CalendarDate[],
  more: Partial<CalendarEvent> = {}
): CalendarEvent => ({
  id,
  title: `Event ${id}`,
  event_instances: dates.map((event_instance) => ({ event_instance })),
  ...more,
});
const ids = (items: CalendarEvent[]) => toEvents(items, now).map(({ id }) => id);

test('events come soonest first, and one without a date comes last', () => {
  const later = event(1, [date('2026-12-30T09:00:00')]);
  const soon = event(2, [date('2026-12-25T09:00:00')]);
  assert.deepEqual(ids([event(3, []), later, soon]), [2, 1, 3]);
});

test('a repeating event shows once, at its next date', () => {
  const early = event(1, [date('2026-12-24T07:00:00', '2026-12-24T08:00:00')]);
  const next = event(1, [date('2026-12-29T07:00:00', '2026-12-29T08:00:00')]);
  const other = event(2, [date('2026-12-26T12:00:00')]);
  const events = toEvents([early, other, next], now);
  assert.deepEqual(
    events.map(({ id }) => id),
    [2, 1]
  );
  assert.equal(events[1].time, 'Tue, Dec 29, 7:00 AM');
});

test('an event that is over is left out, and one that is on now stays', () => {
  const over = event(1, [date('2026-12-24T09:00:00', '2026-12-24T15:59:00')]);
  const on = event(2, [date('2026-12-24T09:00:00', '2026-12-24T17:00:00')]);
  const noEnd = event(3, [date('2026-12-24T15:30:00')]);
  assert.deepEqual(ids([over, on, noEnd]), [2, 3]);
});

test('an all-day event lasts to the end of its last day', () => {
  const today = event(1, [date('2026-12-24T00:00:00', null, true)]);
  const days = event(2, [date('2026-12-22T00:00:00', '2026-12-24T00:00:00', true)]);
  const yesterday = event(3, [date('2026-12-23T00:00:00', null, true)]);
  assert.deepEqual(ids([today, days, yesterday]), [2, 1]);
  assert.equal(toEvent(today, now).time, 'Thu, Dec 24');
});

test('times are campus times', () => {
  const late = { start: '2026-12-31T05:30:00Z', end: null, all_day: false };
  assert.equal(toEvent(event(1, [late]), now).time, 'Wed, Dec 30, 11:30 PM');
});

test('an event opened by its link keeps its last date once it is over', () => {
  const over = event(1, [date('2026-12-02T09:00:00'), date('2026-12-01T09:00:00')]);
  assert.equal(toEvent(over, now).time, 'Wed, Dec 2, 9:00 AM');
});

test('missing details stay missing', () => {
  assert.deepEqual(toEvent({ id: 1, title: ' Fair ', location_name: null }, now), {
    id: 1,
    title: 'Fair',
    place: '',
    placeName: '',
    room: '',
    online: false,
    image: null,
    description: '',
    time: '',
    start: null,
    end: null,
    allDay: false,
    price: null,
    category: null,
    registerUrl: null,
    calendarUrl: null,
    pageUrl: null,
  });
});

test('place, price and description are tidied', () => {
  const place = (location_name: string, room_number: string) =>
    toEvent(event(1, [], { location_name, room_number }), now).place;
  assert.equal(place('Central Library', '315'), 'Central Library, room 315');
  assert.equal(place('The Commons', 'Nueces'), 'The Commons, Nueces');
  assert.equal(place('', 'Commons - Nueces B'), 'Commons - Nueces B');
  assert.equal(toEvent(event(1, [], { free: true, ticket_cost: '' }), now).price, 'Free');
  const description_text = 'One\n\n \n\n\u00a0\n\nTwo\nThree\n';
  assert.equal(toEvent(event(1, [], { description_text }), now).description, 'One\n\nTwo\nThree');
});

// Thursday, Dec 24, 2026, 4:00 PM on campus.
const one = (start: string, more: Partial<CalendarEvent> = {}, end: string | null = null) =>
  toEvent(event(1, [date(start, end)], more), now);
// Text from toLocaleString may use a narrow space before AM and PM.
const plainSpaces = (text: string | null) => text?.replace(/\s/g, ' ') ?? null;

test('days are headed Today, Tomorrow, then by date', () => {
  assert.equal(dayHeading(one('2026-12-24T18:00:00'), now), 'Today');
  assert.equal(dayHeading(one('2026-12-25T00:30:00'), now), 'Tomorrow');
  assert.equal(dayHeading(one('2026-12-29T09:00:00'), now), 'Tue, Dec 29');
  // Begun on an earlier day and still on.
  assert.equal(dayHeading(one('2026-12-22T09:00:00', {}, '2026-12-26T09:00:00'), now), 'Today');
});

test('a row gives the time, All day, or On now', () => {
  assert.equal(plainSpaces(rowTime(one('2026-12-24T18:30:00'), now)), '6:30 PM');
  const allDay = toEvent(event(1, [date('2026-12-26T00:00:00', null, true)]), now);
  assert.equal(rowTime(allDay, now), 'All day');
  assert.equal(rowTime(one('2026-12-22T09:00:00', {}, '2026-12-26T09:00:00'), now), 'On now');
});

test('the event page says when, in one line', () => {
  const afternoon = one('2026-12-24T14:00:00', {}, '2026-12-24T17:00:00');
  assert.equal(plainSpaces(whenText(afternoon, now)), 'Today, 2:00 to 5:00 PM');
  const acrossNoon = one('2026-12-29T11:00:00', {}, '2026-12-29T13:00:00');
  assert.equal(plainSpaces(whenText(acrossNoon, now)), 'Tue, Dec 29, 11:00 AM to 1:00 PM');
  const allDay = toEvent(event(1, [date('2026-12-26T00:00:00', null, true)]), now);
  assert.equal(whenText(allDay, now), 'Sat, Dec 26, all day');
});

test('Starts in shows only when an event is close, and On now while it is on', () => {
  assert.equal(startsText(one('2026-12-24T16:40:00'), now), 'Starts in 40 min');
  assert.equal(startsText(one('2026-12-24T18:00:00'), now), null);
  assert.equal(startsText(one('2026-12-24T15:00:00', {}, '2026-12-24T17:00:00'), now), 'On now');
});

test('details come from the calendar, and only safe links are kept', () => {
  const full = one('2026-12-29T09:00:00', {
    location_name: 'Central Library',
    room_number: '315',
    experience: 'inperson',
    ticket_url: 'https://forms.example/sign-up',
    localist_url: 'https://events.uta.edu/event/fair',
    localist_ics_url: 'https://events.uta.edu/event/fair.ics',
    filters: { event_types: [{ name: 'Arts & Culture' }, { name: 'Social' }] },
  });
  assert.equal(full.placeName, 'Central Library');
  assert.equal(full.room, 'Room 315');
  assert.equal(full.category, 'Arts & Culture');
  assert.equal(full.registerUrl, 'https://forms.example/sign-up');
  assert.equal(full.calendarUrl, 'https://events.uta.edu/event/fair.ics');
  const online = one('2026-12-29T09:00:00', {
    experience: 'virtual',
    has_register: true,
    localist_url: 'https://events.uta.edu/event/talk',
    ticket_url: 'javascript:alert(1)',
  });
  assert.equal(online.online, true);
  assert.equal(online.registerUrl, 'https://events.uta.edu/event/talk');
});

test('chips pick the right events', () => {
  const today = toEvent(event(1, [date('2026-12-24T18:00:00')]), now);
  const saturday = toEvent(event(2, [date('2026-12-26T10:00:00')], { experience: 'virtual' }), now);
  const sunday = toEvent(event(3, [date('2026-12-27T10:00:00')]), now);
  const monday = toEvent(event(4, [date('2026-12-28T10:00:00')]), now);
  const events = [today, saturday, sunday, monday];
  const pick = (chip: Parameters<typeof chipEvents>[1], saved = (id: number) => id === 3) =>
    chipEvents(events, chip, saved, now).map(({ id }) => id);
  assert.deepEqual(pick('all'), [1, 2, 3, 4]);
  assert.deepEqual(pick('today'), [1]);
  assert.deepEqual(pick('weekend'), [2, 3]);
  assert.deepEqual(pick('inPerson'), [1, 3, 4]);
  assert.deepEqual(pick('saved'), [3]);
  // On a Sunday, the weekend is just today.
  const sundayNow = Date.parse('2026-12-27T09:00:00-06:00');
  assert.deepEqual(
    chipEvents([sunday, monday], 'weekend', () => false, sundayNow).map(({ id }) => id),
    [3]
  );
});

test('this week starts with the next event and stops after seven days; the day list has them all', () => {
  const events = toEvents(
    [
      event(1, [date('2026-12-24T18:00:00')]),
      event(2, [date('2026-12-24T19:00:00')]),
      event(3, [date('2026-12-25T10:00:00')]),
      event(4, [date('2026-12-30T10:00:00')]),
      event(5, [date('2027-01-05T10:00:00')]),
    ],
    now
  );
  assert.deepEqual(
    thisWeek(events, now).map(({ id }) => id),
    [1, 2, 3, 4]
  );
  assert.deepEqual(
    byDay(events, now).map(({ title, events: day }) => [title, day.map(({ id }) => id)]),
    [
      ['Today', [1, 2]],
      ['Tomorrow', [3]],
      ['Wed, Dec 30', [4]],
      ['Tue, Jan 5', [5]],
    ]
  );
});

test('this week has at most five events, and none when the next one is later', () => {
  const many = Array.from({ length: 7 }, (_, i) => event(i + 1, [date(`2026-12-24T${17 + i}:00:00`)]));
  assert.deepEqual(thisWeek(toEvents(many, now), now).map(({ id }) => id), [1, 2, 3, 4, 5]);
  const later = [event(1, [date('2026-12-31T10:00:00')]), event(2, [])];
  assert.deepEqual(thisWeek(toEvents(later, now), now), []);
});
