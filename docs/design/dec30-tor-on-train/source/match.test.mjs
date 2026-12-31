// node --test docs/design/dec30-tor-on-train/source/
// Common gym names only. No real program, log or list is in here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, GROUPS } from './poses.mjs';
import { drawingByName, drawingFor, RULE_DRAWINGS } from './match.mjs';
import { squatBar } from './poses-legs.mjs';
import { inclineRaise } from './poses-push.mjs';
import { patch, sweat } from './parts.mjs';

const KNOWN = new Set(Object.keys(EXERCISES));
const MUSCLES = ['Chest', 'Front delts', 'Side delts', 'Rear delts', 'Triceps', 'Biceps', 'Forearms', 'Lats', 'Upper back', 'Traps', 'Lower back', 'Abs', 'Glutes', 'Quads', 'Hamstrings', 'Adductors', 'Calves'];

// a name as a gym would write it, and the drawing it must find
const NAMES = {
  'Bench Press': 'bench', 'Barbell Bench Press': 'bench', 'Dumbbell Bench Press': 'db-bench', 'Flat DB Press': 'db-bench', 'Low Incline DB Press': 'db-incline-low',
  'Incline Dumbbell Press': 'db-incline', 'Decline DB Press': 'db-decline', 'Close-Grip EZ-Bar Bench Press': 'close-bench', 'Dumbbell Flyes': 'db-fly', 'DB Flye': 'db-fly',
  'Low-Incline Dumbbell Fly': 'db-fly-incline', 'Push-Up': 'pushup', 'Push Ups': 'pushup', 'Banded Pushup': 'pushup-banded', 'Weighted Deficit Push-Up': 'pushup-deficit',
  'Close-Grip Deficit Push-Up': 'pushup-close-deficit', 'Diamond Push Up': 'pushup-diamond', 'Close-Grip Dip': 'dip', 'Triceps Dips': 'dip', 'Weighted Dip': 'dip-chest', 'Bench Dip': 'dip-bench',
  'Seated DB Shoulder Press': 'shoulder-press', 'Incline DB Shoulder Press': 'shoulder-press-incline', 'Arnold Press': 'arnold-press', 'Seated Press and Lateral Raise': 'press-raise',
  'Dumbbell Lateral Raise': 'lateral-raise', 'Standing Lateral Raises': 'lateral-raise', 'Full ROM Lateral Raise': 'lateral-raise-full', 'Lean-In Lateral Raise': 'lateral-raise-lean',
  'Side-Lying Lateral Raise': 'lateral-raise-lying', 'Incline Dumbbell Lateral Raise': 'lateral-raise-incline', 'Resistance Band Lateral Raise': 'lateral-raise-band', 'DB Shrugs': 'shrug',
  'EZ-Bar Upright Row': 'upright-row', 'EZ-Bar Skull Crusher': 'skull', 'Skull Crushers': 'skull', 'DB Skull Crusher': 'skull-db', 'EZ Skull Crusher Behind the Head': 'skull-behind', 'Dumbbell Pullover': 'pullover',
  'Lat Pulldown': 'pulldown', 'Lat Pull-Down': 'pulldown', 'Pull-Up': 'pullup', 'Medium-Grip Pull Ups': 'pullup', 'Wide-Grip Pull-Up': 'pullup-wide', 'Neutral-Grip Pullup': 'pullup-neutral',
  'Chin-Up': 'chinup', 'Weighted Pull-Up': 'pullup-weighted', 'Inverted Row': 'inverted-row', 'One-Arm Dumbbell Row': 'row-one-arm', '1-Arm DB Row': 'row-one-arm',
  'Kroc Row': 'row-kroc', 'Single-Arm Dumbbell Row, Arm Out': 'row-one-arm-out', 'Chest-Supported Dumbbell Row': 'row-chest', 'Trap-3 Raise': 'trap3-raise',
  'Bent-Over Reverse Dumbbell Fly': 'rear-fly', 'Seated Reverse Fly': 'rear-fly-seated', 'Chest-Supported Rear-Delt Fly': 'rear-fly-bench', 'Face Pull': 'face-pull', 'Facepulls': 'face-pull',
  'Straight-Arm Pulldown': 'straight-arm-pulldown', '45° Back Extension': 'back-extension', '45 deg Back Extensions': 'back-extension',
  'EZ-Bar Curl': 'curl-ez', 'EZ Bar Curls': 'curl-ez', 'Reverse-Grip EZ-Bar Curl': 'curl-ez-reverse', 'Dumbbell Curl': 'curl-db', 'Standing DB Curl': 'curl-db', 'Alternating Dumbbell Curl': 'curl-alternating',
  'Hammer Curl': 'curl-hammer', 'DB Preacher Curl': 'curl-preacher', '45° Preacher Curl': 'curl-preacher-45', 'Hammer Preacher Curl': 'curl-preacher-hammer',
  'EZ-Bar Preacher Curl, Bottom Two Thirds': 'curl-preacher-ez-low', 'Incline Dumbbell Curl': 'curl-incline', 'Spider Curl': 'curl-spider', 'Concentration Curl': 'curl-concentration',
  'Lying Dumbbell Curl': 'curl-lying', 'Flat Bench Dumbbell Curl': 'curl-lying', 'Dumbbell Wrist Curl': 'wrist-curl', 'Seated EZ-Bar Overhead Extension': 'overhead-extension-ez',
  'Seated DB French Press': 'overhead-extension-db', 'Overhead Dumbbell Extension': 'overhead-extension-db', 'One-Arm Overhead Extension': 'overhead-extension-one-arm',
  'Single-Arm Dumbbell Extension': 'overhead-extension-one-arm', 'Tricep Kickbacks': 'kickback', 'Triceps Kick-Back': 'kickback',
  'Back Squat': 'squat', 'Squat': 'squat', 'Goblet Squat': 'goblet-squat', 'Belt Squat': 'belt-squat', 'DB Bulgarian Split Squat': 'split-squat', 'DB Reverse Lunge': 'reverse-lunge',
  'Dumbbell Lunges': 'lunge', 'Walking Lunge': 'lunge', 'Curtsy Lunge': 'curtsy-lunge', 'Dumbbell Step Up': 'step-up', 'Step-Ups': 'step-up', 'Pistol Squat': 'pistol-squat',
  'Sissy Squat': 'sissy-squat', 'Reverse Nordic': 'reverse-nordic', 'Leg Extension': 'leg-extension', 'Leg Extensions': 'leg-extension', 'Seated Leg Curl': 'leg-curl-seated',
  'Lying Leg Curl': 'leg-curl-lying', 'Leg Curls': 'leg-curl-lying', 'DB RDL': 'rdl', 'Dumbbell Romanian Deadlift': 'rdl', 'Hip Thrust': 'hip-thrust', 'Single-Leg Hip Thrust': 'hip-thrust-one-leg',
  'Dumbbell Single Leg Hip Thrusts': 'hip-thrust-one-leg', 'Frog Pumps': 'frog-pump', 'Belt-Loaded Standing Calf Raise': 'calf-raise', 'Single-Leg DB Calf Raise': 'calf-raise-one-leg',
  'Seated Calf Raises': 'calf-raise-seated', 'DB Calf Jumps': 'calf-jump', 'Copenhagen Hip Adduction': 'copenhagen', 'Lateral Band Walk': 'band-walk', "Farmer's Walk": 'farmer-walk',
  'Hanging Leg Raise': 'hanging-leg-raise', 'Hanging Knee Raises': 'hanging-knee-raise', 'Ab Wheel Rollout': 'ab-wheel', 'GHD Sit-Up': 'ghd-situp', 'Decline Weighted Sit-Up': 'decline-situp',
  'Pallof Press': 'pallof', 'Stomach Vacuums': 'vacuum', 'Lying Leg Raise': 'lying-leg-raise', 'Lying L-Sit': 'lying-leg-raise',
};

test('a common name finds its drawing', () => {
  for (const [name, want] of Object.entries(NAMES)) assert.equal(drawingByName(name), want, name);
});
test('every drawing is found by a name here, and every rule names a drawing', () => {
  assert.deepEqual([...KNOWN].filter(k => !Object.values(NAMES).includes(k)), []);
  assert.deepEqual([...RULE_DRAWINGS].filter(k => !KNOWN.has(k)), []);
});
test('gear, a second move and remarks do not pick the drawing', () => {
  assert.equal(drawingByName('Hanging Leg Raise (under the stairs)'), 'hanging-leg-raise');
  assert.equal(drawingByName('Hanging Leg Raise (on the pull-up bar)'), 'hanging-leg-raise');
  assert.equal(drawingByName('Leg Extension - with a squat rack nearby'), 'leg-extension');
  assert.equal(drawingByName('Dumbbell Curl + Dip'), 'curl-db');
  assert.equal(drawingByName('Goblet Squat or Lunge'), 'goblet-squat');
  assert.equal(drawingByName('Spider Curl w/ a push-up after'), 'curl-spider');
  assert.equal(drawingByName('TUESDAY: Kroc Row'), 'row-kroc');
});
test('words in brackets or after a dash can pick the kind', () => {
  assert.equal(drawingByName('EZ-Bar Skull Crusher (behind the head)'), 'skull-behind');
  assert.equal(drawingByName('Reverse Dumbbell Fly (chest on a bench)'), 'rear-fly-bench');
  assert.equal(drawingByName('Standing Calf Raise - with a belt'), 'calf-raise');
});
test('a name done another way finds no drawing, not a near one', () => {
  for (const name of ['Leg Press Calf Raise', 'Triceps Pulldown', 'Rope Pulldown', 'Incline Cable Fly', 'Cable Fly', 'Pec Deck Fly', 'Reverse Pec Deck Fly', 'Cable Hammer Curl', 'Machine Preacher Curl',
    'Standing Dumbbell Press', 'Machine Lateral Raise', 'Cable Kickback', 'Barbell Shrug', 'Barbell Upright Row', 'T-Bar Row, chest supported', 'Smith Machine Lunge', 'Assisted Dip', 'Cable Pullover']) assert.equal(drawingByName(name), null, name);
  assert.equal(drawingByName('Seated Dumbbell Press'), 'shoulder-press');
  assert.equal(drawingByName('Single-Leg Curl'), 'leg-curl-lying');
  assert.equal(drawingByName('Single Leg Extension'), 'leg-extension');
});
test('an exercise with no drawing finds none', () => {
  for (const name of ['Leg Press', 'Cable Crossover', 'Hack Squat', 'Standing Calf Raise', 'Machine Chest Press', 'Deadlift', 'Plank', 'Cable Lateral Raise', '']) assert.equal(drawingByName(name), null, name);
});
test('the word in the program file is tried second', () => {
  assert.equal(drawingFor({ name: 'Sofa lift', drawing: 'curl-spider' }, KNOWN), 'curl-spider');
  assert.equal(drawingFor({ name: 'Hammer Curl', drawing: 'curl-spider' }, KNOWN), 'curl-hammer');
  assert.equal(drawingFor({ name: 'Sofa lift', drawing: 'no-such-drawing' }, KNOWN), null);
  assert.equal(drawingFor({ name: 'Sofa lift' }, KNOWN), null);
});
test('the squat bar stays over the middle of the feet, and the thighs end level', () => {
  for (let t = 0; t <= 1.001; t += .05) { const { bar, toe } = squatBar(t); assert.ok(Math.abs(bar[0] - (toe[0] + 2)) < .01, `at ${t}`); }
  const { hip, toe } = squatBar(1), gap = Math.hypot(toe[0] - hip[0], toe[1] - hip[1]), along = gap / 2, off = Math.sqrt(13.5 * 13.5 - along * along);
  const knee = [hip[0] + (toe[0] - hip[0]) / gap * along + (toe[1] - hip[1]) / gap * off, hip[1] + (toe[1] - hip[1]) / gap * along - (toe[0] - hip[0]) / gap * off];
  assert.ok(Math.abs(knee[1] - hip[1]) < 3, `the knee is ${(knee[1] - hip[1]).toFixed(1)} from level with the hip`);
});
test('the incline lateral raise shows the shoulder muscle from start to end', () => {
  for (let i = 0; i <= 100; i++) {
    const t = i / 100, { hand, r, muscle: m } = inclineRaise(t);
    // the .9 and .8 are half the outline of the dumbbell and of the muscle
    const gap = Math.hypot(hand[0] - m.at[0], hand[1] - m.at[1]) - (r + .9) - (Math.max(m.rx, m.ry) + .8);
    assert.ok(gap > 0, `the dumbbell covers the muscle at ${t}`);
    // only the drop of sweat, well away from it, is painted after the muscle, so the arm does not cross it
    const [, after] = EXERCISES['lateral-raise-incline'].draw(t).split(patch(m.at, m.rx, m.ry, m.turn));
    assert.equal(after, (t > .5 ? sweat(20, 20) : '') + '</g>', `something is painted over the muscle at ${t}`);
  }
});
test('every drawing has a name, a start, an end and a real muscle, and draws', () => {
  const names = new Set();
  for (const [key, e] of Object.entries(EXERCISES)) {
    assert.ok(e.name && e.start && e.end, key);
    assert.ok(MUSCLES.includes(e.muscle), `${key}: ${e.muscle}`);
    assert.ok(!names.has(e.name), `${key}: the name ${e.name} is used twice`); names.add(e.name);
    for (const t of [0, .25, .5, .75, 1]) for (const o of [{}, { back: true }, { path: false }]) assert.doesNotMatch(e.draw(t, o), /NaN|undefined|Infinity/, `${key} at ${t}`);
  }
  assert.equal(GROUPS.reduce((sum, [, g]) => sum + Object.keys(g).length, 0), KNOWN.size);
});
