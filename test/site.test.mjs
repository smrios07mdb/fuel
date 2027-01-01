// Publishing and the way back, run for real on a throwaway repository with its own remote. Nothing leaves the machine.
// Run: node --test test/site.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { ALL, DRAWS, forPage, outputs, partsFor } from '../.github/workflows/apple-parts.mjs';
import { APP, due } from '../.github/workflows/testflight-due.mjs';
import { madeUpYear, packFrom } from './apple/made-up-year.mjs';
import { awaited, crashLines, failures, judged, keep, keptOf, lost, retriedOnce, run, switchedOff, withTool } from './apple/open-parts.mjs';
import { serviceWorker } from './helpers.mjs';

const SCRIPT = fileURLToPath(new URL('../.github/workflows/site.sh', import.meta.url));
const workflow = name => readFileSync(new URL(`../.github/workflows/${name}`, import.meta.url), 'utf8');
const LOCAL = "const CACHE = 'fuel-local';";
const UNPRINTED = 'const PRINTS = {};';
// The made-up sw.js as publishing left it, with the fingerprints taken out again: they have tests of their own.
const unprinted = sw => sw.replace(/^const PRINTS = \{.*\};$/m, UNPRINTED);
const sha = body => createHash('sha256').update(body).digest('hex');
const EMPTY = "const BUILD={version:'',published:''};";
// Nobody's own git settings, such as signing, reach these repositories.
const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null',
  GIT_AUTHOR_NAME: 'Made Up', GIT_AUTHOR_EMAIL: 'made-up@example.test', GIT_COMMITTER_NAME: 'Made Up', GIT_COMMITTER_EMAIL: 'made-up@example.test' };
for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[name];

// A main with three merges, and a gh-pages that was filled by hand with the first one, workflow files and all.
// `refuses` is a rule of the remote, as the body of its update hook: $1 is the ref, $2 the old commit, $3 the new one.
function made(t, refuses) {
  const dir = mkdtempSync(join(tmpdir(), 'site-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const remote = join(dir, 'remote.git'), work = join(dir, 'work');
  const git = (...args) => execFileSync('git', args, { cwd: work, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  execFileSync('git', ['init', '-q', '--bare', remote], { env });
  execFileSync('git', ['init', '-q', '-b', 'main', work], { env });
  git('remote', 'add', 'origin', remote);
  for (const folder of ['fonts', 'page']) mkdirSync(join(work, folder));
  mkdirSync(join(work, '.github/workflows'), { recursive: true });
  for (const f of ['sw.js', 'manifest.webmanifest', '.nojekyll', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'fonts/a.woff2', 'page/a.js', 'README.md', '.github/workflows/test.yml']) writeFileSync(join(work, f), f === 'sw.js' ? `// made up\n${LOCAL}\n${UNPRINTED}\n` : f);
  const merge = page => {
    writeFileSync(join(work, 'index.html'), page);
    git('add', '-A');
    git('commit', '-q', '-m', 'a merge');
    git('push', '-q', 'origin', 'main');
    return git('rev-parse', 'HEAD');
  };
  const first = merge('<p>by hand</p>\n');
  git('push', '-q', 'origin', 'main:gh-pages');
  writeFileSync(join(work, '.github/workflows/test.yml'), 'changed since');
  merge(`<p>two</p>\n${EMPTY}\n`);
  merge(`<p>three</p>\n${EMPTY}\n`);
  if (refuses) {
    writeFileSync(join(remote, 'hooks/update'), `#!/bin/bash\n${refuses}\n`);
    chmodSync(join(remote, 'hooks/update'), 0o755);
  }
  const at = ref => execFileSync('git', ['rev-parse', ref], { cwd: remote, env, encoding: 'utf8' }).trim();
  return {
    dir: work, git, merge, first, at,
    site: (...args) => spawnSync('bash', [SCRIPT, ...args], { cwd: work, env, encoding: 'utf8' }),
    // Waits for the site, with stand-ins for curl and gh. `served` has the answer to each try, the last one again
    // after that: a page, or null for an address that does not answer.
    live(served, { build = 0 } = {}) {
      const bin = mkdtempSync(join(dir, 'bin-')), log = join(bin, 'log');
      served.forEach((page, i) => { if (page !== null) writeFileSync(join(bin, `page-${i + 1}`), page); });
      writeFileSync(log, '');
      writeFileSync(join(bin, 'curl'), `#!/bin/bash
echo "curl $*" >>'${log}'
n=$(grep -c ^curl '${log}'); [ "$n" -le ${served.length} ] || n=${served.length}
while [ "$1" != -o ]; do shift; done
[ -f '${bin}'/page-$n ] && cp '${bin}'/page-$n "$2" || exit 22
`);
      writeFileSync(join(bin, 'gh'), `#!/bin/bash\necho "gh $*" >>'${log}'\nexit ${build}\n`);
      for (const name of ['curl', 'gh']) chmodSync(join(bin, name), 0o755);
      const run = spawnSync('bash', [SCRIPT, 'live', 'https://made-up.example.test/app/'], { cwd: work, encoding: 'utf8',
        env: { ...env, PATH: `${bin}:${env.PATH}`, GITHUB_REPOSITORY: 'made-up/app', TRIES: '4', PAUSE: '0' } });
      const calls = readFileSync(log, 'utf8').trim().split('\n');
      return { ...run, builds: calls.filter(c => c.startsWith('gh ')), tries: calls.filter(c => c.startsWith('curl ')) };
    },
    page: ref => execFileSync('git', ['show', `${ref}:index.html`], { cwd: remote, env, encoding: 'utf8' }),
    worker: ref => execFileSync('git', ['show', `${ref}:sw.js`], { cwd: remote, env, encoding: 'utf8' }),
    files: ref => execFileSync('git', ['ls-tree', '-r', '--name-only', ref], { cwd: remote, env, encoding: 'utf8' }).trim().split('\n'),
    tags: () => execFileSync('git', ['tag'], { cwd: remote, env, encoding: 'utf8' }).trim().split('\n').filter(Boolean),
  };
}
const ok = run => { assert.equal(run.status, 0, run.stderr + run.stdout); return run; };

test('publishing tags the replaced commit and puts the stamped page and the app files on the site', t => {
  const r = made(t);
  ok(r.site('publish'));
  assert.deepEqual(r.tags(), ['before-version-3']);
  assert.equal(r.at('before-version-3'), r.first);
  assert.match(r.page('gh-pages'), /^<p>three<\/p>\nconst BUILD=\{version:'3',published:'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ'\};\n$/);
  assert.deepEqual(r.files('gh-pages'), ['.nojekyll', 'fonts/a.woff2', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'index.html', 'manifest.webmanifest', 'page/a.js', 'sw.js']);
  assert.equal(r.at('gh-pages^'), r.first, 'the branch moves forward, so its history stays');

  const published = r.at('gh-pages');
  ok(r.site('publish')); // the same run again
  assert.equal(r.at('gh-pages'), published);
  r.merge(`<p>four</p>\n${EMPTY}\n`);
  ok(r.site('publish'));
  assert.equal(r.at('before-version-4'), published);
  r.git('checkout', '-q', 'HEAD^'); // an older merge whose tests ended later
  ok(r.site('publish'));
  assert.match(r.page('gh-pages'), /four/);
});

test('the way back restores a chosen tag, keeps what it replaced, and the next merge publishes again', t => {
  const r = made(t);
  ok(r.site('publish'));
  const three = r.page('gh-pages');
  r.merge(`<p>four</p>\n${EMPTY}\n`);
  ok(r.site('publish'));
  const four = r.at('gh-pages');

  ok(r.site('back', 'before-version-4'));
  assert.equal(r.page('gh-pages'), three);
  assert.equal(r.at('gh-pages^'), four);
  assert.equal(r.at(r.tags().find(x => x.startsWith('before-way-back-'))), four);
  ok(r.site('back', 'before-version-3')); // from before the first publish
  assert.equal(r.page('gh-pages'), '<p>by hand</p>\n');

  const held = r.at('gh-pages');
  for (const tag of ['before-version-99', 'main', '--all', 'before-$(id)']) {
    assert.notEqual(r.site('back', tag).status, 0, tag);
    assert.equal(r.at('gh-pages'), held);
  }
  r.merge(`<p>five</p>\n${EMPTY}\n`);
  ok(r.site('publish'));
  assert.match(r.page('gh-pages'), /five[\s\S]*version:'5'/);
});

test('a version put back and published again keeps both tags', t => {
  const r = made(t);
  ok(r.site('publish'));
  ok(r.site('back', 'before-version-3'));
  ok(r.site('publish'));
  assert.match(r.page('gh-pages'), /three/);
  assert.equal(r.at('before-version-3'), r.first);
  assert.equal(r.page('before-version-3-2'), '<p>by hand</p>\n');
});

test('when GitHub refuses workflow files, the tag still holds the page and publishing goes on', t => {
  // refuses any new ref whose commit holds workflow files, and any change to them on a branch
  const r = made(t, `zero=0000000000000000000000000000000000000000
now=$(git ls-tree -r "$3" -- .github)
if [ "$2" = $zero ]; then [ -z "$now" ]; else [ "$now" = "$(git ls-tree -r "$2" -- .github)" ]; fi`);
  ok(r.site('publish'));
  assert.equal(r.page('before-version-3'), '<p>by hand</p>\n');
  assert.ok(!r.files('before-version-3').some(f => f.startsWith('.github')));
  assert.match(r.page('gh-pages'), /three/);
  ok(r.site('back', 'before-version-3'));
  assert.equal(r.page('gh-pages'), '<p>by hand</p>\n');
});

test('nothing is published when what it replaces cannot be tagged, or the page has no place for its version', t => {
  const r = made(t, '[[ $1 != refs/tags/* ]]');
  assert.notEqual(r.site('publish').status, 0);
  assert.equal(r.at('gh-pages'), r.first);

  const q = made(t);
  q.merge('<p>no place</p>\n');
  assert.notEqual(q.site('publish').status, 0);
  assert.equal(q.at('gh-pages'), q.first);
  assert.deepEqual(q.tags(), []);
});

test('the live step asks for a build and ends once the address serves the page on gh-pages', t => {
  const r = made(t);
  ok(r.site('publish'));
  const page = r.page('gh-pages');
  const run = ok(r.live([null, '<p>by hand</p>\n', page]));
  assert.deepEqual(run.builds, ['gh api --silent --method POST repos/made-up/app/pages/builds']);
  assert.equal(run.tries.length, 3);
  assert.match(run.tries[0], /https:\/\/made-up\.example\.test\/app\/\?at=\d+ /); // past any kept copy
  ok(r.site('back', 'before-version-3'));
  assert.equal(ok(r.live([page, '<p>by hand</p>\n'])).tries.length, 2, 'after a way back it waits for the older page');
});

test('the live step fails when the address never serves the page', t => {
  const r = made(t);
  ok(r.site('publish'));
  const page = r.page('gh-pages');
  for (const served of ['<p>by hand</p>\n', page.trimEnd(), null]) {
    const run = r.live([served]);
    assert.equal(run.status, 1);
    assert.equal(run.tries.length, 4);
    assert.match(run.stderr, /does not serve what is on gh-pages yet/);
  }
});

test('a refused build request does not stop the wait', t => {
  const r = made(t);
  ok(r.site('publish'));
  const run = ok(r.live(['<p>by hand</p>\n', r.page('gh-pages')], { build: 1 }));
  assert.equal(run.builds.length, 1);
  assert.equal(run.tries.length, 2);
  assert.equal(r.live(['<p>by hand</p>\n'], { build: 1 }).status, 1);
});

test('the real page is stamped in one place, and nothing else in it changes', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const stamped = execFileSync('bash', [SCRIPT, 'stamp', '71', '2030-01-15T15:12:00Z'], { input: page, encoding: 'utf8' });
  assert.equal(stamped, page.replace(EMPTY, "const BUILD={version:'71',published:'2030-01-15T15:12:00Z'};"));
  assert.notEqual(stamped, page);
});

test('each published version has its own cache name, and main and the way back keep theirs', t => {
  const r = made(t);
  const named = ref => `// made up\nconst CACHE = 'fuel-${r.git('rev-parse', '--short=12', ref)}';\n${UNPRINTED}\n`;
  const three = named('HEAD');
  ok(r.site('publish'));
  assert.equal(unprinted(r.worker('gh-pages')), three);
  r.merge(`<p>four</p>\n${EMPTY}\n`); // sw.js itself did not change
  ok(r.site('publish'));
  assert.equal(unprinted(r.worker('gh-pages')), named('HEAD'));
  assert.notEqual(unprinted(r.worker('gh-pages')), three);
  assert.equal(r.worker('main'), `// made up\n${LOCAL}\n${UNPRINTED}\n`);
  ok(r.site('back', 'before-version-4'));
  assert.equal(unprinted(r.worker('gh-pages')), three);

  const q = made(t);
  writeFileSync(join(q.dir, 'sw.js'), "const CACHE = 'by-hand';\n");
  q.merge(`<p>no place</p>\n${EMPTY}\n`);
  assert.notEqual(q.site('publish').status, 0);
  assert.equal(q.at('gh-pages'), q.first);
  assert.deepEqual(q.tags(), []);
});

test('the stamp on the real sw.js changes the cache name and nothing else', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const stamp = commit => spawnSync('bash', [SCRIPT, 'stamp-cache', commit], { input: sw, encoding: 'utf8' });
  const stamped = ok(stamp('0123456789ab')).stdout;
  assert.equal(stamped, sw.replace("'fuel-local'", "'fuel-0123456789ab'"));
  assert.notEqual(stamped, sw);
  for (const bad of ['', 'main', "0123456789ab'"]) assert.notEqual(stamp(bad).status, 0, bad);
});

test('the published sw.js holds the fingerprint of each file as the site serves it, the stamped page too', t => {
  const r = made(t);
  ok(r.site('publish'));
  const prints = ref => JSON.parse(r.worker(ref).match(/^const PRINTS = (\{.*\});$/m)[1].replaceAll("'", '"'));
  const served = ref => Object.fromEntries(r.files(ref).filter(f => f !== 'sw.js' && f !== '.nojekyll')
    .map(f => [f, sha(execFileSync('git', ['show', `${ref}:${f}`], { cwd: join(r.dir, '..', 'remote.git'), env }))]));
  assert.deepEqual(prints('gh-pages'), served('gh-pages'));
  assert.notEqual(prints('gh-pages')['index.html'], sha(readFileSync(join(r.dir, 'index.html'))), 'not the page as main has it');
  const three = prints('gh-pages');
  writeFileSync(join(r.dir, 'page/a.js'), 'changed');
  r.merge(`<p>four</p>\n${EMPTY}\n`);
  ok(r.site('publish'));
  assert.deepEqual(prints('gh-pages'), served('gh-pages'));
  assert.notEqual(prints('gh-pages')['page/a.js'], three['page/a.js']);
  ok(r.site('back', 'before-version-4')); // an earlier version comes back with the fingerprints of its own files
  assert.deepEqual(prints('gh-pages'), three);
  assert.deepEqual(served('gh-pages'), three);

  const q = made(t);
  writeFileSync(join(q.dir, 'sw.js'), `${LOCAL}\n`);
  q.merge(`<p>no place</p>\n${EMPTY}\n`);
  assert.match(q.site('publish').stderr, /no single place for its fingerprints/);
  assert.equal(q.at('gh-pages'), q.first);
  assert.deepEqual(q.tags(), []);
});

test('the real app, published, is accepted whole by its own sw.js, and not with a page of another version', async t => {
  const r = made(t);
  const real = f => readFileSync(new URL('../' + f, import.meta.url));
  const paths = [...real('sw.js').toString().match(/const SHELL = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
  for (const f of [...paths, 'sw.js']) writeFileSync(join(r.dir, f), real(f));
  r.merge(real('index.html'));
  ok(r.site('publish'));
  const remote = join(r.dir, '..', 'remote.git');
  const files = Object.fromEntries(paths.map(f => [f, execFileSync('git', ['show', `gh-pages:${f}`], { cwd: remote, env })]));
  const phone = serviceWorker(r.worker('gh-pages'), { files });
  await phone.update();
  assert.equal(await phone.get('page/foods.js'), real('page/foods.js').toString());
  // the page as main has it has no version in it: another file under the same name
  await assert.rejects(serviceWorker(r.worker('gh-pages'), { files: { ...files, 'index.html': real('index.html') } }).update(), /is not the file of this version/);
});

test('the site is changed only after both tests pass on a push to main, or by hand', () => {
  const publish = workflow('publish.yml'), back = workflow('way-back.yml');
  assert.match(publish, /\non:\n  push:\n    branches: \[main\]\n\n/);
  assert.match(publish, /  test:\n    uses: \.\/\.github\/workflows\/test\.yml\n/);
  assert.match(publish, /  browser:\n    uses: \.\/\.github\/workflows\/browser\.yml\n/);
  assert.match(publish, /  publish:\n    needs: \[test, browser\]\n    runs-on/); // no "if", which could run it after a failure
  assert.match(back, /\non:\n  workflow_dispatch:\n/);
  for (const text of [publish, back]) {
    assert.match(text, /group: site /);
    assert.doesNotMatch(text, /run: .*\$\{\{/, 'an input never becomes part of a command');
  }
});

test('the apps go to TestFlight only from main of this repository, after the tests, and only that job sees secrets', () => {
  const text = workflow('testflight.yml');
  const [head, jobs] = text.split('\njobs:\n');
  assert.match(text, /^# This repository is public\./);
  const on = head.slice(head.indexOf('\non:\n'), head.indexOf('\npermissions:\n'));
  assert.deepEqual(on.match(/^  \w+(?=:)/gm), ['  workflow_dispatch'], 'each run is a build, and one by hand starts at once');

  const parts = jobs.split(/^(?=  \w+:$)/m).filter(part => part.trim());
  assert.deepEqual(parts.map(part => part.trim().split(':')[0]), ['test', 'browser', 'apple', 'upload']);
  for (const part of parts) assert.match(part, /^    if: github\.repository == 'smrios07mdb\/fuel' && github\.ref == 'refs\/heads\/main'$/m);
  const upload = parts.pop();
  assert.match(upload, /^    needs: \[test, browser, apple\]$/m);
  assert.doesNotMatch(head + parts.join(''), /secrets[.:[]/);

  for (const line of upload.split('\n').filter(l => l.includes('${{'))) assert.match(line, /^          (\w+): \$\{\{ secrets\.\1 \}\}$/, 'a secret is only ever the value of a variable');
  assert.match(upload, /BUILT_AT="\$\(date -u /, 'Settings shows how long the build works');
  assert.doesNotMatch(upload, /set -x|printenv|runs-on: .*self-hosted/);
  for (const [, used] of text.matchAll(/uses: (\S+)/g)) assert.match(used, /^\.\/|@[0-9a-f]{40}$/, 'pinned to one commit');
});

// A run of testflight.yml, as GitHub lists it.
const sentRun = (hours, head_sha, conclusion = 'success') => ({ id: `${head_sha}${hours}`, head_sha, conclusion,
  status: conclusion ? 'completed' : 'in_progress', run_started_at: new Date(Date.now() - hours * 3600e3).toISOString() });

test('a build is due when the apps changed and the last one started 3 hours ago', () => {
  // The letter is the version of the apps: 'b' and 'b-text' differ in text only. A run in `line` was replaced before its turn.
  const line = new Set(), queued = run => (line.add(run), run);
  const look = (runs, main) => { const { start, waits = false } = due(runs, Date.now(), (from, to = main) => from[0] !== to[0], run => !line.has(run)); return start ? 'start' : waits ? 'wait' : 'nothing'; };
  assert.equal(look([sentRun(1, 'a')], 'b'), 'wait', 'a merge after 1 hour');
  assert.equal(look([sentRun(2.99, 'a')], 'b'), 'wait');
  assert.equal(look([sentRun(3, 'a')], 'b'), 'start');
  assert.equal(look([sentRun(4, 'a')], 'b'), 'start', 'a merge after 4 hours');
  assert.equal(look([sentRun(50, 'a')], 'a'), 'nothing', 'nothing new');
  assert.equal(look([], 'a'), 'start', 'the first build');
  // By hand after 1 hour: that build took the merge, and the next one waits for 3 hours after it.
  assert.equal(look([sentRun(0.5, 'b', null), sentRun(1.5, 'a')], 'b'), 'nothing');
  assert.equal(look([sentRun(0.5, 'b', null), sentRun(3.5, 'a')], 'c'), 'wait');
  // One that was run again started again.
  assert.equal(look([sentRun(5, 'b'), sentRun(1, 'a')], 'c'), 'wait');
  // A failed build is tried once more, and so is one that was cancelled or hung until its time limit.
  assert.equal(look([sentRun(1, 'b', 'cancelled'), sentRun(9, 'a')], 'b'), 'wait');
  assert.equal(look([sentRun(4, 'b', 'cancelled'), sentRun(9, 'a')], 'b'), 'start');
  assert.equal(look([sentRun(1, 'b', 'failure'), sentRun(9, 'a')], 'b'), 'wait');
  assert.equal(look([sentRun(4, 'b', 'failure'), sentRun(9, 'a')], 'b'), 'start');
  assert.equal(look([sentRun(4, 'b', 'failure'), sentRun(8, 'b', 'failure')], 'b'), 'nothing');
  assert.equal(look([sentRun(4, 'b', 'failure'), sentRun(8, 'b', 'failure')], 'c'), 'start');
  assert.equal(look([sentRun(4, 'b-text', 'failure'), sentRun(8, 'b', 'failure')], 'b-text'), 'nothing', 'the same apps, with a merge of text between them');
  assert.equal(look([sentRun(4, 'c', 'failure'), sentRun(8, 'b', 'failure')], 'c'), 'start', 'a fix gets its own second try');
  assert.equal(look([sentRun(4, 'b', 'cancelled'), sentRun(8, 'b', 'cancelled'), sentRun(12, 'a')], 'b'), 'nothing', 'one that always hangs');
  assert.equal(look([sentRun(4, 'b', 'cancelled'), sentRun(8, 'b', 'cancelled'), sentRun(12, 'b', 'cancelled')], 'b'), 'nothing');
  assert.equal(look([sentRun(4, 'b', 'cancelled'), sentRun(8, 'b', 'failure')], 'b'), 'nothing');
  assert.equal(look([sentRun(4, 'b', 'cancelled'), sentRun(8, 'b', 'cancelled')], 'c'), 'start');
  // By hand or on Monday, a build of apps that were already sent: nothing is left to send, so it is not tried again.
  assert.equal(look([sentRun(4, 'b', 'cancelled'), sentRun(8, 'b')], 'b'), 'nothing', 'cancelled after the same apps passed');
  assert.equal(look([sentRun(4, 'b', 'failure'), sentRun(8, 'b')], 'b'), 'nothing', 'failed after the same apps passed');
  assert.equal(look([sentRun(4, 'b-text', 'failure'), sentRun(8, 'b')], 'b-text'), 'nothing');
  assert.equal(look([sentRun(4, 'b', 'failure'), sentRun(8, 'b')], 'c'), 'start', 'a merge since then still goes');
  // One that was replaced while it waited in line took nothing and is no try.
  assert.equal(look([queued(sentRun(4, 'b', 'cancelled')), sentRun(9, 'a')], 'b'), 'start');
  assert.equal(look([queued(sentRun(4, 'b', 'cancelled')), queued(sentRun(5, 'b', 'cancelled')), sentRun(9, 'a')], 'b'), 'start');
  assert.equal(look([sentRun(4, 'b', 'failure'), queued(sentRun(5, 'b', 'cancelled')), sentRun(9, 'a')], 'b'), 'start');
});

test('two merges inside the 3 hours go out in one build, also when no other merge comes', t => {
  const dir = mkdtempSync(join(tmpdir(), 'site-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const repo = join(dir, 'repo'), runs = join(dir, 'runs'), calls = join(dir, 'calls');
  const git = (...args) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' }).trim();
  const merge = file => { writeFileSync(join(repo, file), String(Math.random())); git('add', '-A'); git('commit', '-qm', file); return git('rev-parse', 'HEAD'); };
  mkdirSync(join(repo, 'page'), { recursive: true });
  git('init', '-q', '-b', 'main');
  git('remote', 'add', 'origin', repo);
  // The script for real, with a made-up `gh`: it lists the runs, notes what is asked, and lists a run once it is started.
  writeFileSync(join(dir, 'gh'), `#!/bin/bash
[[ $GH_FAILS != "$3" ]] || exit 1
if [[ $2 == */jobs ]]; then printf '{"total_count":%s}' "$JOBS"; elif [[ $2 == -X ]]; then echo "$*" >> "$CALLS"; else cat "$RUNS"; fi
if [[ $3 == POST ]]; then printf %s "$AFTER" > "$RUNS"; fi
`);
  chmodSync(join(dir, 'gh'), 0o755);
  const look = (list, fails = 'no', jobs = 5) => {
    const head = git('rev-parse', 'HEAD');
    writeFileSync(runs, JSON.stringify({ workflow_runs: list }));
    writeFileSync(calls, '');
    const { status, stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('../.github/workflows/testflight-due.mjs', import.meta.url))], { cwd: repo, encoding: 'utf8',
      env: { ...env, PATH: `${dir}:${env.PATH}`, GITHUB_REPOSITORY: 'made/up', GITHUB_STEP_SUMMARY: join(dir, 'summary'), RUNS: runs, CALLS: calls, JOBS: String(jobs),
        AFTER: JSON.stringify({ workflow_runs: [sentRun(0, head, null), ...list] }), GH_FAILS: fails } });
    if (fails === 'no') assert.equal(status, 0, stderr);
    return fails === 'no' ? readFileSync(calls, 'utf8').trim() : status;
  };
  const start = 'api -X POST repos/made/up/actions/workflows/testflight.yml/dispatches -f ref=main';
  const wait = 'api -X PUT repos/made/up/actions/workflows/testflight-later.yml/enable';

  const sent = merge('index.html');
  assert.equal(look([sentRun(9, sent)]), '', 'nothing new');
  merge('README.md');
  assert.equal(look([sentRun(9, sent)]), '', 'nothing new in the apps');
  merge('page/foods.js');
  assert.equal(look([sentRun(1, sent)]), wait);
  const second = merge('page/today.js');
  assert.equal(look([sentRun(2, sent)]), wait, 'the half-hourly look is on for what waits');
  assert.equal(look([sentRun(3.1, sent)]), start, 'the half-hourly look, with no merge since');
  assert.equal(look([sentRun(0.5, second, null), sentRun(3.6, sent)]), '', 'that build took both');
  assert.equal(look([sentRun(4, second), sentRun(7, sent)]), '');
  merge('page/foods.js');
  assert.equal(look([sentRun(4, second)]), start, 'a merge after 4 hours goes at once');
  const third = git('rev-parse', 'HEAD'), hung = [sentRun(4, third, 'cancelled'), sentRun(8, third, 'cancelled'), sentRun(12, second)];
  assert.equal(look(hung), '', 'a build that hangs is not started for ever');
  assert.equal(look(hung, 'no', 0), start, 'both were replaced while they waited in line');
  assert.equal(look([sentRun(4, third, 'failure'), sentRun(8, second, 'failure')]), start, 'other apps than the ones that failed before');
  assert.notEqual(look([sentRun(4, second)], 'POST'), 0, 'a start that fails is red');
  assert.notEqual(look([sentRun(1, second)], 'PUT'), 0);
});

test('the look for a due build runs after each merge and every half hour, on main only and with no secret', () => {
  const text = workflow('testflight-due.yml'), later = workflow('testflight-later.yml');
  assert.match(text, /\non:\n  push:\n    branches: \[main\]\n  workflow_call:\n\n/);
  assert.match(text, /^    if: github\.repository == 'smrios07mdb\/fuel' && github\.ref == 'refs\/heads\/main'$/m);
  assert.match(text, /^      group: testflight-due\n      cancel-in-progress: false$/m);
  assert.match(text, /^          ref: main\b/m);
  assert.match(text, /^        run: node \.github\/workflows\/testflight-due\.mjs$/m);
  assert.match(later, /\non:\n  schedule:\n    - cron: '13,43 \* \* \* \*'\n\n/);
  assert.match(later, /^      actions: write[^\n]*\n    uses: \.\/\.github\/workflows\/testflight-due\.yml$/m);
  for (const one of [text, later]) assert.doesNotMatch(one, /secrets[.:[]|pull_request|contents: write/);
});

test('a weekly look starts a new TestFlight build once the last one is 45 days old', t => {
  const text = workflow('testflight-fresh.yml');
  assert.match(text, /\non:\n  schedule:\n    - cron: '\d+ \d+ \* \* 1'[^\n]*\n  workflow_dispatch:/);
  assert.match(text, /^    if: github\.repository == 'smrios07mdb\/fuel' && github\.ref == 'refs\/heads\/main'$/m);
  assert.doesNotMatch(text, /secrets[.:[]|uses:|pull_request|contents: write/);

  // The step for real, with a made-up `gh` that says when the last build was sent and notes what is started.
  const dir = mkdtempSync(join(tmpdir(), 'site-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const step = text.split('        run: |\n')[1].replace(/^ {10}/gm, '');
  writeFileSync(join(dir, 'gh'), '#!/bin/bash\n[[ $GH_FAILS != "$2" ]] || exit 1\nif [[ $2 == -X ]]; then echo "$*" >> "$STARTED"; else printf %s "$SENT"; fi\n');
  chmodSync(join(dir, 'gh'), 0o755);
  const look = (days, fails = 'no') => {
    const started = join(dir, 'started');
    writeFileSync(started, '');
    const sent = days === null ? '' : String(Math.floor(Date.now() / 1000) - days * 86400 - 60);
    const { status } = spawnSync('bash', ['-e', '-c', step], { encoding: 'utf8', env: { ...env, PATH: `${dir}:${env.PATH}`,
      GITHUB_REPOSITORY: 'made/up', GITHUB_STEP_SUMMARY: join(dir, 'summary'), SENT: sent, STARTED: started, GH_FAILS: fails } });
    return [status, readFileSync(started, 'utf8').trim()];
  };
  const start = 'api -X POST repos/made/up/actions/workflows/testflight.yml/dispatches -f ref=main';
  assert.deepEqual(look(44), [0, '']);
  assert.deepEqual(look(45), [0, start]);
  assert.deepEqual(look(80), [0, start]);
  assert.deepEqual(look(null), [0, ''], 'nothing was ever sent');
  assert.notEqual(look(80, '-X')[0], 0, 'a start that fails is red');
  assert.notEqual(look(80, 'repos/made/up/actions/workflows/testflight.yml/runs?branch=main&status=success&per_page=1')[0], 0);
});

test('nothing goes to TestFlight before both finished apps have been opened, with one Xcode for all of it', () => {
  const apple = workflow('apple.yml'), testflight = workflow('testflight.yml');
  const action = readFileSync(new URL('../.github/actions/xcode/action.yml', import.meta.url), 'utf8');
  // `upload` needs `apple` (the test above), and a workflow passes only when each of its jobs does.
  assert.match(testflight, /^  apple:\n    if: [^\n]+\n    permissions:\n      contents: read\n      actions: read[^\n]*\n    uses: \.\/\.github\/workflows\/apple\.yml$/m);
  const open = apple.slice(apple.indexOf('\n  open:\n'));
  assert.match(open, /^        app: \$\{\{ fromJSON\(needs\.changed\.outputs\.open \|\| '\["phone", "watch"\]'\) \}\}$/m);
  assert.match(open, /run: node test\/apple\/open\.mjs "\$APP" "\$BEFORE"$/m);
  assert.doesNotMatch(apple, /continue-on-error|secrets[.:[]|exportArchive/);
  // The only things that can leave a part out are the answers of apple-parts.mjs, which the next test runs for real. One
  // that is missing runs its part: "is not false" holds for nothing at all.
  const keeping = "      - name: Keep this version for the runs after it\n        if: github.event_name != 'pull_request'\n        uses: actions/cache/save@";
  assert.ok(apple.indexOf(keeping) > apple.indexOf('run: node test/apple/open.mjs'), 'only what has passed is kept');
  const ifs = [...apple.replace(keeping, '').matchAll(/^ +if: (.+)$/gm)].map(m => m[1]), known = outputs(ALL);
  assert.ok(ifs.length > 5);
  for (const one of ifs) assert.ok(one in { "needs.changed.outputs.open != '[]'": 1 } || known[one.match(/^needs\.changed\.outputs\.(\w+) != 'false'$/)?.[1]] === true, one);
  for (const name of Object.keys(known)) {
    assert.ok(apple.includes(`      ${name}: \${{ steps.parts.outputs.${name} }}\n`), name);
    assert.ok(ifs.some(one => one.startsWith(`needs.changed.outputs.${name} `)), name);
  }

  const macs = [...(apple + testflight).matchAll(/^    runs-on: (.+)$/gm)].map(m => m[1]);
  assert.equal(macs.shift(), 'ubuntu-latest', 'only to work out the parts');
  assert.equal(macs.length, 3);
  assert.equal(new Set(macs).size, 1, 'the same kind of Mac tests, opens and uploads');
  assert.equal((apple + testflight).match(/- uses: \.\/\.github\/actions\/xcode$/gm).length, 3);
  assert.doesNotMatch(apple + testflight, /xcode-select|DEVELOPER_DIR|Xcode_|brew install/, 'the version is in one place');
  assert.match(action, /^        XCODE: '\d+\.\d+'$/m);
});

const PARTS = fileURLToPath(new URL('../.github/workflows/apple-parts.mjs', import.meta.url));
test('before TestFlight and at night every part of the app checks runs, and a pull request runs what it changed', t => {
  const data = ['train', 'warm-ups', 'snapshots', 'file checks', 'programs', 'replace', 'the backup file', 'the daily copy in iCloud Drive', 'old data'].map(name => `/* ---------- ${name} ---------- */\nmade up\n`).join('');
  const dir = mkdtempSync(join(tmpdir(), 'site-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: dir, env, stdio: 'pipe' });
  const put = (file, text) => { mkdirSync(join(dir, file, '..'), { recursive: true }); writeFileSync(join(dir, file), text); };
  const commit = () => { git('add', '-A'); git('commit', '-q', '-m', 'made up'); };
  const answer = event => {
    const out = join(dir, '..', `${dir.split('/').pop()}-out`);
    writeFileSync(out, '');
    t.after(() => rmSync(out, { force: true }));
    const { GITHUB_EVENT_NAME, GITHUB_STEP_SUMMARY, ...rest } = env;
    const run = spawnSync(process.execPath, [PARTS], { cwd: dir, encoding: 'utf8', env: { ...rest, GITHUB_OUTPUT: out, ...(event && { GITHUB_EVENT_NAME: event }) } });
    return [run.status, Object.fromEntries(readFileSync(out, 'utf8').trim().split('\n').map(line => line.split('=')))];
  };
  const whole = { tests: 'true', install: 'true', carry: 'true', archive: 'true', build: 'true', open: '["phone","watch"]' };
  git('init', '-q', '-b', 'main');
  put('index.html', '<p>one</p>\n');
  put('page/data.js', data);
  const draws = text => `/* ---------- today ---------- */\n${text}\n`;
  put('page/today.js', draws('one'));
  put('apple/Watch/A.swift', 'a');
  commit();
  assert.notEqual(answer('pull_request')[0], 0, 'when the change cannot be read, the check is red and nothing is left out');
  const nothing = { tests: 'false', install: 'false', carry: 'false', archive: 'false', build: 'false', open: '[]' };
  for (const [file, text] of [['index.html', '<p>two</p>\n'], ['page/today.js', draws('two')]]) {
    put(file, text);
    commit();
    assert.deepEqual(answer('pull_request'), [0, nothing], file);
  }
  const opened = { ...nothing, carry: 'true', build: 'true', open: '["phone"]' };
  for (const [file, text] of [['page/data.js', data.replace('made up', 'changed')], ['page/new.js', 'new']]) {
    put(file, text);
    commit();
    assert.deepEqual(answer('pull_request'), [0, opened], file);
  }
  for (const event of ['push', 'schedule', 'workflow_dispatch', undefined]) assert.deepEqual(answer(event), [0, whole], event);
  git('mv', 'apple/Watch/A.swift', 'made-up.swift'); // a file that leaves counts too
  commit();
  assert.deepEqual(answer('pull_request'), [0, { ...whole, tests: 'false', install: 'false', open: '["watch"]' }]);
  put('README.md', 'text');
  commit();
  assert.deepEqual(answer('pull_request')[1], nothing);
});

test('each file runs the parts it can break, and one that nobody thought of runs them all', () => {
  const parts = (...files) => partsFor(files, () => { throw new Error('the page did not change'); }).join(' ');
  const all = ALL.join(' ');
  assert.equal(parts('apple/Phone/PageView.swift'), 'carry archive phone');
  assert.equal(parts('apple/Watch/FuelWatchApp.swift'), 'carry archive watch');
  assert.equal(parts('apple/Widget/TorPart.swift'), 'carry archive watch');
  assert.equal(parts('apple/PhoneWidget/Made.swift'), 'carry archive');
  assert.equal(parts('apple/project.yml'), 'carry archive phone watch');
  for (const file of ['Watch.entitlements', 'Widget.entitlements', 'Watch-Info.plist']) assert.equal(parts(`apple/Config/${file}`), 'tests carry archive phone watch', file);
  assert.equal(parts('apple/FuelCore/Tests/FuelCoreTests/SyncTests.swift', 'apple/install.sh'), 'tests install');
  assert.equal(parts('apple/FuelCore/Tests/PictureWordsTests/MadeUpPage.swift'), 'tests phone', 'the iPhone steps draw it too');
  assert.equal(parts('fonts/a.woff2', 'README.md', 'test/app.test.mjs', '.github/workflows/test.yml'), 'carry');
  assert.equal(parts('test/apple/open.mjs'), 'phone watch');
  assert.equal(parts('test/one-page.mjs'), 'phone watch');
  assert.equal(parts('.github/workflows/git-login.sh'), 'phone watch');
  assert.equal(parts('test/apple/Watch/OpenWatch.swift'), 'watch');
  assert.equal(parts('docs/body.md', 'test/apple/screen-check.md', 'apple/why-atp.mjs'), '');
  for (const file of ['apple/FuelCore/Sources/FuelCore/Pack.swift', 'apple/FuelCore/Sources/fuel-made-up/main.swift', 'apple/FuelCore/Package.swift', 'apple/MadeUp/A.swift',
    '.github/workflows/apple.yml', '.github/workflows/apple-parts.mjs', '.github/actions/xcode/action.yml']) assert.equal(parts(file), all, file);
});

test('a page change opens the iPhone app when it touches the saved data, the sync or the files it loads', () => {
  const files = ['index.html', ...readdirSync(new URL('../page/', import.meta.url)).sort().map(name => `page/${name}`)];
  const page = new Map(files.map(file => [file, readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')]));
  const all = [...page.values()].join('\n');
  const change = how => new Map([...page].map(([file, text]) => [file, how(text)]));
  const at = name => { const line = `/* ---------- ${name} ---------- */`; assert.ok(all.includes(line), name); return line; };
  // One more line at the start of a part.
  const add = (name, line = 'let madeUp=1;') => change(text => text.replace(at(name), `${at(name)}\n${line}`));
  assert.deepEqual(forPage(page, page), []);
  for (const name of ['views', 'today', 'the Train screen', 'Settings', 'progress']) assert.deepEqual(forPage(page, add(name)), [], name);
  assert.deepEqual(forPage(page, new Map([...page, ['page/style.css', 'made up']])), []);
  for (const name of ['helpers', 'state', 'domain', 'undo', 'the watch']) assert.deepEqual(forPage(page, add(name)), ['phone'], name);
  // What the saved data is made of, each changed in its own place.
  for (const text of ['const DATA_VERSION=1', "const LS='fuel.v1'", 'function applyHealth(', 'function newHealth(', 'function setWorkouts(', 'function healthArrived(', 'function healthRecords(',
    'const newLogs=()=>({', "const REST_KEY=LS+'", 'localStorage.setItem(REST_KEY', 'localStorage.setItem(BODY_ROWS', 'localStorage.setItem(HEALTH_WRITE',
    'b.sets.push(x={block:', 'const exIn=(b,k,slot)=>']) {
    assert.ok(all.includes(text), text);
    assert.deepEqual(forPage(page, change(one => one.replace(text, `/* made up */${text}`))), ['phone'], text);
  }
  const noData = new Map([...page].filter(([file]) => file !== 'page/data.js'));
  assert.deepEqual(forPage(noData, noData), ['phone'], 'the data has another file');
  for (const name of ['train', 'warm-ups', 'snapshots', 'file checks', 'programs', 'replace', 'the backup file', 'the daily copy in iCloud Drive', 'old data']) {
    assert.deepEqual(forPage(page, add(name)), ['phone'], name);
    const renamed = change(text => text.replace(at(name), at('today')));
    assert.deepEqual(forPage(renamed, renamed), ['phone'], `${name} has another name`);
  }
  assert.deepEqual(forPage(page, add('today', 'window.fuelHealth.madeUp()')), ['phone']);
  assert.deepEqual(forPage(page, new Map([...page, ['page/z.js', '']])), ['phone'], 'a new file');
  assert.deepEqual(forPage(page, change(text => text.replace('<script src="page/foods.js"></script>', ''))), ['phone'], 'a file that is not loaded');
  assert.deepEqual(forPage(page, new Map()), ['phone']);
  const settings = 'page/settings.js', at2 = () => [page, add('old data')];
  assert.deepEqual(partsFor([settings], at2), ['carry', 'phone']);
});

test('a change to what the page only draws takes no Mac, and beside anything that takes one it is looked at as before', () => {
  const data = ['train', 'warm-ups', 'snapshots', 'file checks', 'programs', 'replace', 'the backup file', 'the daily copy in iCloud Drive', 'old data'].map(name => `/* ---------- ${name} ---------- */\nmade up\n`).join('');
  const before = new Map([['index.html', 'one'], ['page/data.js', data], ['page/today.js', '/* ---------- today ---------- */\none\n']]);
  const quiet = () => [before, new Map([...before, ['page/today.js', '/* ---------- today ---------- */\ntwo\n']])];
  const saved = () => [before, new Map([...before, ['page/data.js', data.replace('made up', 'changed')]])];
  const parts = (files, page = quiet) => partsFor(files, page).join(' ');

  // The page alone, also with text, tests and other files that no Mac reads.
  assert.equal(parts(['index.html', 'page/today.js', 'page/style.css']), '');
  assert.equal(parts(['page/today.js', 'docs/look.md', 'test/today.test.mjs', 'sw.js', '.github/workflows/test.yml']), '');
  // The page where it keeps or sends data.
  assert.equal(parts(['page/data.js'], saved), 'carry phone');
  // An app alone.
  assert.equal(parts(['apple/Watch/FuelWatchApp.swift']), 'carry archive watch');
  // Mixed.
  assert.equal(parts(['page/today.js', 'apple/Watch/FuelWatchApp.swift']), 'carry archive watch');
  assert.equal(parts(['page/today.js', 'apple/FuelCore/Tests/FuelCoreTests/SyncTests.swift']), 'tests carry');
  assert.equal(parts(['page/today.js', 'apple/install.sh']), 'install carry');
  assert.equal(parts(['page/today.js', 'test/apple/Watch/OpenWatch.swift']), 'carry watch');
  assert.equal(parts(['page/today.js', 'fonts/a.woff2']), 'carry');
  // A file that no rule knows.
  assert.equal(parts(['apple/MadeUp/A.swift']), ALL.join(' '));
  assert.equal(parts(['page/today.js', 'apple/MadeUp/A.swift']), ALL.join(' '));
});

test('page code that can reach saved data keeps the iPhone build, and only what draws does without', () => {
  const files = ['index.html', ...readdirSync(new URL('../page/', import.meta.url)).sort().map(name => `page/${name}`)];
  const page = new Map(files.map(file => [file, readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')]));
  // One more line right after `text`, which is in `file`.
  const after = (file, text) => {
    assert.ok(page.get(file).includes(text), `${file}: ${text}`);
    return partsFor([file], () => [page, new Map([...page, [file, page.get(file).replace(text, `${text}\n/* made up */let madeUp=1;`)]])]).join(' ');
  };
  const part = name => `/* ---------- ${name} ---------- */`;

  // None of these calls save, and the watch's entries go through them.
  for (const text of ['function tickSet(b,x,at,date){', 'function untickSet(b,x,at){', 'function trSet(s,i){', 'function warmPut(x,field,value,at,from){']) {
    assert.equal(after('page/train.js', text), 'carry phone', text);
  }
  for (const name of ['train', 'warm-ups']) assert.equal(after('page/train.js', part(name)), 'carry phone', name);
  for (const name of ['targets', 'actions']) assert.equal(after('page/train.js', part(name)), 'carry', name);
  for (const name of ['pasted lines', 'the rows of a day', 'actions']) assert.equal(after('page/foods.js', part(name)), 'carry', name);
  for (const name of ['goals and targets', 'actions']) assert.equal(after('page/settings.js', part(name)), 'carry', name);
  assert.equal(after('page/app.js', part('actions')), 'carry', 'where a weight is typed');
  assert.equal(after('page/app.js', part('sheets')), 'carry');
  assert.equal(after('index.html', "'use strict';"), 'carry', 'the script in index.html');

  // What Today shows and in what order is stored on the phone, and a redraw first saves the targets the goal gives.
  for (const text of ['function bodyRows(){', 'function setBodyRows(list){', 'bodyRow(d){', 'bodyMove(d){']) assert.equal(after('page/today.js', text), 'carry', text);
  assert.equal(after('page/today.js', part('the chosen readings')), 'carry');
  for (const text of ['function render(other){', 'syncGoal();']) assert.equal(after('page/app.js', text), 'carry', text);
  const app = page.get('page/app.js'), unsynced = app.replace('  if(other!==true)syncGoal();\n', '');
  assert.notEqual(unsynced, app);
  assert.deepEqual(partsFor(['page/app.js'], () => [page, new Map([...page, ['page/app.js', unsynced]])]), ['carry'], 'the redraw without its syncGoal');

  // What no part in DRAWS may hold: a save, a write to the saved state or to storage, or a call that does one of these.
  const writes = /\b(save|undoable|setBodyRows|syncGoal)\(|\b(S\.[\w.]+|S\[[^\]]*\])\s*[-+]?=[^=]|delete S\.|(\blocalStorage|\bstore\(\))(\.(setItem|removeItem|clear)\(|(\.\w+|\[[^\]]*\])\s*=[^=])|delete localStorage\b/;
  for (const line of ['save();', "undoable('made up',()=>{})", 'S.meta.made=1', 'localStorage.setItem(K,v)', 'localStorage.removeItem(K)', "localStorage['made']=1",
    'store().setItem(K,v)', 'setBodyRows([])', 'syncGoal();']) assert.match(line, writes);
  for (const line of ['localStorage.getItem(K)', "if(S.meta.made==='1')"]) assert.doesNotMatch(line, writes);
  for (const [file, names] of Object.entries(DRAWS)) {
    for (const name of names) {
      assert.equal(after(file, part(name)), '', name);
      const own = page.get(file).split(part(name))[1].split('\n/* ---------- ')[0];
      assert.doesNotMatch(own, writes, `${name} writes saved data: take it out of DRAWS`);
    }
  }
  assert.equal(after('page/style.css', ':root{'), '');
  const unloaded = new Map([...page, ['index.html', page.get('index.html').replace('<link rel="stylesheet" href="page/today.css">', '')]]);
  assert.deepEqual(partsFor(['index.html'], () => [page, unloaded]), ['carry', 'phone'], 'the files it loads');
  // A part that is new counts until it is named.
  const added = new Map([...page, ['page/progress.js', `${page.get('page/progress.js')}\n${part('made up')}\nlet madeUp=1;\n`]]);
  assert.deepEqual(partsFor(['page/progress.js'], () => [page, added]), ['carry']);
});

test('the app checks start for everything the apps are made of', () => {
  const paths = workflow('apple.yml').match(/^    paths: \[(.+)\]$/m)[1].split(', ');
  assert.deepEqual(APP, ['apple', 'index.html', 'page', 'fonts']);
  for (const path of APP) assert.ok(paths.includes(path.includes('.') ? path : `${path}/**`), path);
  // What a path starts for must have a part to run. One made-up file in each.
  for (const path of paths) assert.notDeepEqual(partsFor([path.replace('**', 'made/up.x')], () => [new Map(), new Map()]), [], path);
});

test('the made-up phone is a year in size, and the page makes a watch pack from it', () => {
  const year = madeUpYear(new Date(2030, 0, 15, 12));
  assert.ok(Object.keys(year.log).length > 365);
  const { sets, times } = year.training.blocks['made-up-year'];
  assert.ok(sets.length > 3000 && Object.keys(times).length > 150);
  const pack = JSON.parse(packFrom(new URL('../index.html', import.meta.url), madeUpYear()));
  assert.equal(pack.saved.length, 3);
  assert.equal(pack.program.block, 'made-up-year');
  assert.ok(pack.program.days.length > 0 && pack.weight.kg > 0);
});

test('an update may add to the data, and anything that is gone or changed counts as lost', () => {
  const before = { log: { a: { entries: [{ id: 1, g: 5 }, { id: 2, g: 6 }] } }, note: null };
  const after = change => { const copy = structuredClone(before); change(copy); return lost(before, copy); };
  assert.deepEqual(after(() => {}), []);
  assert.deepEqual(after(d => { d.log.a.entries.push({ id: 3 }); d.log.b = {}; d.log.a.entries[0].at = 9; }), []);
  assert.deepEqual(after(d => d.log.a.entries.shift()), ['/log/a/entries[0]']);
  assert.deepEqual(after(d => { d.log.a.entries[1].g = 7; }), ['/log/a/entries[1]']);
  assert.deepEqual(after(d => { delete d.note; }), ['/note']);
  assert.deepEqual(after(d => { d.log = null; }), ['/log']);
  assert.deepEqual(after(d => d.log.a.entries.reverse()), ['/log/a/entries[1]']);
});

test('the version before makes its own data, also one from before the tool for it', () => {
  const now = readFileSync(new URL('../apple/FuelCore/Package.swift', import.meta.url), 'utf8');
  assert.equal(withTool(now), now);
  const older = now.replace(/^.*fuel-made-up.*\n/m, '');
  assert.notEqual(older, now);
  assert.equal(withTool(older), now);
  assert.throws(() => withTool('let package = 1'));
});

test('the version before is taken from what its own run kept, and from nothing else', t => {
  const dir = mkdtempSync(join(tmpdir(), 'site-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const put = (file, text) => { mkdirSync(join(dir, file, '..'), { recursive: true }); writeFileSync(join(dir, file), text); };
  const kept = join(dir, 'kept'), made = commit => {
    put('out/Fuel.app/Fuel', commit);
    put('bin/fuel-made-up', commit);
    put('bin/FuelCore_FuelCore.bundle/scores.json', commit);
    keep(kept, commit, join(dir, 'out/Fuel.app'), join(dir, 'bin/fuel-made-up'));
  };
  assert.equal(keptOf(undefined, 'one', 'Fuel'), null);
  assert.equal(keptOf(kept, 'one', 'Fuel'), null);
  made('one');
  made('two');
  assert.equal(keptOf(kept, 'one', 'Fuel'), null, 'another version');
  assert.equal(keptOf(kept, 'two', 'FuelWatch'), null, 'the other app');
  const { app, tool } = keptOf(kept, 'two', 'Fuel');
  for (const file of [join(app, 'Fuel'), tool, join(tool, '../FuelCore_FuelCore.bundle/scores.json')]) assert.equal(readFileSync(file, 'utf8'), 'two');
});

test('a command that hangs is ended, and one that fails says so at once', () => {
  assert.equal(run(process.execPath, ['-e', 'console.log(5)'], 10_000), '5');
  assert.throws(() => run('sleep', ['20'], 100, 2), /sleep 20 took over/);
  assert.throws(() => run(process.execPath, ['-e', 'process.exit(3)'], 10_000, 2), { status: 3 });
});

test('a setup command that fails is retried once, and a second failure is thrown', () => {
  const tried = (failures) => {
    const steps = [];
    const command = () => {
      steps.push('run');
      if (steps.filter(s => s === 'run').length <= failures) throw new Error(`failure ${steps.length}`);
      return 'done';
    };
    let result;
    try { result = retriedOnce(command, error => steps.push(error.message)); } catch (error) { result = `threw ${error.message}`; }
    return [result, ...steps];
  };
  assert.deepEqual(tried(0), ['done', 'run']);
  assert.deepEqual(tried(1), ['done', 'run', 'failure 1', 'run']);
  assert.deepEqual(tried(2), ['threw failure 3', 'run', 'failure 1', 'run']);
});

test('a service of iOS that did not switch off is switched off again', async () => {
  // `fails` says which command fails in which round. `forgets` is the round after which the simulator starts again.
  const tried = async (fails, forgets) => {
    const off = new Set(), asked = [], told = [];
    let rounds = 0;
    const disable = async (label, round) => {
      asked.push(`${label}${round}`);
      if (fails(label, round)) return 'made-up reason';
      off.add(label);
    };
    const read = () => {
      if (++rounds === forgets) off.clear();
      return ['a', 'b', 'c'].map(label => `\t"${label}" => ${off.has(label) ? 'disabled' : 'enabled'}`).join('\n');
    };
    const on = await switchedOff(['a', 'b', 'c'], disable, read, (left, why) => told.push(`${left.join('')}: ${why}`));
    return { on, asked: asked.join(' '), told };
  };
  assert.deepEqual(await tried(() => false), { on: [], asked: 'a1 b1 c1', told: [] });
  assert.deepEqual(await tried((label, round) => label === 'b' && round === 1), { on: [], asked: 'a1 b1 c1 b2', told: ['b: made-up reason'] });
  assert.deepEqual(await tried(() => false, 1), { on: [], asked: 'a1 b1 c1 a2 b2 c2', told: ['abc: No command failed.'] }, 'a new start forgot them');
  assert.deepEqual(await tried(label => label === 'c'),
    { on: ['c'], asked: 'a1 b1 c1 c2 c3', told: Array(3).fill('c: made-up reason') }, 'it gives up, and says which stayed on');

  // The iPhone simulator goes through it, and a stuck check ends early enough for GitHub to keep its log.
  const script = readFileSync(new URL('./apple/open.mjs', import.meta.url), 'utf8');
  assert.match(script, /await switchedOff\(labels, disable, read, /);
  const job = readFileSync(new URL('../.github/workflows/apple.yml', import.meta.url), 'utf8').split('\n  open:')[1];
  const ends = Number(script.match(/ALL = (\d+)/)[1]), limit = Number(job.match(/timeout-minutes: (\d+)/)[1]);
  assert.ok(limit - ends >= 20, `${limit - ends} minutes are left for the clean-up and the log`);
});

test('an app is opened once more only when the test ended without judging it', async () => {
  // The last lines of both logs, as Xcode writes them.
  const end = '\nFailing tests:\n\tOpenWatch.testOpen()\n\n** TEST EXECUTE FAILED **\n\nTesting started\n';
  const ended = `Test Case '-[WatchSteps.OpenWatch testOpen]' started.\n${end}`;
  const wrong = `/made/up/OpenWatch.swift:23: error: -[WatchSteps.OpenWatch testOpen] : XCTAssertTrue failed - Body does not show 60\n${end}`;
  const tried = async (logs, crash = false) => {
    const steps = [];
    const attempt = async number => {
      steps.push(number);
      const log = logs[number - 1];
      if (log !== null) throw Object.assign(new Error(`failure ${number}`), { log });
    };
    try { await judged(attempt, async () => crash, error => steps.push(error.message)); } catch (error) { steps.push(`threw ${error.message}`); }
    return steps;
  };
  assert.deepEqual(await tried([null]), [1]);
  assert.deepEqual(await tried([ended, null]), [1, 'failure 1', 2], 'the test never finished');
  assert.deepEqual(await tried([ended, ended]), [1, 'failure 1', 2, 'threw failure 2'], 'a second failure counts');
  assert.deepEqual(await tried([ended, wrong]), [1, 'failure 1', 2, 'threw failure 2']);
  assert.deepEqual(await tried([wrong, null]), [1, 'threw failure 1'], 'a check that failed is never tried again');
  assert.deepEqual(await tried([ended, null], true), [1, 'threw failure 1'], 'nor an app that crashed');
  assert.deepEqual(await tried(['Test Case started.\n', null]), [1, 'threw failure 1'], 'nor a test that hung or was stopped');
  assert.deepEqual(await tried([undefined, null]), [1, 'threw failure 1']);

  // The opening itself goes through it.
  const script = readFileSync(new URL('./apple/open.mjs', import.meta.url), 'utf8');
  assert.match(script, /await judged\(attempt, /);
  assert.match(script, /throw Object\.assign\(error, \{ log: text \}\);/);
});

test('a crash report that comes late is waited for, also the one of the test program', async () => {
  const looked = async (comes, seconds) => {
    let waited = 0;
    const found = await awaited(() => (waited >= comes ? ['made-up.ips'] : []), seconds, async ms => { waited += ms / 1000; });
    return [found.length, waited];
  };
  assert.deepEqual(await looked(20, 60), [1, 22], 'and two seconds for the rest of it');
  assert.deepEqual(await looked(Infinity, 60), [0, 60]);
  assert.deepEqual(await looked(20, 0), [0, 0]);
  const script = readFileSync(new URL('./apple/open.mjs', import.meta.url), 'utf8');
  assert.match(script, /await explain\(result, from, noVerdict\(error\.log \?\? ''\)\);/);
  assert.match(script, /await awaited\(\(\) => newReports\(since, `\$\{kind\.steps\}-Runner`\), ended \? 60 : 0\)/);
});

test('the reason a test failed comes from the result Xcode keeps', () => {
  const summary = { result: 'Failed', testFailures: [{ failureText: 'Test crashed with signal kill.', testIdentifierString: 'OpenWatch/testOpen()' }] };
  assert.deepEqual(failures(JSON.stringify(summary)), ['OpenWatch/testOpen(): Test crashed with signal kill.']);
  assert.deepEqual(failures('{}'), []);
});

test('a crash is shown with the lines of its own report', () => {
  const report = {
    procName: 'Fuel', osVersion: { train: 'iOS 27.0' }, exception: { type: 'EXC_BREAKPOINT', signal: 'SIGTRAP' },
    termination: { indicator: 'Trace/BPT trap: 5' }, asi: { 'libswiftCore.dylib': ['Fatal error: made up'] }, faultingThread: 1,
    usedImages: [{ name: 'Fuel' }], threads: [{}, { queue: 'made-up', frames: [
      { imageIndex: 0, imageOffset: 4096, symbol: 'static BodyScores.rows', symbolLocation: 12, sourceFile: 'BodyScores.swift', sourceLine: 489 },
      { imageIndex: 0, imageOffset: 4097, sourceFile: '<compiler-generated>' }] }],
  };
  assert.deepEqual(crashLines('Fuel.ips', '{"app_name":"Fuel"}\n' + JSON.stringify(report, null, 2)), [
    'Crash report Fuel.ips', 'Process: Fuel, iOS 27.0', 'Exception: {"type":"EXC_BREAKPOINT","signal":"SIGTRAP"}',
    'Termination: {"indicator":"Trace/BPT trap: 5"}', 'libswiftCore.dylib: Fatal error: made up', 'Thread 1 crashed, queue made-up:',
    ' 0  Fuel  static BodyScores.rows + 12 (BodyScores.swift:489)', ' 1  Fuel  0x1001',
  ]);
});

const LOGIN = fileURLToPath(new URL('../.github/workflows/git-login.sh', import.meta.url));
const TOKEN = 'made-up-token';
const basic = token => Buffer.from(`x-access-token:${token}`).toString('base64');

// A repository that only a signed-in git can read, as a private one on GitHub: git's own server behind a password.
async function locked(t) {
  const r = made(t), seen = [];
  const root = join(r.dir, '..');
  const server = createServer((request, response) => {
    seen.push(request.headers.authorization);
    if (request.headers.authorization !== `basic ${basic(TOKEN)}`) return response.writeHead(401, { 'WWW-Authenticate': 'Basic' }).end();
    const [path, query = ''] = request.url.split('?');
    const cgi = spawn('git', ['http-backend'], { env: { ...env, GIT_PROJECT_ROOT: root, GIT_HTTP_EXPORT_ALL: '1', PATH_INFO: path, QUERY_STRING: query,
      REQUEST_METHOD: request.method, CONTENT_TYPE: request.headers['content-type'] ?? '', HTTP_CONTENT_ENCODING: request.headers['content-encoding'] ?? '',
      GIT_PROTOCOL: request.headers['git-protocol'] ?? '' } });
    request.pipe(cgi.stdin);
    const out = [];
    cgi.stdout.on('data', part => out.push(part));
    cgi.on('close', () => {
      const all = Buffer.concat(out), end = all.indexOf('\r\n\r\n');
      const headers = Object.fromEntries(all.subarray(0, end).toString().split('\r\n').map(line => line.split(': ')));
      response.writeHead(parseInt(headers.Status ?? '200'), headers).end(all.subarray(end + 4));
    });
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const url = `http://127.0.0.1:${server.address().port}`;
  const clone = join(r.dir, '..', 'clone');
  execFileSync('git', ['init', '-q', clone], { env });
  execFileSync('git', ['remote', 'add', 'origin', `${url}/remote.git`], { cwd: clone, env });
  // Not spawnSync: the server answers from this same process.
  const run = (more, ...args) => new Promise(done => {
    const { GITHUB_ACTIONS, GH_TOKEN, ...rest } = env;
    execFile('bash', [LOGIN, ...args], { cwd: clone, env: { ...rest, GITHUB_SERVER_URL: url, GIT_TERMINAL_PROMPT: '0', NO_PROXY: '127.0.0.1', ...more } },
      (error, stdout, stderr) => done({ status: error ? error.code : 0, stdout, stderr }));
  });
  return { ...r, clone, run, seen };
}

test('on GitHub, what is read from origin is signed in with the workflow’s token, which is never printed', async t => {
  const r = await locked(t);
  const github = { GITHUB_ACTIONS: 'true', GH_TOKEN: TOKEN };
  const list = ok(await r.run(github, 'ls-remote', 'origin', 'refs/heads/gh-pages'));
  assert.equal(list.stdout, `${r.first}\trefs/heads/gh-pages\n`, 'only what git says, as the test of old data reads it');
  const fetched = ok(await r.run(github, 'fetch', '--quiet', '--no-tags', '--depth=1', 'origin', r.first));
  execFileSync('git', ['cat-file', '-e', `${r.first}:index.html`], { cwd: r.clone, env });
  assert.ok(r.seen.length > 1);
  for (const sent of r.seen) assert.equal(sent, `basic ${basic(TOKEN)}`, 'from the first request on');
  assert.doesNotMatch(readFileSync(join(r.clone, '.git/config'), 'utf8'), /extraheader|basic/i, 'the login is not kept');
  for (const said of [list, fetched]) for (const secret of [TOKEN, basic(TOKEN)]) assert.ok(!(said.stdout + said.stderr).includes(secret));
});

test('on GitHub, a missing or refused login fails and says why', async t => {
  const r = await locked(t);
  const none = await r.run({ GITHUB_ACTIONS: 'true' }, 'ls-remote', 'origin');
  assert.equal(none.status, 1);
  assert.match(none.stderr, /No GitHub login to read the repository with\. Give this step GH_TOKEN/);
  assert.equal(r.seen.length, 0, 'nothing is asked without a login');
  const refused = await r.run({ GITHUB_ACTIONS: 'true', GH_TOKEN: 'made-up-wrong' }, 'ls-remote', 'origin');
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /git ls-remote failed, signed in with the workflow's token.*contents: read/);
  for (const secret of ['made-up-wrong', basic('made-up-wrong')]) assert.ok(!(refused.stdout + refused.stderr).includes(secret));
});

test('on your own Mac, git uses its own login', async t => {
  const r = await locked(t);
  const own = await r.run({ GH_TOKEN: TOKEN }, 'ls-remote', 'origin');
  assert.notEqual(own.status, 0, 'this Mac has no login for the made-up server');
  assert.deepEqual([...new Set(r.seen)], [undefined], 'and GH_TOKEN is left alone');
});

test('the two reads of origin with no kept login go through it, and are given the token', () => {
  const apple = workflow('apple.yml'), browser = workflow('browser.yml');
  assert.match(apple, /\n          GH_TOKEN: \$\{\{ github\.token \}\}\n        run: \|\n.*\n          bash \.github\/workflows\/git-login\.sh fetch /);
  assert.match(apple, /^    paths: \[.*\.github\/workflows\/git-login\.sh.*\]$/m);
  assert.match(browser, /- run: npx playwright test .*\n        env:\n          GH_TOKEN: \$\{\{ github\.token \}\}/);
  assert.match(browser, /\npermissions:\n  contents: read\n\n/);
  const old = readFileSync(new URL('browser/old-data.spec.mjs', import.meta.url), 'utf8');
  for (const text of [apple, old]) assert.doesNotMatch(text, /\bgit (fetch|ls-remote|clone|pull)\b|\bgit\('(fetch|ls-remote|clone|pull)'/);
});
