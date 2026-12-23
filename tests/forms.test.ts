import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clockTime, longDate, money, today, upcoming } from '../src/lib/format.ts';
import { FormError, imageType, parseEvent, parsePhotos, parsePrices, parseStatus } from '../src/lib/forms.ts';
import { createToken, passwordMatches, tokenIsValid, usablePassword } from '../src/lib/session.ts';
import type { CommunityEvent } from '../src/lib/types.ts';

const form = (values: Record<string, string | File>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
};
const jpeg = (size = 100) => {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff]);
  return new File([bytes], 'photo.jpg', { type: 'image/jpeg' });
};

test('sessions expire, reject tampering and end when the password changes', () => {
  const token = createToken('correct horse battery', 1000);
  assert.ok(tokenIsValid(token, 'correct horse battery', 2000));
  assert.ok(!tokenIsValid(token, 'a different password', 2000));
  assert.ok(!tokenIsValid(token, 'correct horse battery', 1000 + 31 * 86_400_000));
  assert.ok(!tokenIsValid(`9${token}`, 'correct horse battery', 2000));
  for (const bad of [undefined, '', '.', 'abc', '99999999999999.']) assert.ok(!tokenIsValid(bad, 'x', 0));
});

test('sign-in needs a long enough password', () => {
  assert.equal(usablePassword(undefined), null);
  assert.equal(usablePassword('short'), null);
  assert.ok(passwordMatches('long enough password', 'long enough password'));
  assert.ok(!passwordMatches('', 'long enough password'));
});

test('dates and times read naturally', () => {
  assert.equal(longDate('2027-02-20'), 'Saturday, February 20, 2027');
  assert.equal(clockTime('08:30'), '8:30 a.m.');
  assert.equal(clockTime('00:05'), '12:05 a.m.');
  assert.equal(clockTime('12:00'), '12:00 p.m.');
  assert.equal(money(40), '$40');
  assert.equal(money(42.5), '$42.50');
});

test('an event stays listed until its day ends in Renfrew', () => {
  const event = (id: string, date: string) => ({ id, date, startTime: '' }) as CommunityEvent;
  assert.equal(today(new Date('2027-02-21T04:00:00Z')), '2027-02-20');
  const list = upcoming([event('c', '2027-03-01'), event('b', '2027-02-20'), event('a', '2027-02-19')], '2027-02-20');
  assert.deepEqual(list.map((e) => e.id), ['b', 'c']);
});

test('rink status must be open or closed', () => {
  assert.equal(parseStatus(form({ state: 'closed', note: ' Too warm ' })).note, 'Too warm');
  assert.throws(() => parseStatus(form({ state: 'maybe' })), FormError);
});

test('prices accept dollars and reject words', () => {
  assert.deepEqual(parsePrices(form({ hourly: '$45', daily: '210.50' })), { hourly: 45, daily: 210.5 });
  assert.throws(() => parsePrices(form({ hourly: 'forty', daily: '200' })), FormError);
});

test('events need a real date', () => {
  const base = { title: 'Skate', description: 'Fun', startTime: '18:00', location: '' };
  assert.equal(parseEvent(form({ ...base, date: '2027-02-20' })).title, 'Skate');
  assert.throws(() => parseEvent(form({ ...base, date: '2027-02-30' })), FormError);
  assert.throws(() => parseEvent(form({ ...base, date: '' })), FormError);
});

test('events take one to three described photos', async () => {
  await assert.rejects(parsePhotos(form({}), []), /at least one photo/);
  await assert.rejects(parsePhotos(form({ photo0: jpeg() }), []), /describe photo 1/);
  await assert.rejects(parsePhotos(form({ photo0: jpeg(2_000_000), alt0: 'x' }), []), /too large/);
  await assert.rejects(parsePhotos(form({ photo0: new File(['<svg/>'], 'x.jpg'), alt0: 'x' }), []), /JPG, PNG or WebP/);
  assert.equal((await parsePhotos(form({ photo0: jpeg(), alt0: 'x', photo2: jpeg(), alt2: 'y' }), [])).length, 2);
});

test('a kept photo must already belong to the event', async () => {
  const mine = [{ src: '/media/a', alt: 'old' }];
  assert.deepEqual(await parsePhotos(form({ current0: '/media/a', alt0: 'new' }), mine), [{ keep: { src: '/media/a', alt: 'new' } }]);
  await assert.rejects(parsePhotos(form({ current0: 'https://example.com/x', alt0: 'x' }), mine), /at least one photo/);
});

test('image types come from the file contents', () => {
  assert.equal(imageType(new TextEncoder().encode('RIFF1234WEBPVP8 ').buffer as ArrayBuffer), 'image/webp');
  assert.equal(imageType(new TextEncoder().encode('<html>').buffer as ArrayBuffer), null);
});
