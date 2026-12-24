// One made-up day of the Body tab, as apple/FuelCore/Sources/FuelCore/BodyScreen.swift hands it to the page: the
// numbers of the pictures in docs/body/, with Load on 0 to 21. The page tests and the WebKit tests share it. It imports nothing.

// Milliseconds for a time on day `k`, or `days` from it, by the clock where the test runs.
const at = (k, days, hour, minute) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d + days, hour, minute).getTime();
};
const reading = (id, value, usual, diff, tone, more) => ({ id, value, usual, diff, ...(tone && { tone }), ...more });
const part = (id, value, usual, low, high, points) => ({ id, value, usual, low, high, points });

export const bodyDay = (k, more = {}) => ({
  ok: true, k, readings: true,
  sleep: 84, ready: 72, load: 12.6, band: 'Go', loadFrom: 11.5, loadTo: 14.5, readyUsual: 63, readyDiff: 9, usualNight: 68, trend: 'level',
  asleep: 462 * 60, bed: at(k, -1, 23, 5), wake: at(k, 0, 6, 47),
  workouts: [
    { name: 'Walking', load: 3.4, start: at(k, 0, 7, 30), end: at(k, 0, 8, 5) },
    { name: 'Strength training', load: 11.2, sets: 18, fuel: true, start: at(k, 0, 17, 10), end: at(k, 0, 18, 20) },
  ],
  numbers: [
    reading('hrv', 62, 58, 4, 'good'), reading('resting', 51, 52, -1, 'good'), reading('breathing', 14.1, 14, 0),
    reading('steps', 8420, 9100, -680, 'look'), reading('onTime', 78, 81, -3, 'look', { nights: 7 }),
    reading('burn', 2710, 2640, 70), reading('wrist', 34.6, 34.5, 0.1), reading('vo2max', 46.2, 45.8, 0.4, 'good'),
    { id: 'weight', value: 81.6, usual: 82 }, reading('asleep', 462 * 60, 450 * 60, 720, 'good'),
  ],
  parts: [
    part('hrv', 62, 58, 51, 66, 7), part('resting', 51, 52, 49, 55, 2), part('sleep', 84, 81, 73, 88, 1),
    part('breathing', 14.1, 14, 13.7, 14.3, 0),
  ],
  tonight: { bed: 22 * 60 + 50, wake: 6 * 60 + 45, base: 465, fromLoad: 10 },
  ...more,
});

// Fewer than 7 nights: no number yet, and nothing to set a reading against.
export const learningDay = k => bodyDay(k, {
  ready: undefined, band: undefined, loadFrom: undefined, loadTo: undefined, readyUsual: undefined,
  readyDiff: undefined, trend: undefined, learning: true, nights: 4, nightsNeeded: 7,
  numbers: bodyDay(k).numbers.map(({ id, value }) => ({ id, value })),
  parts: bodyDay(k).parts.map(({ id, value }) => ({ id, value })),
});

export const emptyDay = k => ({
  ok: true, k, readings: false, workouts: [], parts: [], numbers: bodyDay(k).numbers.map(({ id }) => ({ id })),
});

// The week view, as apple/FuelCore/Sources/FuelCore/BodyWeek.swift hands it to the page.
const addDays = (k, n) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const band = ready => (ready >= 57 ? 'Go' : ready >= 37 ? 'Ease off' : 'Rest');
const mark = (k, ready, load, lift) => ({ k, ready, load, band: band(ready), ...(lift && { lift }) });
const line = (id, name, outcome, points, withIt, without) => ({ id, name, outcome, points, with: withIt, without });

export const habits = {
  helps: [
    line('protein', 'Protein target hit', 'ready', 9, 22, 8), line('bedtime', 'Asleep before 11 PM', 'ready', 7, 19, 11),
    line('steps', '8,000 steps or more', 'sleep', 4, 17, 13),
  ],
  hurts: [
    line('sets', '20 or more sets for legs', 'ready', -11, 6, 24), line('lateMeal', 'Last meal after 9 PM', 'sleep', -6, 9, 21),
    line('kcal', 'Under 2,200 kcal', 'ready', -5, 7, 23),
  ],
  compared: 6, days: 30, leastDays: 5, leastGap: 4,
};
// The week of the picture docs/body/week.png, ending on day `k`.
export const bodyWeek = (k, more = {}) => ({
  ok: true, span: 'week', title: 'Ready dipped after two hard days and was back by Tuesday.',
  marks: [[58, 8.6], [66, 14.8, true], [44, 16.2, true], [31, 4.6], [64, 6.8], [77, 11.1, true], [72, 12.6, true]]
    .map(([ready, load, lift], i) => mark(addDays(k, i - 6), ready, load, lift)),
  habits, ...more,
});
export const bodyMonth = (k, more = {}) => ({
  ok: true, span: 'month', title: 'Ready dipped most after two hard days from Jan 1 and was back by Jan 5.',
  marks: Array.from({ length: 30 }, (_, i) =>
    mark(addDays(k, i - 29), i === 18 ? 29 : 52 + (i * 7) % 26, 3 + (i * 13) % 70 / 5, i % 3 === 0)),
  habits, ...more,
});
export const bodyHalf = (k, more = {}) => ({
  ok: true, span: 'half', title: 'Ready rose from about 52 to about 66 since Jul 18.',
  marks: Array.from({ length: 26 }, (_, i) =>
    ({ ...mark(addDays(k, (i - 25) * 7 - 6), 48 + Math.round(i * .8) + (i * 5) % 7, 7 + (i * 3) % 4 * 2 + .4), to: addDays(k, (i - 25) * 7) })),
  habits, ...more,
});
