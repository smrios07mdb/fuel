// One made-up day of the Body tab, as apple/FuelCore/Sources/FuelCore/BodyScreen.swift hands it to the page: the
// numbers of the pictures in docs/body/. The page tests and the WebKit tests share it. It imports nothing.

// Milliseconds for a time on day `k`, or `days` from it, by the clock where the test runs.
const at = (k, days, hour, minute) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d + days, hour, minute).getTime();
};
const reading = (id, value, usual, diff, tone, more) => ({ id, value, usual, diff, ...(tone && { tone }), ...more });
const part = (id, value, usual, low, high, points) => ({ id, value, usual, low, high, points });

export const bodyDay = (k, more = {}) => ({
  ok: true, k, readings: true,
  sleep: 84, ready: 72, load: 6.3, band: 'Go', loadFrom: 6, loadTo: 8, readyUsual: 63, readyDiff: 9, usualNight: 59,
  asleep: 462 * 60, bed: at(k, -1, 23, 5), wake: at(k, 0, 6, 47),
  workouts: [
    { name: 'Walking', load: 1.2, start: at(k, 0, 7, 30), end: at(k, 0, 8, 5) },
    { name: 'Strength training', load: 5.4, sets: 18, fuel: true, start: at(k, 0, 17, 10), end: at(k, 0, 18, 20) },
  ],
  numbers: [
    reading('hrv', 62, 58, 4, 'good'), reading('resting', 51, 52, -1, 'good'), reading('breathing', 14.1, 14, 0),
    reading('steps', 8420, 9100, -680, 'look'), reading('onTime', 78, 81, -3, 'look', { nights: 7 }),
    reading('burn', 2710, 2640, 70), reading('wrist', 34.6, 34.5, 0.1), reading('vo2max', 46.2, 45.8, 0.4, 'good'),
    { id: 'weight', value: 81.6, usual: 82 }, reading('asleep', 462 * 60, 450 * 60, 720, 'good'),
  ],
  parts: [
    part('hrv', 62, 58, 51, 66, 7), part('resting', 51, 52, 49, 55, 2), part('sleep', 84, 81, 73, 88, 1),
    part('breathing', 14.1, 14, 13.7, 14.3, 0), part('wrist', 0.6, 0, -0.24, 0.24, -1),
  ],
  tonight: { bed: 22 * 60 + 50, wake: 6 * 60 + 45, base: 465, fromLoad: 10 },
  ...more,
});

// Fewer than 7 nights: no number yet, and nothing to set a reading against.
export const learningDay = k => bodyDay(k, {
  ready: undefined, band: undefined, loadFrom: undefined, loadTo: undefined, readyUsual: undefined,
  readyDiff: undefined, learning: true, nights: 4, nightsNeeded: 7,
  numbers: bodyDay(k).numbers.map(({ id, value }) => ({ id, value })),
  parts: bodyDay(k).parts.filter(p => p.id !== 'wrist').map(({ id, value }) => ({ id, value })),
});

export const emptyDay = k => ({
  ok: true, k, readings: false, workouts: [], parts: [], numbers: bodyDay(k).numbers.map(({ id }) => ({ id })),
});
