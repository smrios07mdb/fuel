// Says which parts of apple.yml a pull request needs: only those that its changes can break.
//
//   node .github/workflows/apple-parts.mjs     in a checkout of the pull request's merge commit and its parent
//
// Everywhere else, so before TestFlight and in the nightly run, it is always the whole set. A file that no line below
// names gets the whole set too. What it leaves out is caught before anything is sent to the phone.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// tests    FuelCore's tests, as written and optimized
// install  the test of install.sh
// carry    build the iPhone app and look at what it carries
// archive  build the watch app, archive both and look at the parts
// phone    open the iPhone app over the last version sent
// watch    the same for the watch app
export const ALL = ['tests', 'install', 'carry', 'archive', 'phone', 'watch'];
const APP = ['carry', 'archive'];

// A page is a map from each of its files, index.html and those in page/, to its text.
const PAGE = /^(index\.html$|page\/)/;

// The first line that fits a file counts.
const RULES = [
  // Text, and tools that no part here runs.
  [/\.md$/, []],
  [/^apple\/why-atp\.mjs$/, []], // test.yml tests it
  // It writes a Swift file, which a change to it does not: test.yml checks that the two still match.
  [/^apple\/reading-icons\.mjs$/, []],
  [/^test\/apple\/(phone-off|double-tap)\.(mjs|sh)$/, []], // run by hand, on a Mac
  // The script only starts a build, and its test has a stand-in for that.
  [/^apple\/install(_test)?\.sh$/, ['install']],
  // FuelCore's tests draw this picture, and the iPhone steps that the opening builds have it too (test/apple/project.yml).
  [/^apple\/FuelCore\/Tests\/PictureWordsTests\/MadeUpPage\.swift$/, ['tests', 'phone']],
  // Never in an app. `fuel-made-up` is not here: both openings run it.
  [/^apple\/FuelCore\/(Tests|Sources\/fuel-compare)\//, ['tests']],
  // The page and its fonts are copied into the apps as they are. `partsFor` says what a change to the page needs.
  [PAGE, []],
  [/^fonts\//, ['carry']],
  // The iPhone app and its widgets are not in the watch app. The archive is for all Swift: only it builds for real devices.
  [/^apple\/Phone\//, [...APP, 'phone']],
  // The widgets run on their own, and no opening looks at them.
  [/^apple\/PhoneWidget\//, APP],
  // The iPhone app only carries the finished watch app. Its widgets take some of these files, but no opening looks at those.
  [/^apple\/(Watch|Widget)\//, [...APP, 'watch']],
  // Permissions and Info.plist keys. FuelCore's tests read them too: the shared group and the watch's background modes.
  [/^apple\/Config\//, ['tests', ...APP, 'phone', 'watch']],
  // What goes in which app. FuelCore's tests do not read it.
  [/^apple\/project\.yml$/, [...APP, 'phone', 'watch']],
  [/^test\/apple\/Phone\//, ['phone']],
  [/^test\/apple\/Watch\//, ['watch']],
  // The openings get the version before with it.
  [/^\.github\/workflows\/git-login\.sh$/, ['phone', 'watch']],
  // The rest of the openings.
  [/^test\/(apple\/|one-page\.mjs$)/, ['phone', 'watch']],
  // Nothing here reads anything else in the repo.
  [/^(?!apple\/|\.github\/(workflows\/apple|actions\/))/, []],
];

// Where the page keeps, sends or takes data. All of this file: the version and name of the saved data, loading and saving,
// Apple Health, undo and the watch.
const DATA_FILE = 'page/data.js';
// And these parts of the others. Each starts with its name in a comment.
const DATA = ['train', 'warm-ups', 'snapshots', 'file checks', 'programs', 'replace', 'the backup file', 'the daily copy in iCloud Drive', 'old data'];
// And each line anywhere that calls the iPhone app, or reads or writes what is stored.
const TOUCHES = /window\.fuel|localStorage|\bstore\(\)|\bDATA_VERSION\b|\bLS\b/;
const sections = (page) => new Map([...page.values()].flatMap((text) => text.split(/^\/\* -{10} /m).slice(1)
  .map((s) => [s.slice(0, s.indexOf(' ---------- */')), s])));
const lines = (page, has) => [...page.values()].flatMap((text) => text.split('\n').filter((line) => has.test(line))).join('\n');
/** The rest that can break the page in the iPhone app: those lines, and the files that the app hands to the page. */
const meets = (page) => [page.get(DATA_FILE), lines(page, TOUCHES), [...page.keys()].join(), lines(new Map([['', page.get('index.html') ?? '']]), /\b(src|href)=/)].join('\n\n');

/** A new page can break the iPhone app on old data only where it keeps, sends or takes data, or loads its files. The
 *  watch opening never sees the new page: its pack is made by the page of the version before. */
export function forPage(before, now) {
  const [a, b] = [sections(before), sections(now)];
  const same = before.has(DATA_FILE) && DATA.every((name) => a.has(name) && a.get(name) === b.get(name)) && meets(before) === meets(now);
  return same ? [] : ['phone'];
}

// The parts of the page that only draw, by file. Name one here only when nothing in it decides what is saved.
export const DRAWS = {
  'page/app.js': ['views', 'charts'],
  'page/today.js': ['today', 'ATP opened', 'the week view', 'actions'],
  'page/readings.js': ['pages opened from Today', 'actions'],
  'page/progress.js': ['goal weight, week summary', 'weight and food', 'progress', 'training progress', 'actions'],
};
/** The page's code that can decide what is saved or how a watch entry is merged, also where it never calls save, such
 *  as ticking a set. That is all of it but the parts in DRAWS, the style sheets and the markup, so a new part or file
 *  counts too. */
function records(page) {
  return [...page].filter(([file]) => !file.endsWith('.css')).flatMap(([file, text]) => {
    if (file === 'index.html') return text.match(/<script>[\s\S]*?<\/script>/g) ?? [];
    const draws = (DRAWS[file] ?? []).map((name) => `/* ---------- ${name} ---------- */`);
    return [file, ...text.split(/^(?=\/\* -{10} )/m).filter((part) => !draws.some((start) => part.startsWith(start)))];
  }).join('\n');
}

/** The parts for these changed files. `page` gives the page before and now, each as such a map. */
export function partsFor(files, page) {
  const needed = new Set(files.flatMap((file) => RULES.find(([fits]) => fits.test(file))?.[1] ?? ALL));
  if (files.some((file) => PAGE.test(file))) {
    const [before, now] = page();
    for (const part of forPage(before, now)) needed.add(part);
    // A change to what the page only draws takes no Mac of its own: nothing but `carry` would look at it, and before
    // TestFlight and at night that runs. It does run for code that can reach saved data, and where a Mac is taken anyway.
    if (needed.size || records(before) !== records(now)) needed.add('carry');
  }
  return ALL.filter((part) => needed.has(part));
}

/** What the jobs read. A name that is missing there runs its part, so only a plain "false" leaves one out. */
export function outputs(parts) {
  const has = (...names) => names.some((name) => parts.includes(name));
  return {
    ...Object.fromEntries(['tests', 'install', 'carry', 'archive'].map((name) => [name, has(name)])),
    build: has('tests', 'install', 'carry', 'archive'),
    open: JSON.stringify(['phone', 'watch'].filter((name) => has(name))),
  };
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 });

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let parts = ALL;
  if (process.env.GITHUB_EVENT_NAME === 'pull_request') {
    // The checkout is the merge of the pull request into main, so its first parent is main without it.
    // A moved file counts at both its places.
    const files = git('diff', '--name-only', '--no-renames', '-z', 'HEAD^1', 'HEAD').split('\0').filter(Boolean);
    const page = (commit) => new Map(git('ls-tree', '-r', '--name-only', '-z', commit, 'index.html', 'page').split('\0').filter(Boolean)
      .map((file) => [file, git('show', `${commit}:${file}`)]));
    parts = partsFor(files, () => [page('HEAD^1'), page('HEAD')]);
  }
  const text = `Runs: ${parts.join(', ') || 'nothing'}. Left out: ${ALL.filter((p) => !parts.includes(p)).join(', ') || 'nothing'}.`;
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  const lines = Object.entries(outputs(parts)).map(([name, value]) => `${name}=${value}\n`).join('');
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, lines);
}
