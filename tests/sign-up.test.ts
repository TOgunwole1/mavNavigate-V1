import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  graduationYears,
  initials,
  isAlias,
  nextStep,
  wrongCodeText,
  type Account,
} from '../lib/sign-up.ts';

const done: Account = {
  email: 'someone@example.com',
  alias: 'maverick-42',
  termsAcceptedAt: '2026-12-26T00:00:00Z',
  utaAffirmedAt: '2026-12-26T00:00:00Z',
  graduation: { semester: 'spring', year: 2028 },
};

test('sign-up asks only what is missing, in order', () => {
  assert.equal(nextStep(done), null);
  assert.equal(nextStep({ ...done, alias: null }), 'alias');
  assert.equal(nextStep({ ...done, alias: null, graduation: null }), 'graduation');
  assert.equal(nextStep({ ...done, alias: null, graduation: null, termsAcceptedAt: null }), 'terms');
  assert.equal(nextStep({ ...done, utaAffirmedAt: null, termsAcceptedAt: null }), 'student');
});

test('only semesters that have not ended can be picked, up to 8 years ahead', () => {
  const december = new Date(2026, 11, 31);
  assert.deepEqual(graduationYears('fall', december, 8), [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034]);
  assert.equal(graduationYears('spring', december, 8)[0], 2027);
  assert.equal(graduationYears('spring', new Date(2027, 4, 31), 8)[0], 2027);
  assert.equal(graduationYears('spring', new Date(2027, 5, 1), 8)[0], 2028);
  assert.equal(graduationYears('spring', new Date(2027, 5, 1), 8).at(-1), 2035);
});

test('an alias is 3 to 30 letters, numbers and single hyphens', () => {
  for (const good of ['abc', 'maverick-42', 'A-1-b', 'x'.repeat(30)]) assert.ok(isAlias(good), good);
  for (const bad of ['', 'ab', 'a--b', '-abc', 'abc-', 'a b c', 'a_bc', 'josé', 'x'.repeat(31)])
    assert.ok(!isAlias(bad), bad);
});

test('initials come from the first two parts', () => {
  assert.deepEqual(['maverick-42', 'loud-tuba', 'owl', 'a', 'a-', ''].map(initials), ['M4', 'LT', 'OW', 'A', 'A', '']);
});

test('a wrong code says how many tries are left', () => {
  assert.equal(wrongCodeText(4), 'That code isn’t right. You have 4 tries left.');
  assert.equal(wrongCodeText(1), 'That code isn’t right. You have 1 try left.');
  assert.equal(wrongCodeText(0), 'That code isn’t right. Ask for a new one.');
});
