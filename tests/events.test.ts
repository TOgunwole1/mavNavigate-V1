/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toEvent, toEvents, type CalendarDate, type CalendarEvent } from '../lib/events.ts';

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
    image: null,
    description: '',
    time: '',
    price: null,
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
