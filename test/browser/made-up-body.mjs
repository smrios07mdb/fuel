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
  asleep: 462 * 60, needed: 480 * 60, bed: at(k, -1, 23, 5), wake: at(k, 0, 6, 47),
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

// The 7 days up to day `k` as ATP opened gets them (BodyScreen.swift). A null ATP is a day with none.
export const atpDays = (k, ready = [58, 66, 44, 31, 64, 77, 72], title = 'ATP dipped after two hard days and was back by Tuesday.') => ({
  title, marks: ready.map((value, i) => ({ k: addDays(k, i - 6), ...(value != null && { ready: value, band: band(value) }) })),
});
// The live ATP that counts, as the app hands it over (`liveNow`, LiveNumber.swift): `shown` on day `k`, worked out at `at`,
// in milliseconds. Its word is the one FuelCore gives its range.
export const liveNow = (k, at, shown = 64, more = {}) => {
  const ten = Math.round(shown / 10);
  return {
    from: 'iphone', day: k, value: ten * 10, shown, band: ten >= 8 ? 'Charged' : ten >= 5 ? 'Steady' : ten >= 2 ? 'Low' : 'Empty',
    at, read: at - 300_000, activity: 'Lowering', vitals: 'Neutral', sleep: 'Raising', ...more,
  };
};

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
  ok: true, span: 'week', title: 'ATP dipped after two hard days and was back by Tuesday.',
  marks: [[58, 8.6], [66, 14.8, true], [44, 16.2, true], [31, 4.6], [64, 6.8], [77, 11.1, true], [72, 12.6, true]]
    .map(([ready, load, lift], i) => mark(addDays(k, i - 6), ready, load, lift)),
  habits, ...more,
});
export const bodyMonth = (k, more = {}) => ({
  ok: true, span: 'month', title: 'ATP dipped most after two hard days from Jan 1 and was back by Jan 5.',
  marks: Array.from({ length: 30 }, (_, i) =>
    mark(addDays(k, i - 29), i === 18 ? 29 : 52 + (i * 7) % 26, 3 + (i * 13) % 70 / 5, i % 3 === 0)),
  habits, ...more,
});
export const bodyHalf = (k, more = {}) => ({
  ok: true, span: 'half', title: 'ATP rose from about 52 to about 66 since Jul 18.',
  marks: Array.from({ length: 26 }, (_, i) =>
    ({ ...mark(addDays(k, (i - 25) * 7 - 6), 48 + Math.round(i * .8) + (i * 5) % 7, 7 + (i * 3) % 4 * 2 + .4), to: addDays(k, (i - 25) * 7) })),
  habits, ...more,
});

// The Sleep page (docs/today-pages/06-sleep.png): a short night, 6:48 asleep of the 8:00 needed. `sleepDay` is that day as
// Today has it, and `bodySleep` is what BodySleep.swift in apple/FuelCore hands the page for it.
export const sleepDay = (k, more = {}) => bodyDay(k, {
  sleep: 62, asleep: 408 * 60, bed: at(k, -1, 23, 20), wake: at(k, 0, 7, 9),
  tonight: { bed: 22 * 60 + 45, wake: 6 * 60 + 45, base: 450, fromLoad: 30 }, ...more,
});
// Hours asleep of the last 7 nights, in minutes, last night at the end
const NIGHTS = [444, 426, 378, 445, 450, 440, 408];
export const bodySleep = (k, day = sleepDay(k), more = {}) => {
  const night = day.sleep != null;
  const hours = i => (i === 6 && !night ? null : NIGHTS[i] * 60);
  const week = NIGHTS.map((_, i) => ({ k: addDays(k, i - 6), value: hours(i) }));
  const month = Array.from({ length: 30 }, (_, i) => week[i - 23] ?? { k: addDays(k, i - 29), value: NIGHTS[(i * 3) % 6] * 60 });
  const half = Array.from({ length: 26 }, (_, i) => ({ k: addDays(k, (i - 25) * 7 - 6), to: addDays(k, (i - 25) * 7), value: NIGHTS[(i * 5) % 6] * 60 }));
  const title = night ? 'Under 7:10 asleep on 3 of the last 7 nights.' : 'No night to add. The six nights before are below.';
  return {
    ok: true, k, line: 430 * 60,
    ...(night && {
      score: day.sleep, usual: 70, diff: day.sleep - 70, low: 62, high: 78, asleep: day.asleep, inBed: 469 * 60, awake: 61 * 60, fell: day.bed, bed: day.bed, wake: day.wake,
      usualBed: 22 * 60 + 50, bedOff: 30,
      parts: [{ id: 'hours', points: 73, of: 100 }, { id: 'late', points: -2, of: 0 }, { id: 'broken', points: -9, of: 0 }],
      stages: { deep: 62 * 60, core: 230 * 60, rem: 116 * 60, awake: 61 * 60 },
      usualStages: { deep: 15, core: 53, rem: 24, awake: 8, other: 0, above: ['awake'], below: [] },
      need: { total: 480, start: 430, load: 30, short: 20, naps: 0, yesterday: 12.8, usualLoad: 11.6, reason: 'short' },
      costs: [{ id: 'hours', points: 23 }, { id: 'broken', points: 9 }], also: [],
    }),
    week: { marks: week, title }, month: { marks: month, title: 'Under 7:10 asleep on 3 of the last 30 nights.' },
    half: { marks: half, title: 'Under 7:10 asleep in 8 of the last 26 weeks.' },
    last7: { id: 'sleep', value: 69, usual: 70, diff: -1 }, last30: { id: 'sleep', value: 70, usual: 68, diff: 2 },
    ...more,
  };
};

// The mornings of docs/design/dec29-sleep-causes (pictures 01, 02 and 07), each as the Sleep rule gives it: a bad night,
// an ordinary one and a good one. `night`: minutes asleep and needed, minutes asleep after the usual of 11:10 PM,
// minutes awake. `parts`: the points of hours, bedtime and time awake. `sleepMorning` gives the day and its Sleep page.
const HEART = { id: 'heart', minutes: 130, usual: 50 };
const MORNINGS = {
  bad: { score: 45, night: [375, 490, 80, 40], parts: [57, -8, -4], costs: [{ id: 'hours', points: 34 }, { id: 'late', points: 8 }], also: [HEART],
    need: { load: 40, short: 20, yesterday: 14.5, reason: 'hard' } },
  ordinary: { score: 80, night: [410, 455, 10, 20], parts: [82, 0, -2], costs: [{ id: 'hours', points: 18 }], need: { load: 25, short: 0, yesterday: 11.6 } },
  good: { score: 96, night: [445, 455, 5, 12], parts: [96, 0, 0], costs: [], need: { load: 25, short: 0, yesterday: 11.6 } },
  awake: { score: 75, night: [445, 455, 55, 65], parts: [96, -8, -13], costs: [{ id: 'broken', points: 13 }, { id: 'late', points: 8 }], need: { load: 25, short: 0, yesterday: 11.6 } },
  early: { score: 95, night: [455, 455, -190, 12], parts: [100, -5, 0], costs: [{ id: 'early', points: 5 }], need: { load: 25, short: 0, yesterday: 11.6 } },
};
export const sleepMorning = (k, name, more = {}) => {
  const m = MORNINGS[name], [asleep, needed, off, awake] = m.night, fell = at(k, -1, 23, 10) + off * 60000, wake = fell + (asleep + awake) * 60000;
  const day = sleepDay(k, { sleep: m.score, asleep: asleep * 60, bed: fell, wake });
  return { day, sleep: bodySleep(k, day, {
    usual: 70, diff: m.score - 70, inBed: (asleep + awake) * 60, awake: awake * 60, usualBed: 23 * 60 + 10, bedOff: off,
    parts: ['hours', 'late', 'broken'].map((id, i) => ({ id, points: m.parts[i], of: i ? 0 : 100 })),
    stages: { deep: 50 * 60, core: (asleep - 160) * 60, rem: 110 * 60, awake: awake * 60 },
    need: { total: needed, start: 430, naps: 0, usualLoad: 11.6, ...m.need }, costs: m.costs, also: m.also || [], ...more,
  }) };
};

// One health reading's page, as apple/FuelCore/Sources/FuelCore/BodyReading.swift hands it to the page: the tile of
// `day` itself, with the weeks of the pictures in docs/today-pages/.
const WEEKS = {
  hrv: [58, 56, 50, 46, 55, 61, 62], resting: [52, 53, 55, 57, 54, 52, 51], breathing: [14, 14.2, 14.3, 14.4, 14.2, 14.1, 14.1],
  onTime: [83, 80, 58, 68, 83, 82, 78], steps: [11600, 12300, 11800, 6200, 7900, 10400, 8420],
  burn: [2610, 2930, 3050, 2280, 2390, 2760, 2710], wrist: [34.5, 34.4, 34.6, 34.7, 34.5, 34.4, 34.6],
};
const RANGES = {
  hrv: [53, 64], resting: [50, 54], breathing: [13.8, 14.5], onTime: [74, 88], steps: [9300, 12600], burn: [2480, 2820],
  wrist: [34, 35],
};
const TITLES = {
  hrv: 'Back above your usual after a low of 46 ms on Saturday.', resting: 'Back down to 51 bpm after a high of 57 on Saturday.',
  breathing: 'Level all week, between 14.0 and 14.4.', onTime: 'Furthest off on Friday, at 58%.',
  steps: 'Under your usual on 3 of the last 6 days.', burn: 'Highest on Friday, at 3,050 kcal.',
  wrist: 'Level all week, between 34.4 and 34.7 °C.',
};
const LAST = { // the last 7 days against the usual, and the last 30 against the 30 before
  hrv: [[55, -3], [58, 1]], resting: [[53, 1], [52, 0]], breathing: [[14.2, 0.2], [14.1, 0]], onTime: [[78, -3], [81, 2]],
  steps: [[10000, -1200], [11200, 400]], burn: [[2670, 30], [2640, -20]], wrist: [[34.5, 0], [34.5, 0]],
};
// Steps and burn through the day, as the pictures draw them: the running total at the end of each hour, of today up to
// the last read at 2:10 PM and of a usual day up to midnight.
const BY_HOUR = {
  steps: {
    today: [0, 0, 0, 0, 0, 0, 0, 150, 3900, 4600, 4900, 5200, 5700, 7500, 8300],
    usual: [0, 0, 0, 0, 0, 0, 0, 400, 2600, 4300, 5200, 5900, 6800, 8100, 9000, 9600, 9800, 10150, 10500, 10750, 11000, 11050, 11100, 11150, 11200],
  },
  burn: {
    today: [0, 70, 140, 210, 280, 350, 420, 480, 720, 830, 900, 975, 1050, 1450, 1620],
    usual: [0, 70, 140, 210, 280, 350, 420, 530, 640, 760, 880, 1015, 1150, 1350, 1540, 1720, 1830, 2005, 2180, 2290, 2400, 2460, 2520, 2580, 2640],
  },
};
export const byClock = (id, now, upTo = 850) => ({
  upTo,
  ...(now.value != null && {
    line: [...BY_HOUR[id].today.map((value, h) => ({ at: h * 60, value: Math.min(value, now.value) })), { at: upTo, value: now.value }],
  }),
  ...(now.usual != null && { usual: BY_HOUR[id].usual }),
});

export const bodyReading = (k, id, day = bodyDay(k), more = {}) => {
  const now = day.numbers.find(n => n.id === id);
  const reply = { ok: true, id, k, now };
  if (id === 'weight') return { ...reply, ...more };
  if (id === 'vo2max') {
    const months = [44.6, 45, 45.2, 45.6, 45.8, now.value ?? null].map((value, i) => {
      const [y, m] = k.split('-').map(Number);
      const first = new Date(Date.UTC(y, m - 6 + i, 1)).toISOString().slice(0, 10);
      return { k: first, to: i === 5 ? k : first.slice(0, 8) + '28', value };
    });
    const month = Array.from({ length: 30 }, (_, i) => ({ k: addDays(k, i - 29), value: i % 9 === 2 ? 45.4 + (i % 4) / 5 : null }));
    return {
      ...reply, count: 14, before: { k: addDays(k, -18), value: 45.8 },
      month: { marks: month, title: 'Level since Dec 19, at 46.0.' }, half: { marks: months, title: 'Up 1.6 since August.' }, ...more,
    };
  }
  const grows = id === 'steps' || id === 'burn';
  const week = WEEKS[id].map((value, i) => ({ k: addDays(k, i - 6), value: i === 6 ? now.value ?? null : value, ...(grows && i === 6 && { soFar: true }) }));
  const month = Array.from({ length: 30 }, (_, i) => {
    const day = week[i - 23];
    return day ?? { k: addDays(k, i - 29), value: WEEKS[id][(i * 3) % 6] };
  });
  const half = Array.from({ length: 26 }, (_, i) => ({ k: addDays(k, (i - 25) * 7 - 6), to: addDays(k, (i - 25) * 7), value: WEEKS[id][(i * 5) % 6] }));
  const [low, high] = RANGES[id];
  const against = ([value, diff]) => ({ id, value, usual: Math.round((value - diff) * 10) / 10, diff });
  const title = now.value == null ? 'No reading today. The six days before are below.' : TITLES[id];
  return {
    ...reply, low, high, ...(grows && { full: id === 'steps' ? 11200 : 2640, clock: byClock(id, now) }), ...(id === 'burn' && now.value != null && { rest: 1810, moving: now.value - 1810 }),
    week: { marks: week, title }, month: { marks: month, title: 'Level all month, inside your normal range.' },
    half: { marks: half, title: 'Level over 6 months.' },
    last7: against(LAST[id][0]), last30: against(LAST[id][1]), ...more,
  };
};

// "What moved it" on a reading's page and on Sleep, as apple/FuelCore/Sources/FuelCore/BodyMoved.swift hands it to the
// page. Its sentences are that file's own, on the made-up days of the pictures 03, 04 and 06 in docs/today-pages/.
const PATTERN = 'A pattern from the 30 days before, not proof.';
const cause = (id, name, detail, change, tone, withIt, without) => ({ id, name, detail, change, ...(tone && { tone }), with: withIt, without });
const hours = (from, to, name, detail, value, change, tone) => ({ id: 'hours', name, detail, value, change, ...(tone && { tone }), from, to });
const MOVED = {
  hrv: ['An easy day yesterday is the likely reason.', PATTERN, [
    cause('load', 'Easy day yesterday', 'Load 6.8, usual 11.6. After days like it: 9 ms higher, 9 days against 21.', 9, 'good', 9, 21),
    cause('asleep', 'A short night', '6:48 asleep. On nights under 7 hours: 8 ms lower, 8 nights against 22.', -8, 'look', 8, 22),
    cause('meal', 'Last meal at 7:40 PM', 'After a last meal before 8 PM: 7 ms higher, 12 days against 14.', 7, 'good', 12, 14),
  ]],
  resting: ['An easy day yesterday is the likely reason.', PATTERN, [
    cause('load', 'Easy day yesterday', 'Load 6.8, usual 11.6. After days like it: 3 bpm lower, 9 days against 21.', -3, 'good', 9, 21),
    cause('meal', 'Last meal at 7:40 PM', 'After a last meal before 8 PM: 2 bpm lower, 12 days against 14.', -2, 'good', 12, 14),
  ]],
  breathing: ['Hard days on Sunday and Monday are the likely reason.', PATTERN, [
    cause('hardDays', 'Hard days on Sunday and Monday', 'Load 14.8 and 16.2. After a hard day in the two days before: 0.4 a minute higher, 9 days against 17.', .4, 'look', 9, 17),
  ]],
  onTime: ['Friday and Saturday pulled it down.', 'Each night is held against your usual times then, the mean of the 14 nights before.', k => [
    { id: 'night', name: 'To Friday, Jan 11', detail: 'Bed 11:48 PM, up 7:28 AM.', value: 58, tone: 'look', k: addDays(k, -4) },
    { id: 'night', name: 'To Saturday, Jan 12', detail: 'Bed 11:35 PM, up 7:17 AM.', value: 68, tone: 'look', k: addDays(k, -3) },
    { id: 'night', name: 'Last night', detail: 'Bed 11:20 PM, up 7:09 AM.', value: 78, k },
  ]],
  steps: ['9 AM to 12 PM put you behind.', 'Steps are kept as one total an hour.', [
    hours(9, 12, '9 AM to 12 PM', 'Your usual is 2,500.', 1100, -1400, 'look'),
    hours(7, 9, '7 to 9 AM', 'Walking was in these hours. Your usual is 3,900.', 4950, 1050, 'good'),
  ]],
  burn: ['12 to 2 PM put you ahead.', 'Totals are by the hour, at rest included.', [
    hours(12, 14, '12 to 2 PM', 'Your mTOR workout was in these hours. Your usual is 390.', 570, 180),
    hours(7, 9, '7 to 9 AM', 'Walking was in these hours. Your usual is 220.', 370, 150),
  ]],
  sleep: ['An early last meal is the likely reason.', PATTERN, [
    cause('meal', 'Last meal at 7:40 PM', 'After a last meal before 8 PM: 6 points higher, 12 days against 14.', 6, 'good', 12, 14),
  ]],
};
export const bodyMoved = (k, id, more = {}) => {
  const [title, note, rows] = MOVED[id];
  return { ok: true, id, k, title, rows: typeof rows === 'function' ? rows(k) : rows, note, ...more };
};
// The mornings of docs/design/dec29-sleep-causes (pictures 03, 04 and 07): asleep at 12:30 AM, 1:20 after the usual. The
// bedtime row counts 90 days. On resting heart rate the late and the short nights were mostly the same nights.
const BEDTIME = 'Patterns from your own nights, not proof. Bedtime is counted over 90 days, the others over 30.';
const bedtime = (unit, change, word) => cause('bedtime', 'Asleep at 12:30 AM',
  `1:20 after your usual of 11:10 PM. On nights over 60 minutes after your usual: ${Math.abs(change)} ${unit} ${word}, 12 nights against 78.`, change, 'look', 12, 78);
const LATE = {
  hrv: ['A late bedtime is the likely reason.', [
    bedtime('ms', -7, 'lower'),
    cause('load', 'Hard day yesterday', 'Load 14.5, usual 11.6. After days like it: 5 ms lower, 9 days against 21.', -5, 'look', 9, 21),
  ]],
  resting: ['A late bedtime or a short night is the likely reason.', [
    bedtime('bpm', 4, 'higher'),
    { ...cause('asleep', 'A short night', '6:15 asleep. On nights under 7 hours: 3 bpm higher, 9 nights against 21.', 3, 'look', 9, 21), mostlyAs: 'Asleep at 12:30 AM' },
  ]],
};
export const lateMoved = (k, id) => ({ ok: true, id, k, title: LATE[id][0], rows: LATE[id][1], note: BEDTIME });
// with no reason to name
export const nothingMoved = (k, id, title = 'Nothing stands out.') => ({ ok: true, id, k, title, rows: [] });

// The page behind the Load heart, as apple/FuelCore/Sources/FuelCore/BodyLoad.swift hands it to the page: the made-up
// day of the picture docs/today-pages/07-load.png, at 2:10 PM.
export const loadDay = (k, more = {}) => bodyDay(k, {
  workouts: [
    { name: 'Walking', load: 3.4, start: at(k, 0, 7, 30), end: at(k, 0, 8, 5) },
    { name: 'Strength training', load: 9.8, sets: 18, fuel: true, start: at(k, 0, 11, 48), end: at(k, 0, 12, 58) },
  ],
  tonight: { bed: 22 * 60 + 50, wake: 6 * 60 + 45, base: 465, fromLoad: 0 },
  ...more,
});
const DAY_LINE = [0, 0, 0, 0, 0, 0, 0, .2, 3, 3.6, 4.5, 5.6, 6.4, 12.2, 12.5];
const USUAL_LINE = [0, 0, 0, 0, 0, 0, .2, 1.8, 3.4, 4.2, 4.8, 5.4, 6, 6.5, 7, 7.6, 8.4, 9.4, 10.4, 11, 11.3, 11.5, 11.6, 11.6, 11.6];
const WEEK_LOADS = [[8.6], [14.8, true], [16.2, true], [4.6], [11.1], [6.8], [12.6]];
export const bodyLoad = (k, day = loadDay(k), more = {}) => {
  const walk = day.workouts.find(w => w.name === 'Walking'), lift = day.workouts.find(w => w.fuel);
  const session = (w, minutes, share) => w && { name: w.name, start: w.start, end: w.end, ...(w.fuel && { fuel: true, sets: w.sets }), load: w.load, minutes, share };
  const week = WEEK_LOADS.map(([value, over], i) => ({
    k: addDays(k, i - 6), value: i === 6 ? day.load ?? null : value, ...(over && { over }), ...(i === 6 && { soFar: true }),
  }));
  const month = Array.from({ length: 30 }, (_, i) => week[i - 23] ?? { k: addDays(k, i - 29), value: 8 + (i * 7) % 9, ...(i % 11 === 3 && { over: true }) });
  const half = Array.from({ length: 26 }, (_, i) => ({ k: addDays(k, (i - 25) * 7 - 6), to: addDays(k, (i - 25) * 7), value: 9 + Math.round(i / 6) + (i * 5) % 3 / 2 }));
  const lastAt = 14 * 60 + 10;
  return {
    ok: true, k, load: day.load, band: day.band, loadFrom: day.loadFrom, loadTo: day.loadTo,
    usual: 11.6, days: 30, need: 7, spread: 2.9, plain: true, sleepMinutes: 29, walk: .3,
    ...(day.load != null && {
      line: [...DAY_LINE.map((load, i) => ({ at: i * 60, load })), { at: lastAt, load: day.load }],
      sessions: [session(lift, 70, 53), session(walk, 35, 8)].filter(Boolean), rest: 39,
      ...(lift && { reached: { at: at(k, 0, 12, 58), during: session(lift, 70, 53) } }),
    }),
    usualLine: USUAL_LINE.map((load, i) => ({ at: i * 60, load })),
    week: { marks: week, title: 'Over your aim on 2 of the last 7 days.' },
    month: { marks: month, title: 'Over your aim on 5 of the last 30 days.' },
    half: { marks: half, title: 'Up from about 9.6 to about 13.2 since Jul 17.' },
    last7: { id: 'load', value: 10.2, usual: 11.6, diff: -1.4 }, last30: { id: 'load', value: 11.6, usual: 11, diff: .6 },
    ...more,
  };
};

// One workout's page, as apple/FuelCore/Sources/FuelCore/BodyWorkout.swift hands it to the page, for a workout of
// `day` itself: the walk and the lifting of the pictures in docs/today-pages/. A made-up person, whose heart rate
// counts from 84 bpm and is hard from 129. `limits` in `more` stands for Apple's zones: without it they are mTOR's own.
const OWN_LIMITS = [84, 103, 129, 154];
const WORKOUTS = {
  Walking: {
    beats: [76, 79, 82, ...Array.from({ length: 29 }, (_, i) => i === 17 ? 111 : 101 + (i * 3) % 8), 83, 80, 78],
    heartLoad: 3.4, lifting: 0, usual: 3.1, last: [3.1, 2.9, 3.3],
  },
  'Strength training': {
    // ten minutes of sets and rests, seven times over
    beats: Array.from({ length: 70 }, (_, i) => [78, 90, 106, 122, 108, 82, 100, 133 + i % 6, 116, 94][i % 10]),
    heartLoad: 9.6, lifting: 48, usual: 10.9, last: [10.4, 11.8, 10.9],
  },
};
// The zones of these minutes, as the app sorts them. Resting is 54 and top 179, by the two limits above.
export const zonesOf = (beats, limits = OWN_LIMITS) => [undefined, ...limits].map((from, i) => {
  const inside = beats.filter(v => v != null && limits.filter(at => Math.round(v) >= at).length === i), counted = inside.filter(v => v >= 84);
  const points = counted.reduce((sum, v) => { const x = (v - 54) / 125; return sum + x * .64 * Math.exp(4 * x); }, 0);
  return { from, minutes: inside.length, counted: counted.length, points: Math.round(points * 10) / 10 };
});
export const bodyWorkout = (day, name, { limits, ...more } = {}) => {
  const workout = day.workouts.find(w => w.name === name), shape = WORKOUTS[name] || WORKOUTS.Walking;
  const beats = more.beats || shape.beats, known = beats.filter(v => v != null);
  return {
    ok: true, k: day.k, start: workout.start, name, load: workout.load,
    minutes: beats.length, covered: known.length, beats,
    mean: Math.round(known.reduce((a, b) => a + b, 0) / known.length), top: Math.max(...known),
    countsFrom: 84, zones: zonesOf(beats, limits), ...(limits && { appleZones: true }), hard: known.filter(v => v >= 129).length, hardFrom: 129,
    heartLoad: shape.heartLoad,
    lifting: shape.lifting, liftingPoints: 2.4,
    usual: shape.usual, usualCount: 6, usualNeeded: 3, usualDays: 30,
    last: shape.last.map((load, i) => ({ k: addDays(day.k, [-3, -7, -10][i]), load })), lastDays: 90,
    ...more,
  };
};

// Body age of a made-up man of exactly 40 (BodyAge.Reply): the example of docs/design/jan01-body-age. His rows add up.
const aged = (id, half, month, target, years) => ({ id, half, month, target, years, monthYears: years, days: 182 });
export const bodyAgeReply = (week, more = {}) => ({
  ok: true, week, age: 37.1, real: 40, diff: -2.9, estimate: true, pace: 0.5, paceUnproven: true, monthAge: 36.7,
  inputs: [
    aged('sleep', 6.5, 6.67, 7, 0.6), aged('onTime', 65, 69, 70, 0.5), aged('steps', 9000, 9600, 8000, -0.2),
    aged('easy', 180, 195, 88, -0.6), aged('hard', 20, 18, 9, 0), aged('lift', 90, 100, 40, -1.2),
    aged('vo2max', 42, 43, 40, -0.6), aged('resting', 54, 53, 60, -0.7), aged('lean', 82, 82, 79, 0),
  ],
  levelYears: -0.7, hrv: { half: 58, month: 61 }, missing: [], monthMissing: [], why: [], levelDay: week, ...more,
});
// With no age: `why` says what stands in the way. No row has years, and none a target without a birth date.
export const noAge = (week, why, more = {}) => {
  const full = bodyAgeReply(week);
  const { age, real, diff, pace, monthAge, levelYears, ...rest } = full;
  return { ...rest, inputs: full.inputs.map(({ years, monthYears, ...n }) => n), why, ...more };
};
// Nine days of the watch, of the 15 an age needs.
export const fewDays = (week, first) => noAge(week, ['missingInputs'], {
  real: 40, leastDays: 15, firstDay: first, missing: ['sleep', 'onTime', 'steps', 'easy', 'hard', 'lift', 'resting'],
  inputs: ['sleep', 'onTime', 'steps', 'easy', 'hard', 'lift', 'vo2max', 'resting', 'lean']
    .map(id => ({ id, days: id === 'onTime' ? 9 : id === 'vo2max' ? 0 : 12 })),
});
