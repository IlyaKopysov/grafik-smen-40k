'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('./shiftquest/dist/engine.js');
const day = {type: 'day', start: '09:00', end: '18:00'};
const night = {type: 'night', start: '20:30', end: '08:15', note: 'Смена'};
const allDay = {type: 'custom', start: '08:00', end: '08:00'};
const at = (date, time) => new Date(date + 'T' + time + ':00').getTime();

test('calendar keys follow local date across midnight, leap day and New Year', () => {
  assert.equal(S, globalThis.Shifts);
  assert.equal(S.key(new Date(2026, 11, 31, 23, 58)), '2026-12-31');
  assert.equal(S.key(new Date(2027, 0, 1, 0, 2)), '2027-01-01');
  assert.equal(S.add('2027-01-01', -1), '2026-12-31');
  assert.equal(S.add('2028-02-28', 1), '2028-02-29');
  assert.equal(S.add('2026-02-28', 1), '2026-03-01');
});

test('shifts start and finish at the exact local minute', () => {
  const date = '2026-12-16';
  const start = new Date(2026, 11, 16, 9).getTime();
  const end = new Date(2026, 11, 16, 18).getTime();
  assert.deepEqual(S.times(date, day), {start, end});
  assert.equal(S.status(date, null, start), 'off');
  assert.equal(S.status(date, day, start - 1), 'planned');
  assert.equal(S.status(date, day, start), 'active');
  assert.equal(S.status(date, day, end - 1), 'active');
  assert.equal(S.status(date, day, end), 'done');
  assert.equal(S.duration(day), 540);
});

test('overnight and 24-hour shifts finish the next day, including changes in UTC offset', () => {
  assert.equal(S.duration(night), 705);
  assert.equal(S.duration(allDay), 1440);
  for (const date of ['2026-12-31', '2026-03-07', '2026-10-31']) {
    const next = S.add(date, 1);
    assert.equal(S.times(date, allDay).end, at(next, '08:00'));
    assert.equal(S.status(date, night, at(next, '00:01')), 'active');
    assert.equal(S.status(date, night, at(next, '08:14')), 'active');
    assert.equal(S.status(date, night, at(next, '08:15')), 'done');
  }
});

function assertProgress(entries, now, done, level, progress) {
  const stats = S.stats(entries, now);
  assert.deepEqual([stats.done, stats.level, stats.progress, stats.need],
    [done, level, progress, level === 1 ? 1 : 2], 'Completed shifts: ' + done);
}

test('every shift at each level awards the current multiplier and unlocks all 117 portraits in order', () => {
  const start = '2020-01-01';
  const now = at('2026-01-01', '00:00');
  const entries = {};
  let done = 0, xp = 0;
  for (let level = 1; level < 117; level++) {
    const need = level === 1 ? 1 : level < 32 ? 2 : level < 72 ? 3 : level < 113 ? 4 : 5;
    const gain = 100 + 10 * (level - 1);
    assert.deepEqual(S.rank(level), {level, start:done, xpBefore:xp, need, gain});
    for (let progress = 0; progress < need; progress++) {
      const current = S.stats(entries, now);
      assert.deepEqual([current.level, current.progress, current.need, current.xp],
        [level, progress, need, xp]);
      assert.ok(level >= Math.floor((1 + Math.sqrt(1 + 8 * done)) / 2));
      entries[S.add(start, done++)] = day;
      xp += gain;
    }
  }
  assert.equal(done, 365);
  assert.equal(xp, 278340);
  assert.deepEqual(S.experience(365), {level:117, progress:0, need:0, xp});
  assert.equal(S.experience(366).xp, xp + 1260);
  assert.equal(S.rank(93).start, 265);
  assert.equal(S.rank(116).start, 360);
  const restored = JSON.parse(JSON.stringify(entries));
  assert.equal(S.valid(restored), true);
  assert.deepEqual(S.stats(restored, now), S.stats(entries, now));
});

test('only completed shifts count toward progress, with no duplicates after reload or edits', () => {
  const now = at('2026-12-17', '03:30');
  const entries = {
    '2026-12-18': day, '2026-12-16': night, '2026-12-17': day,
    '2026-12-14': day, '2026-12-12': night
  };
  assert.deepEqual(S.stats({}, now), {
    done: 0, xp: 0, level: 1, progress: 0, need: 1, minutes: 0, active: null, next: null, doneKeys: []
  });
  const expected = {
    done: 2, xp: 210, level: 2, progress: 1, need: 2, minutes: 1245, active: '2026-12-16', next: '2026-12-17',
    doneKeys: ['2026-12-12', '2026-12-14']
  };
  assert.deepEqual(S.stats(entries, now), expected);
  assert.deepEqual(S.stats(JSON.parse(JSON.stringify(entries)), now), expected);
  const end = at('2026-12-17', '08:15');
  assertProgress(entries, end - 1, 2, 2, 1);
  assertProgress(entries, end, 3, 3, 0);
  assertProgress(entries, at('2026-12-19', '10:00'), 5, 4, 0);
  entries['2026-12-16'] = {...night, end: '09:15'};
  const corrected = JSON.parse(JSON.stringify(entries));
  assert.deepEqual(S.stats(corrected, end), expected);
  assertProgress(corrected, at('2026-12-17', '09:15'), 3, 3, 0);
  entries['2026-12-16'] = night;
  assertProgress(entries, end, 3, 3, 0);
  delete entries['2026-12-12'];
  assertProgress(entries, now, 1, 2, 0);
  assertProgress(JSON.parse(JSON.stringify(entries)), end, 2, 2, 1);
});

test('2/2 cycle generates independent work records, skips days off and stops on time', () => {
  const entries = S.cycle('2026-12-30', 9, 2, 2, night);
  assert.deepEqual(Object.keys(entries), ['2026-12-30', '2026-12-31', '2027-01-03', '2027-01-04', '2027-01-07']);
  assert.equal(S.valid(entries), true);
  entries['2026-12-30'].note = 'Изменено';
  assert.equal(entries['2026-12-31'].note, night.note);
  assert.deepEqual(S.cycle('2026-12-30', 0, 1, 0, day), {});
  assert.throws(() => S.cycle('2026-12-30', 30, 0, 0, day), RangeError);
});

test('strict import validation rejects malformed dates, times, extra properties and non-records', () => {
  assert.equal(S.valid({}), true);
  assert.equal(S.valid({'2028-02-29': allDay}), true);
  for (const bad of [null, [], 1, 'a', {'2026-02-29': day}, {'2026-11-31': day},
    {'2026-2-2': night}, {'2026-14-01': day}, JSON.parse('{"__proto__":{}}')]) {
    assert.equal(S.valid(bad), false);
  }
  for (const bad of [null, {}, 1, {...day, type: 'fake'}, {...day, note: 123}, {...day, x: 1},
    {...day, start: '9:00'}, {...day, end: '24:00'}, {...day, end: '20:60'}, {...day, start: ['09:00']}]) {
    assert.equal(S.valid({'2026-12-12': bad}), false);
  }
});

test('pay is optional and accepts only integer kopecks in range', () => {
  const record = pay => ({'2026-03-01': {...day, pay}});
  assert.equal(S.valid({'2026-03-01': day}), true);
  for (const pay of [0, 1, 12345, 99999999999]) {
    assert.equal(S.valid(record(pay)), true);
  }
  for (const pay of [-1, 0.01, 100000000000, Number.MAX_SAFE_INTEGER + 1,
    NaN, Infinity, '0', false, null, undefined, [], {}]) {
    assert.equal(S.valid(record(pay)), false);
  }
});

test('monthly plan includes every shift, pay is earned exactly at the local end time', () => {
  const entries = {
    '2026-12-01': day,
    '2026-12-02': {...day, pay: 0},
    '2026-12-03': {...day, pay: 120001},
    '2026-12-31': {...night, pay: 50099},
    '2027-01-01': {...day, pay: 75}
  };
  const end = at('2027-01-01', '08:15');
  assert.deepEqual(S.earnings(entries, '2026-11', end), {earned: 0, planned: 0});
  assert.deepEqual(S.earnings(entries, '2026-12', at('2026-12-03', '09:00')), {earned: 0, planned: 170100});
  assert.deepEqual(S.earnings(entries, '2026-12', end - 1), {earned: 120001, planned: 170100});
  assert.deepEqual(S.earnings(entries, '2026-12', end), {earned: 170100, planned: 170100});
  assert.deepEqual(S.earnings(entries, '2027-01', end), {earned: 0, planned: 75});
  assert.deepEqual(S.earnings(entries, '2027-01', at('2027-01-01', '18:00')), {earned: 75, planned: 75});
});

test('pay edits, deletions and JSON round trips preserve exact monthly balances', () => {
  const entries = S.cycle('2028-02-26', 4, 2, 1, {...day, pay: 10});
  const now = at('2028-02-29', '12:00');
  const balance = records => S.earnings(records, '2028-02', now);
  assert.deepEqual(balance(entries), {earned: 20, planned: 30});
  entries['2028-02-26'].pay = 20;
  const restored = JSON.parse(JSON.stringify(entries));
  assert.equal(S.valid(restored), true);
  assert.deepEqual(balance(restored), {earned: 30, planned: 40});
  delete restored['2028-02-27'];
  assert.deepEqual(balance(restored), {earned: 20, planned: 30});
  delete restored['2028-02-29'];
  assert.deepEqual(balance(restored), {earned: 20, planned: 20});
  const maximum = S.cycle('2026-12-01', 31, 1, 0, {...day, pay: 99999999999});
  assert.deepEqual(S.earnings(maximum, '2026-12', now), {earned: 3099999999969, planned: 3099999999969});
});
