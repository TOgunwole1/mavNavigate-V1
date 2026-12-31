import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addItems,
  asAuthor,
  closedText,
  detailsOf,
  filterParts,
  filterQuery,
  isFiltered,
  isListingHidden,
  missingText,
  isOnlyCategory,
  noMatchText,
  NO_DETAILS,
  NO_FILTER,
  parsePrice,
  postedAgo,
  postedDay,
  priceText,
  type Details,
  type Listing,
  type ListingItem,
} from '../lib/market.ts';
import { NOTHING_HIDDEN } from '../lib/social.ts';

const NOW = new Date(2026, 11, 30, 14, 0).getTime();
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const before = (ms: number) => new Date(NOW - ms).toISOString();

const item = (listingId: number) => ({ listingId }) as ListingItem;

test('a price shows cents only when it has some', () => {
  assert.deepEqual([0, 20, 4.5, 1200, 999999.99].map(priceText), ['$0', '$20', '$4.50', '$1,200', '$999,999.99']);
});

test('a price is read the way people type it', () => {
  assert.equal(parsePrice('35'), 35);
  assert.equal(parsePrice('$1,200'), 1200);
  assert.equal(parsePrice('4.5'), 4.5);
  assert.equal(parsePrice('4,50'), 4.5);
  assert.equal(parsePrice('12.'), 12);
  assert.equal(parsePrice('.99'), 0.99);
  assert.equal(parsePrice('0'), 0);
  assert.equal(parsePrice('$999,999.99'), 999999.99);
});

test('a price the service would refuse is never guessed', () => {
  for (const text of ['', '$', '-5', '1.234', '1000000', 'free', '1.2.3', '.', '1,2,3'])
    assert.equal(parsePrice(text), null, text);
});

test('every price the app shows can be read back, for editing', () => {
  for (const price of [0, 0.05, 7, 19.99, 1234.5, 999999.99]) assert.equal(parsePrice(priceText(price)), price);
});

test('the query has only what narrows the list', () => {
  assert.equal(filterQuery(NO_FILTER), '');
  assert.equal(filterQuery(NO_FILTER, 'a+b'), '?before=a%2Bb');
  assert.equal(
    filterQuery({ words: 'desk & chair', category: 'Furniture', condition: 'Like new', lowest: 0, highest: 40 }),
    '?q=desk%20%26%20chair&category=Furniture&condition=Like%20new&minPrice=0&maxPrice=40'
  );
});

test('a filter is told in words', () => {
  assert.equal(isFiltered(NO_FILTER), false);
  assert.deepEqual(filterParts({ ...NO_FILTER, words: 'lamp', highest: 15 }), ['“lamp”', 'Up to $15']);
  assert.deepEqual(filterParts({ ...NO_FILTER, lowest: 0 }), ['$0 or more']);
  assert.deepEqual(filterParts({ ...NO_FILTER, category: 'Bikes', condition: 'Good', lowest: 5, highest: 9 }), [
    'Bikes',
    'Good',
    '$5 to $9',
  ]);
});

test('an empty list says what was looked for', () => {
  assert.equal(noMatchText({ ...NO_FILTER, words: 'lamp', category: 'Other' }), 'No items match “lamp”');
  assert.equal(noMatchText({ ...NO_FILTER, category: 'Bikes' }), 'No items in Bikes yet');
  assert.equal(noMatchText({ ...NO_FILTER, category: 'Bikes', highest: 5 }), 'No items match these filters');
  assert.equal(isOnlyCategory({ ...NO_FILTER, category: 'Bikes' }), true);
  assert.equal(isOnlyCategory({ ...NO_FILTER, words: 'lamp' }), false);
  assert.equal(isOnlyCategory(NO_FILTER), false);
});

test('a listing says what it still needs', () => {
  const full: Details = { ...NO_DETAILS, title: 'Lamp', price: '12', category: 'Furniture', condition: 'Good' };
  assert.equal(missingText(full, 1), null);
  assert.match(missingText(full, 0)!, /Add a photo/);
  assert.match(missingText({ ...full, title: '  ' }, 1)!, /a title/);
  assert.match(missingText({ ...full, price: '1.234' }, 1)!, /Enter a price/);
  assert.match(missingText({ ...full, category: null }, 1)!, /category to post/);
  assert.match(missingText({ ...full, condition: null }, 1)!, /condition to post/);
  assert.match(missingText({ ...full, category: null, condition: null }, 1)!, /category and a condition/);
});

test('editing starts from what the listing has', () => {
  const listing = { title: 'Lamp', price: 12.5, category: 'Other', condition: 'Fair', description: '' } as Listing;
  assert.deepEqual(detailsOf(listing), { title: 'Lamp', price: '$12.50', category: 'Other', condition: 'Fair', description: '' });
});

test('times are told the way a person would', () => {
  assert.equal(postedAgo(before(-5000), NOW), 'just now');
  assert.equal(postedAgo(before(MINUTE), NOW), '1 minute ago');
  assert.equal(postedAgo(before(2 * HOUR), NOW), '2 hours ago');
  assert.equal(postedAgo(before(3 * DAY), NOW), '3 days ago');
  assert.equal(postedAgo(before(27 * DAY), NOW), 'Dec 3');
  assert.equal(postedAgo(before(365 * DAY), NOW), 'Dec 30, 2025');
  assert.equal(postedDay(before(HOUR), NOW), 'Posted today');
  assert.equal(postedDay(before(15 * HOUR), NOW), 'Posted yesterday');
  assert.equal(postedDay(before(27 * DAY), NOW), 'Posted Dec 3');
});

test('an item that comes with two pages shows once', () => {
  assert.deepEqual(addItems([item(3), item(2)], [item(2), item(1)]).map(({ listingId }) => listingId), [3, 2, 1]);
});

test('a reported item goes, and so does everything known to be a blocked student’s', () => {
  const reported = { ...NOTHING_HIDDEN, items: new Set(['listing:5']) };
  assert.equal(isListingHidden(reported, 5), true);
  assert.equal(isListingHidden(reported, 6, 9), false);
  const blocked = { ...NOTHING_HIDDEN, students: new Set([9]) };
  assert.equal(isListingHidden(blocked, 6, 9), true);
  assert.equal(isListingHidden(blocked, 6), false);
  // Social's post 5 and message 5 have nothing to do with listing 5.
  assert.equal(isListingHidden({ ...NOTHING_HIDDEN, items: new Set(['post:5', 'message:5']) }, 5), false);
});

test('a closed conversation says why only when the item is sold', () => {
  assert.match(closedText('sold'), /sold/);
  assert.equal(closedText('unavailable'), closedText('available'));
  assert.equal(asAuthor({ studentId: 4, alias: null }).alias, 'Student');
});
