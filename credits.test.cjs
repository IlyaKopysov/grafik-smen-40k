'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('./shiftquest/dist/engine.js');
const day = {type: 'day', start: '09:00', end: '18:00', pay: 180050};
const night = {type: 'night', start: '20:30', end: '08:15', pay: 250000};
const at = (date, time) => new Date(date + 'T' + time + ':00').getTime();
const date = '2026-12-16';
const start = at(date, day.start);
const end = at(date, day.end);

test('a shift entered just before its start earns one credit at the exact end', () => {
  const entries = {[date]: day};
  const plans = S.record(entries, {}, start - 1);
  assert.deepEqual(plans, {[date]: [day.start, day.end, end]});
  assert.equal(S.stats(entries, start - 1, plans).next, date);
  for (const now of [start - 1, start, end - 1]) {
    const stats = S.stats(entries, now, plans);
    assert.deepEqual([stats.done, stats.completed, stats.minutes, stats.level], [0, 0, 0, 1]);
    assert.equal(stats.active, now < start ? null : date);
  }
  assert.deepEqual(S.stats(entries, end, plans), {
    done: 1, xp: 100, completed: 1, level: 2, progress: 0, need: 2, minutes: 540,
    doneKeys: [date], active: null, next: null, pending: null
  });
});

test('overnight and 24-hour shifts credit the start date after crossing New Year', () => {
  const first = '2026-12-31';
  const next = '2027-01-01';
  for (const [shift, minutes] of [[night, 705], [{...day, end: day.start}, 1440]]) {
    const entries = {[first]: shift};
    const plans = S.record(entries, {}, at(first, '07:00'));
    const finish = at(next, shift.end);
    for (const now of [at(next, '00:00'), finish - 1]) {
      const stats = S.stats(entries, now, plans);
      assert.deepEqual([stats.active, stats.completed, stats.done, stats.minutes], [first, 0, 0, 0]);
    }
    const stats = S.stats(entries, finish, plans);
    assert.deepEqual([stats.doneKeys, stats.completed, stats.minutes], [[first], 1, minutes]);
    assert.equal(S.earnings(entries, '2026-12', finish).earned, shift.pay);
    assert.equal(S.earnings(entries, '2027-01', finish).earned, 0);
  }
});

test('repeated saves and reloads cannot duplicate credits or restore a deleted plan', () => {
  const entries = {[date]: day};
  let plans = S.record(entries, {}, start - 1);
  const expected = S.stats(entries, end, plans);
  for (const now of [end, end, end + 1, at('2027-03-01', '00:00')]) {
    plans = S.record(entries, JSON.parse(JSON.stringify(plans)), now);
    assert.deepEqual(S.stats(entries, now, plans), expected);
  }
  plans = S.record({}, plans, end);
  assert.deepEqual(plans, {});
  assert.equal(S.stats(entries, end, S.record(entries, plans, end)).done, 0);
});

test('shifts added at or after their start contribute to hours and pay only', () => {
  const entries = {[date]: day};
  for (const now of [start, start + 1, end - 1, end, end + 1]) {
    const plans = S.record(entries, {}, now);
    assert.deepEqual(plans, {});
    const stats = S.stats(entries, end + 1, plans);
    assert.deepEqual([stats.completed, stats.minutes, stats.done, stats.level], [1, 540, 0, 1]);
    assert.equal(S.earnings(entries, '2026-12', end + 1).earned, day.pay);
  }
});

test('an imported schedule keeps only matching local credits and can plan future shifts', () => {
  const local = S.record({'2026-12-14': day, '2026-12-15': day}, {}, at('2026-12-13', '12:00'));
  const imported = JSON.parse(JSON.stringify({
    '2026-12-13': day, '2026-12-14': {...day, pay: 0}, '2026-12-15': {...day, end: '17:00'},
    [date]: day, '2026-12-17': day
  }));
  assert.equal(S.valid(imported), true);
  assert.equal(S.valid({[date]: {...day, plans: [day.start, day.end, end]}}), false);
  const later = at('2026-12-17', '18:00');
  const plans = S.record(imported, local, start);
  const stats = S.stats(imported, later, plans);
  assert.deepEqual(stats.doneKeys, ['2026-12-14', '2026-12-17']);
  assert.deepEqual([stats.completed, stats.minutes, stats.done], [5, 2640, 2]);
  const fresh = S.record(imported, {}, start);
  assert.deepEqual(S.stats(imported, later, fresh).doneKeys, ['2026-12-17']);
});

test('editing pay or a note preserves credit, changing elapsed shift times forfeits it', () => {
  const plans = S.record({[date]: day}, {}, start - 1);
  for (const now of [start, end, end + 1]) {
    const updated = {[date]: {...day, pay: 300001, note: 'Замена коллеги'}};
    const saved = S.record(updated, plans, now);
    assert.deepEqual(saved, plans);
    assert.equal(S.stats(updated, end + 1, saved).done, 1);
    assert.equal(S.earnings(updated, '2026-12', end + 1).earned, 300001);
    for (const shift of [{...day, start: '08:00'}, {...day, end: '17:00'}]) {
      const edited = {[date]: shift};
      const revised = S.record(edited, plans, now);
      assert.deepEqual(revised, {});
      assert.equal(S.stats(edited, end + 1, plans).done, 0);
      assert.equal(S.stats(edited, end + 1, revised).done, 0);
    }
  }
});

test('credit waits for both the local finish and the saved absolute deadline', () => {
  const entries = {[date]: day};
  const hour = 3600000;
  const later = {[date]: [day.start, day.end, end + hour]};
  const earlier = {[date]: [day.start, day.end, end - hour]};
  const waiting = S.stats(entries, end, later);
  assert.deepEqual([waiting.completed, waiting.done, waiting.pending], [1, 0, end + hour]);
  assert.equal(S.stats(entries, end + hour - 1, later).done, 0);
  assert.equal(S.stats(entries, end + hour, later).done, 1);
  assert.equal(S.stats(entries, end + hour, later).pending, null);
  assert.equal(S.stats(entries, end - 1, earlier).done, 0);
  assert.equal(S.stats(entries, end, earlier).done, 1);
});

test('level 117 unlocks at 365 credits and stays capped as totals keep increasing', () => {
  const first = '2000-01-01';
  const entries = S.cycle(first, 6903, 1, 0, day);
  const plans = S.record(entries, {}, at(first, '08:00'));
  for (const [count, level, progress, need] of [[364, 116, 4, 5], [365, 117, 0, 0], [366, 117, 0, 0],
    [6787, 117, 0, 0], [6903, 117, 0, 0]]) {
    const now = at(S.add(first, count - 1), day.end);
    const stats = S.stats(entries, now, plans);
    assert.deepEqual([stats.done, stats.completed, stats.minutes, stats.level, stats.progress, stats.need],
      [count, count, count * 540, level, progress, need]);
  }
});

test('the native clock overrides a fast device clock and is sampled once per render', async () => {
  const originalNow = Date.now;
  let now = start - 1;
  let calls = 0;
  try {
    Date.now = () => end + 1;
    globalThis.AndroidBackup = {trustedNow() { calls++; return now; }};
    const entries = {[date]: day};
    const plans = S.record(entries);
    assert.equal(S.stats(entries, undefined, plans).next, date);
    assert.equal(S.clock(), start - 1);
    assert.equal(calls, 1);
    await Promise.resolve();
    now = end - 1;
    assert.equal(S.stats(entries, undefined, plans).done, 0);
    await Promise.resolve();
    now = end;
    assert.equal(S.stats(entries, undefined, plans).done, 1);
    assert.equal(calls, 3);
    await Promise.resolve();
    for (const trustedNow of [undefined, () => 0, () => NaN, () => { throw Error('Unavailable'); }]) {
      globalThis.AndroidBackup = {trustedNow};
      assert.equal(S.clock(), end + 1);
    }
  } finally {
    delete globalThis.AndroidBackup;
    Date.now = originalNow;
  }
});
