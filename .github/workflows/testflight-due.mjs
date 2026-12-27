// Starts testflight.yml on main when a build is due. testflight-due.yml runs it after each merge and every half hour.
//
//   node .github/workflows/testflight-due.mjs     in a checkout of main, with GH_TOKEN and GITHUB_REPOSITORY
//
// It keeps no list of what waits: it compares main with the last run of testflight.yml. So whatever was merged since
// goes out in the next build, also after a look that failed or was skipped.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export const HOURS = 3;
// What the apps are made of. A merge of anything else sends no build.
export const APP = ['apple', 'index.html', 'page', 'fonts'];

/** Whether to start a build now, and why. `runs` are the runs of testflight.yml on main, as GitHub lists them, newest
 *  first. `changed` says whether the apps differ between two commits, or between one and main. `ran` says whether a
 *  cancelled run had begun its jobs. */
export function due(runs, now, changed, ran) {
  // One that was cancelled while it waited in line took nothing and tried nothing. One cancelled later counts as failed:
  // GitHub also calls it cancelled when a job hangs until its time limit. Only the last two are looked at.
  const tried = [];
  for (const run of runs) {
    if (run.conclusion !== 'cancelled' || ran(run)) tried.push(run);
    if (tried.length === 2) break;
  }
  const [last, before] = tried;
  // A build that failed is tried once more, as the cause may be GitHub or Apple. Not when the try before it had the same
  // apps: if that one passed, they are on TestFlight already, and if it failed, they wait for a merge or a run by hand.
  // Each try takes an hour of Mac time.
  const bad = (run) => run?.status === 'completed' && run.conclusion !== 'success';
  const failed = bad(last), again = failed && !(before?.status === 'completed' && !changed(before.head_sha, last.head_sha));
  if (last && !again && !changed(last.head_sha)) {
    const why = !failed ? 'The apps have not changed since the last build.'
      : bad(before) ? 'The last two builds failed or were cancelled, and the apps have not changed since.'
      : 'The last build failed or was cancelled. Its apps were already sent, so it is not tried again.';
    return { start: false, why };
  }
  // Running a run again gives it a new start, so the newest start need not be in the first line.
  const hours = (now - Math.max(0, ...runs.map((run) => Date.parse(run.run_started_at)))) / 3600e3;
  if (hours < HOURS) return { start: false, waits: true, why: `The last build started ${Math.floor(hours * 60)} minutes ago. The changes wait until that is ${HOURS} hours.` };
  return { start: true, why: again ? 'The last build failed or was cancelled, so it is tried once more.' : 'The apps have changed, so a new build starts.' };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const gh = (...args) => execFileSync('gh', ['api', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
  const workflows = `repos/${process.env.GITHUB_REPOSITORY}/actions/workflows`;
  const list = () => JSON.parse(gh(`${workflows}/testflight.yml/runs?branch=main&per_page=50`)).workflow_runs;
  const changed = (from, to = 'HEAD') => {
    git('fetch', '--quiet', '--depth=1', 'origin', from, ...(to === 'HEAD' ? [] : [to]));
    return git('diff', '--name-only', from, to, '--', ...APP) !== '';
  };
  // GitHub makes the jobs of a run only once its turn in line has come.
  const ran = (run) => JSON.parse(gh(`repos/${process.env.GITHUB_REPOSITORY}/actions/runs/${run.id}/jobs`)).total_count > 0;

  const runs = list(), { start, waits, why } = due(runs, Date.now(), changed, ran);
  // GitHub turns the half-hourly look off after 60 quiet days. Something waits for it now, so it is turned on.
  if (waits) gh('-X', 'PUT', `${workflows}/testflight-later.yml/enable`);
  if (start) {
    gh('-X', 'POST', `${workflows}/testflight.yml/dispatches`, '-f', 'ref=main');
    // GitHub lists the new run a moment later. The next look must see it, or it would start a second one.
    for (let tries = 0; list()[0]?.id === runs[0]?.id; tries++) {
      if (tries === 12) throw new Error('GitHub took the start, but shows no new TestFlight run after a minute.');
      await sleep(5000);
    }
  }
  console.log(why);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${why}\n`);
}
