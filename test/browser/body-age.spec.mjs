// Body age (page/age.js) in WebKit, as the iPhone app runs it: the row on Today, the page in every state, at every width
// and at the largest text, what VoiceOver reads, and setting the level. All data here is made up.
import { test, expect, audit, bodyPhone, setText, small } from './phone.mjs';
import { bodyAgeReply, bodyDay, fewDays, noAge } from './made-up-body.mjs';

const TODAY = '2030-01-15', WEEK = '2030-01-13';
const LEVEL = { vo2max: 44, day: WEEK, whoopAge: 37.4, read: 37.1 };
// the iPhone's largest text size, and the widths of Sergio's rule: two phones, the iPad mini both ways, two computers
const LARGEST = 53, SIZES = [[320, 693], [390, 844], [744, 1133], [1133, 744], [1280, 800], [2560, 1440]];
const STATES = {
  'with an age': bodyAgeReply(WEEK),
  'with an age and no scale': bodyAgeReply(WEEK, { inputs: bodyAgeReply(WEEK).inputs.map(n => (n.id === 'lean' ? { id: 'lean', days: 0 } : n)) }),
  'with too little data': fewDays(WEEK, '2030-01-27'),
  'with no level': noAge(WEEK, ['noLevel'], { real: 40 }),
  'with no birth date': noAge(WEEK, ['noBirthDate']),
  'while Health is read': noAge(WEEK, ['reading']),
};

async function openToday(context, reply = STATES['with an age']) {
  const phone = await bodyPhone(context);
  await phone.page.evaluate(level => window.fuelBodyAgeLevel(JSON.stringify({ ok: true, level })), LEVEL);
  await phone.answer(bodyDay(TODAY));
  await phone.answerAge(reply);
  await phone.page.evaluate(() => document.fonts.ready);
  return phone;
}
const row = page => page.locator('.hread[data-id="age"]');
async function openAge(context, reply) {
  const phone = await openToday(context, reply);
  await row(phone.page).click();
  await expect(phone.page.getByRole('heading', { level: 1 })).toHaveText('Body age');
  return phone;
}
// values or units that a chip or a chevron lies on
const covered = page => page.locator('.arow').evaluateAll(rows => rows.flatMap(r => {
  const ends = [...r.querySelectorAll('.agechip .chip, .agego svg')].map(e => e.getBoundingClientRect());
  return [...r.querySelectorAll('.agetwo>span, .nm small')].filter(v => ends.some(e => {
    const b = v.getBoundingClientRect();
    return b.right > e.left + 1 && b.left < e.right - 1 && b.bottom > e.top + 1 && b.top < e.bottom - 1;
  })).map(v => v.textContent);
}));

for (const [width, height] of SIZES) {
  test(`every state fits ${width} wide, and Today's row with it`, async ({ context }) => {
    const phone = await openToday(context), { page } = phone;
    await page.setViewportSize({ width, height });
    await expect(row(page)).toContainText('Body age');
    expect(await audit(page, '#app', false), 'Today').toEqual([]);
    await row(page).click();
    for (const [name, reply] of Object.entries(STATES)) {
      await phone.answerAge(reply);
      expect(await audit(page, '#app', false), name).toEqual([]);
      expect(await small(page), name).toEqual([]);
      expect(await covered(page), name).toEqual([]);
    }
  });
}

for (const width of [320, 390, 744]) {
  test(`at the largest text nothing is cut off or covered, ${width} wide`, async ({ context }) => {
    const phone = await openToday(context), { page } = phone;
    await page.setViewportSize({ width, height: 844 });
    await setText(page, LARGEST, 1.2);
    expect(await audit(page, '#app', false), 'Today').toEqual([]);
    await row(page).click();
    await page.locator('details[data-fold="band"] summary').click();
    for (const [name, reply] of Object.entries(STATES)) {
      await phone.answerAge(reply);
      expect(await audit(page, '#app', false), name).toEqual([]);
      expect(await covered(page), name).toEqual([]);
    }
  });
}

// where a row's chip stands against its name
const chipPlace = page => page.locator('.arow').first().evaluate(r => {
  const name = r.querySelector('.nm').getBoundingClientRect(), chip = r.querySelector('.agechip').getBoundingClientRect();
  return chip.top >= name.bottom - 1 ? 'under' : chip.left >= name.right - 1 ? 'beside' : 'over';
});

test('the chip stands beside the name at 390 wide and on the iPad mini, and under it at 320', async ({ context }) => {
  const { page } = await openAge(context);
  expect(await chipPlace(page)).toBe('beside');
  await page.setViewportSize({ width: 744, height: 1133 });
  expect(await chipPlace(page)).toBe('beside');
  await page.setViewportSize({ width: 320, height: 693 });
  expect(await chipPlace(page)).toBe('under');
});

test('the words stand beside the twist at 390 wide, and under it at 320', async ({ context }) => {
  const { page } = await openAge(context);
  const under = () => page.locator('.agehero .side').evaluate(s => s.lastElementChild.getBoundingClientRect().top >= s.querySelector('svg').getBoundingClientRect().bottom - 1);
  expect(await under()).toBe(false);
  await page.setViewportSize({ width: 744, height: 1133 });
  expect(await under()).toBe(false);
  await page.setViewportSize({ width: 320, height: 693 });
  expect(await under()).toBe(true);
});

test('VoiceOver reads the row, the age as an estimate, and each input in words', async ({ context }) => {
  const { page } = await openToday(context);
  await expect(row(page)).toHaveAccessibleName(/Body age.*estimate, against real age.*37\.1 years.*2\.9 years younger than your real age/);
  await row(page).click();
  await expect(page.locator('.agehero .sr')).toHaveText('Body age 37.1 years, an estimate. 2.9 years younger than your real age, 40.0.');
  await expect(page.getByRole('button', { name: 'Hours asleep, a night. 6 months: 6:30 h. 30 days: 6:40 h. Adds 0.6 years. Open Sleep.', exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Pace 0.5x, on a line from minus 1x to 3x' })).toBeVisible();
});

test('the level is typed, refused, set and undone', async ({ context }) => {
  const phone = await openAge(context), { page } = phone;
  await page.locator('details[data-fold="band"] summary').click();
  const field = page.getByLabel('Age in your band’s app, in years'), set = page.getByRole('button', { name: 'Set the level' });
  await field.fill('374');
  await set.click();
  await expect(page.getByRole('alert')).toHaveText('Type an age between 18 and 100, such as 37.4.');
  await field.fill('38.2');
  await set.click();
  await expect.poll(() => phone.ages.at(-1)).toBe('bodyAgeLevel');
  await phone.answerLevel({ ok: true, level: { vo2max: 41, day: WEEK, whoopAge: 38.2, read: 37.1 } });
  await expect(page.locator('details[data-fold="band"]')).toContainText('Level set to 38.2');
  await expect(field).toHaveValue('');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('details[data-fold="band"]')).toContainText('Level set to 37.4');
});

test('with no birth date Health is asked, and the typed one is a field in Settings', async ({ context }) => {
  const phone = await openAge(context, STATES['with no birth date']), { page } = phone;
  await page.getByRole('button', { name: 'Allow it in Health' }).click();
  await expect.poll(() => phone.ages.at(-1)).toBe('bodyBirth');
  await page.getByRole('button', { name: /Type your birth date instead/ }).click();
  await page.getByLabel('Birth date').fill('1990-06-16');
  await page.getByLabel('Birth date').blur();
  expect(await page.evaluate(() => S.profile.birth)).toBe('1990-06-16');
  expect(await audit(page, '#app', false)).toEqual([]);
});
