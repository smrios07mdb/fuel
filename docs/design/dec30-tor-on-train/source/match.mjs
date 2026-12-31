// How an exercise finds its drawing. First the words in its name. If they find nothing, one optional word in the
// program file: "drawing", the word of a drawing in poses.mjs. If that finds nothing either, the card shows no tile.
//
// The name always wins, so a rule must not fit an exercise done another way: better no drawing than a wrong one.
// A rule is [drawing, words the main name must have, words anywhere in the name, words that rule it out].
// "a|b" is either word. The first rule that fits wins, so a narrower rule stands before a wider one.
// The main name is the name without what follows " - ", " w/ ", " + ", " or " and without brackets: gear, a second
// move and remarks are named there, and must not pick the drawing by themselves.
const GEAR = 'cable|machine|pec|deck|rope'; // a name with one of these is done on gear the drawing does not show
const RULES = [
  ['pallof', 'pallof'],
  ['pushup-close-deficit', 'pushup deficit close'], ['pushup-deficit', 'pushup deficit'], ['pushup-diamond', 'pushup diamond|close'],
  ['pushup-banded', 'pushup banded|band'], ['pushup', 'pushup'],
  ['dip-bench', 'dip bench'], ['dip', 'dip close|triceps', '', 'machine|assisted'], ['dip-chest', 'dip', '', 'machine|assisted'],
  ['pullup-weighted', 'pullup weighted'], ['pullup-wide', 'pullup wide'], ['pullup-neutral', 'pullup neutral'], ['chinup', 'chinup'], ['pullup', 'pullup'],
  ['inverted-row', 'row inverted'], ['row-chest', 'row chest supported', '', 'machine|cable|tbar'], ['row-kroc', 'row kroc'], ['row-one-arm-out', 'row onearm out', '', 'cable|machine'],
  ['row-one-arm', 'row onearm', '', 'cable|machine'], ['upright-row', 'row upright ez'],
  ['straight-arm-pulldown', 'pulldown straight'], ['pulldown', 'pulldown', '', 'triceps|rope|pushdown'],
  ['rear-fly-bench', 'fly rear|reverse', 'chest', GEAR], ['rear-fly-seated', 'fly rear|reverse seated', '', GEAR], ['rear-fly', 'fly rear|reverse', '', GEAR],
  ['face-pull', 'facepull'],
  ['db-fly-incline', 'fly incline', '', GEAR], ['db-fly', 'fly', '', GEAR],
  ['arnold-press', 'press arnold'], ['press-raise', 'press lateral raise', '', 'leg|calf'], ['overhead-extension-db', 'french press'],
  ['shoulder-press-incline', 'shoulder press incline dumbbell'], ['shoulder-press', 'shoulder press dumbbell'], ['shoulder-press', 'seated press dumbbell', '', 'incline|decline|bench|leg|chest'],
  ['close-bench', 'bench press close'],
  ['db-decline', 'press decline dumbbell'], ['db-incline-low', 'press incline low dumbbell'], ['db-incline', 'press incline dumbbell'],
  ['bench', 'bench press', '', 'dumbbell|incline|decline|machine|smith'], ['db-bench', 'press dumbbell', '', 'leg|shoulder|overhead|seated|standing|military'],
  ['lateral-raise-lean', 'lateral raise lean', '', GEAR], ['lateral-raise-lying', 'lateral raise lying', '', GEAR], ['lateral-raise-incline', 'lateral raise incline', '', GEAR],
  ['lateral-raise-band', 'lateral raise band'], ['lateral-raise-full', 'lateral raise rom|full', '', GEAR], ['lateral-raise', 'lateral raise', '', GEAR],
  ['shrug', 'shrug dumbbell'], ['trap3-raise', 'trap raise'],
  ['leg-curl-seated', 'leg curl seated'], ['leg-curl-lying', 'leg curl', '', 'standing'], ['wrist-curl', 'wrist curl'], ['reverse-nordic', 'nordic reverse'],
  ['curl-preacher-hammer', 'preacher curl hammer', '', GEAR], ['curl-preacher-ez-low', 'preacher curl ez bottom'], ['curl-preacher-45', 'preacher curl 45', '', GEAR], ['curl-preacher', 'preacher curl', '', GEAR],
  ['curl-spider', 'curl spider', '', GEAR], ['curl-concentration', 'curl concentration', '', GEAR], ['curl-incline', 'curl incline', '', GEAR], ['curl-lying', 'curl lying|supine|flat', '', GEAR],
  ['curl-hammer', 'curl hammer', '', GEAR], ['curl-alternating', 'curl alternating'], ['curl-ez-reverse', 'curl ez reverse'], ['curl-ez', 'curl ez'], ['curl-db', 'curl dumbbell'],
  ['leg-extension', 'leg extension'], ['back-extension', 'back extension'],
  ['skull-db', 'skull dumbbell'], ['skull-behind', 'skull', 'behind', GEAR], ['skull', 'skull', '', GEAR],
  ['overhead-extension-one-arm', 'extension onearm', '', GEAR + '|leg'], ['overhead-extension-ez', 'overhead extension ez'], ['overhead-extension-db', 'overhead extension dumbbell'], ['kickback', 'kickback', '', GEAR + '|glute'],
  ['belt-squat', 'belt squat'], ['goblet-squat', 'goblet squat'], ['split-squat', 'split squat', '', 'smith|barbell'], ['pistol-squat', 'pistol'], ['sissy-squat', 'sissy'],
  ['squat', 'squat', '', 'hack|front|smith|machine|zercher|jump|dumbbell'],
  ['curtsy-lunge', 'curtsy'], ['reverse-lunge', 'lunge reverse', '', 'smith|barbell'], ['lunge', 'lunge', '', 'smith|barbell|lateral|side'], ['step-up', 'stepup'], ['rdl', 'rdl dumbbell'],
  ['hip-thrust-one-leg', 'hip thrust oneleg'], ['hip-thrust', 'hip thrust'], ['frog-pump', 'frog pump'],
  ['calf-jump', 'calf jump'], ['calf-raise-seated', 'calf raise seated'], ['calf-raise-one-leg', 'calf raise oneleg'], ['calf-raise', 'calf raise', 'belt'],
  ['copenhagen', 'copenhagen'], ['band-walk', 'band walk'], ['farmer-walk', 'farmer'],
  ['hanging-knee-raise', 'hanging knee raise'], ['hanging-leg-raise', 'hanging leg raise'], ['ab-wheel', 'wheel'], ['decline-situp', 'situp decline'], ['ghd-situp', 'situp ghd'],
  ['vacuum', 'vacuum'], ['lying-leg-raise', 'lying leg raise'], ['lying-leg-raise', 'lying lsit'], ['pullover', 'pullover', '', GEAR],
];

// The words of a name, with the many ways gyms write them made one.
export function words(text) {
  return new Set(String(text).toLowerCase().replace(/°/g, ' deg ')
    .replace(/\b(1|one|single)[- ]arm\b/g, 'onearm').replace(/\b(1|one|single)[- ]leg\b/g, 'oneleg leg').replace(/\bt[- ]bar\b/g, 'tbar')
    .replace(/\bpush[- ]?ups?\b/g, 'pushup').replace(/\bpull[- ]?ups?\b/g, 'pullup').replace(/\bchin[- ]?ups?\b/g, 'chinup')
    .replace(/\bsit[- ]?ups?\b/g, 'situp').replace(/\bstep[- ]?ups?\b/g, 'stepup').replace(/\bface[- ]?pulls?\b/g, 'facepull')
    .replace(/\bpull[- ]?downs?\b/g, 'pulldown').replace(/\bpull[- ]?overs?\b/g, 'pullover').replace(/\bkick[- ]?backs?\b/g, 'kickback')
    .replace(/\bl[- ]sit\b/g, 'lsit').replace(/\bromanian deadlifts?\b/g, 'rdl').replace(/\bdbs?\b/g, 'dumbbell').replace(/\bdumbbells\b/g, 'dumbbell')
    .replace(/\bez[- ]bar\b/g, 'ez').replace(/\bfly(e|es)?\b|\bflies\b/g, 'fly').replace(/\btricep\b/g, 'triceps').replace(/\bpresses\b/g, 'press')
    .replace(/\b(jump|vacuum|raise|curl|squat|lunge|row|dip|shrug|extension|walk|crusher|thrust|pump)s\b/g, '$1')
    .split(/[^a-z0-9]+/).filter(Boolean));
}
const mainName = name => String(name).replace(/^[^:()]{1,24}:\s+/, '').replace(/\([^)]*\)/g, ' ').split(/\s-\s|\sw\/\s|\s\+\s|\sor\s/i)[0];
const has = (set, list) => !list || list.split(' ').every(word => word.split('|').some(w => set.has(w)));
const none = (set, list) => !list || !list.split('|').some(w => set.has(w));

// The drawing the words of a name find, or null.
export function drawingByName(name) {
  const main = words(mainName(name)), all = words(name);
  const rule = RULES.find(([, need, anywhere, not]) => has(main, need) && has(all, anywhere) && none(all, not));
  return rule ? rule[0] : null;
}
/* The drawing of an exercise of a program file: { name, drawing }. known: the words that have a drawing. */
export function drawingFor(exercise, known) {
  const byName = drawingByName(exercise.name || '');
  if (byName) return byName;
  return typeof exercise.drawing === 'string' && known.has(exercise.drawing) ? exercise.drawing : null;
}
export const RULE_DRAWINGS = new Set(RULES.map(r => r[0]));
