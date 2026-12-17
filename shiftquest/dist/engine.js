// One shift per start date. All local times follow the device's time zone.
globalThis.Shifts = (() => {
  'use strict';

  // A single native clock reading is shared by the synchronous render pass.
  let sampled;
  function clock() {
    if (!globalThis.AndroidBackup?.trustedNow) return Date.now();
    if (sampled !== undefined) return sampled;
    try {
      const now = Number(globalThis.AndroidBackup.trustedNow());
      if (Number.isFinite(now) && now > 0) {
        sampled = now;
        Promise.resolve().then(() => { sampled = undefined; });
        return now;
      }
    } catch { /* Older Android shell. */ }
    return Date.now();
  }
  const pad = number => String(number).padStart(2, '0');
  function key(date = new Date(clock())) {
    return [String(date.getFullYear()).padStart(4, '0'), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
  }

  // Use UTC for calendar arithmetic only, avoiding 23/25-hour local days.
  function add(day, amount) {
    const date = new Date(day + 'T00:00:00Z');
    date.setUTCDate(date.getUTCDate() + amount);
    return date.toISOString().split('T')[0];
  }

  const minutesOfDay = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  function duration(shift) {
    const diff = minutesOfDay(shift.end) - minutesOfDay(shift.start);
    return diff <= 0 ? diff + 1440 : diff;
  }

  function times(day, shift) {
    const endDay = shift.end <= shift.start ? add(day, 1) : day;
    return {
      start: Date.parse(day + 'T' + shift.start + ':00'),
      end: Date.parse(endDay + 'T' + shift.end + ':00')
    };
  }

  function status(day, shift, now = clock()) {
    if (!shift) return 'off';
    const {start, end} = times(day, shift);
    if (now < start) return 'planned';
    return now < end ? 'active' : 'done';
  }

  // Receipts are local only. An imported file may supply shifts, never receipts.
  // The committed wall-clock interval and absolute deadline must both agree.
  function scheduled(day, shift, plans) {
    const plan = plans?.[day];
    return !!(shift && plan && plan[0] === shift.start && plan[1] === shift.end &&
      Number.isFinite(plan[2]));
  }
  function record(entries, previous = {}, now = clock()) {
    const plans = {};
    for (const [day, shift] of Object.entries(entries)) {
      if (scheduled(day, shift, previous)) {
        plans[day] = previous[day];
        continue;
      }
      const {start, end} = times(day, shift);
      if (now < start && start < end) plans[day] = [shift.start, shift.end, end];
    }
    return plans;
  }

  // Financial history includes all completed work. RPG progress uses only
  // unchanged scheduled shifts and never accrues more than once per date.
  function stats(entries, now = clock(), plans = null, maxLevel = 117) {
    const doneKeys = [];
    let completed = 0;
    let pending = null;
    let active = null;
    let next = null;
    let minutes = 0;
    for (const day of Object.keys(entries).sort()) {
      const state = status(day, entries[day], now);
      if (state === 'done') {
        completed++;
        if (plans === null || (scheduled(day, entries[day], plans) && now >= plans[day][2])) {
          doneKeys.push(day);
        } else if (scheduled(day, entries[day], plans)) {
          pending = Math.min(pending ?? Infinity, plans[day][2]);
        }
        minutes += duration(entries[day]);
      } else if (state === 'active' && !active) {
        active = day;
      } else if (state === 'planned' && !next) {
        next = day;
      }
    }
    const done = doneKeys.length;
    const level = Math.min(maxLevel, Math.floor((1 + Math.sqrt(1 + 8 * done)) / 2));
    const maxed = level === maxLevel;
    const progress = maxed ? 0 : done - level * (level - 1) / 2;
    const result = {done, level, progress, need:maxed ? 0 : level, minutes, active, next, doneKeys};
    if (plans !== null) Object.assign(result, {completed, pending});
    return result;
  }

  // Both totals are in kopecks. Overnight shifts belong to their start month.
  function earnings(entries, month, now = clock()) {
    let earned = 0;
    let planned = 0;
    for (const day of Object.keys(entries)) {
      if (day.slice(0, 7) !== month) continue;
      const shift = entries[day];
      const pay = shift.pay ?? 0;
      planned += pay;
      if (status(day, shift, now) === 'done') earned += pay;
    }
    return {earned, planned};
  }

  const validTime = time => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const isRecord = value => value !== null && typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

  function validDay(day) {
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const date = new Date(day + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
  }

  function validShift(shift) {
    return isRecord(shift) &&
      Object.keys(shift).every(field => ['type', 'start', 'end', 'note', 'pay'].includes(field)) &&
      ['day', 'night', 'custom'].includes(shift.type) &&
      validTime(shift.start) && validTime(shift.end) &&
      (!('pay' in shift) || (Number.isSafeInteger(shift.pay) && shift.pay >= 0 && shift.pay <= 99999999999)) &&
      (!('note' in shift) || typeof shift.note === 'string');
  }

  function valid(entries) {
    return isRecord(entries) && Object.keys(entries).every(day => validDay(day) && validShift(entries[day]));
  }

  function cycle(firstKey, dayCount, workCount, restCount, shift) {
    if (!validDay(firstKey) || !validShift(shift) ||
        ![dayCount, workCount, restCount].every(Number.isSafeInteger) ||
        dayCount < 0 || workCount < 1 || restCount < 0) {
      throw new RangeError('Проверьте параметры графика.');
    }
    const entries = {};
    for (let i = 0; i < dayCount; i++) {
      if (i % (workCount + restCount) < workCount) entries[add(firstKey, i)] = {...shift};
    }
    return entries;
  }

  return Object.freeze({clock, record, scheduled, key, add, duration, times, status, stats, earnings, valid, cycle});
})();
if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.Shifts;
