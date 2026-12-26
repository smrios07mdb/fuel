// The changes of docs/declutter.md, made on the open page for the "after" pictures. Loaded into the page by draw.cjs.
// Nothing here is app code: each function takes words off the screen as the page drew it, or rewrites them.
window.D = (() => {
  const app = () => document.querySelector('.sheet.on') || document.querySelector('#app');
  // The innermost elements whose text holds `text`.
  const all = text => [...app().querySelectorAll('*')].filter(e => e.textContent.includes(text) && ![...e.children].some(c => c.textContent.includes(text)));
  const el = text => {
    const found = all(text)[0];
    if (!found) throw new Error('not on the screen: ' + text);
    return found;
  };
  // Takes the words off: the element that holds them, or the nearest `up` around it.
  const rm = (text, up) => { const e = el(text); (up ? e.closest(up) : e).remove(); };
  const rmAll = (text, up) => all(text).forEach(e => (up ? e.closest(up) : e).remove());
  // Rewrites the words where they stand.
  const set = (text, to) => {
    const walk = document.createTreeWalker(el(text), NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.nodeValue.includes(text)) { n.nodeValue = n.nodeValue.replace(text, to); return; }
    el(text).textContent = el(text).textContent.replace(text, to);
  };
  // Closes a card to one row that opens it.
  const door = (text, label) => { el(text).closest('.card').outerHTML = `<div class="card" style="padding:0"><button class="row" style="border-top:0"><span class="nm">${label}</span>${GO}</button></div>`; };
  // The words a person can see, without what only VoiceOver reads.
  const words = root => {
    let n = 0;
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const e = node.parentElement;
      if (e.closest('.sr,svg') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      n += node.textContent.trim().split(/\s+/).filter(Boolean).length;
    }
    return n;
  };

  // ---------- Today's card ----------
  const big = (n, unit, before) => `${before ? before + ' ' : ''}<span style="font-family:var(--display);font-weight:800;font-size:20px;line-height:1.2">${n}</span>${unit ? ' ' + unit : ''}`;
  const tag = text => `<span style="display:inline-block;margin-top:4px;padding:1px 10px;border:2px solid var(--white);border-radius:999px">${text}</span>`;
  const bar = (fill, band, dot, text) => `<span style="display:block;position:relative;width:92px;height:10px;margin:8px auto 5px;border:2px solid var(--white);border-radius:999px">`
    + (band ? `<i style="position:absolute;top:0;bottom:0;left:${band[0]}%;width:${band[1] - band[0]}%;background:var(--lime)"></i>` : '')
    + (fill ? `<i style="position:absolute;top:0;bottom:0;left:0;width:${fill}%;background:var(--pink);border-radius:999px 0 0 999px"></i>` : '')
    + (dot ? `<i style="position:absolute;top:-6px;left:calc(${dot}% - 4px);width:4px;height:18px;border-radius:3px;background:var(--white);border:2px solid var(--ink)"></i>` : '')
    + `</span>${text}`;
  /* The card as chosen on Dec 26: a bar under Sleep and under Load, no sentence about the day, and the names either
     above the drawings (names: 'top') or not written (names: 'none'). shape A, B or C is kept for the picture of the
     three shapes. line and sub: an empty state's words. button: its words. plain: a button that is not lime. */
  function card({ shape = 'C', names = 'under', line, sub, button, plain }) {
    const cell = document.querySelector('.cell'), [sleep, atp, load] = cell.querySelectorAll('.ccol');
    const under = col => col.querySelector(':scope > span');
    const hours = (under(sleep).textContent.match(/[\d:]+/) || [])[0], aim = (under(load).textContent.match(/[\d.]+–[\d.]+/) || [])[0];
    const now = parseFloat(load.getAttribute('aria-label')) || null;
    under(atp).remove(); // Tor's colour and eyes say Go, Ease off or Rest
    if (!hours) under(sleep).remove();
    else under(sleep).innerHTML = shape === 'A' ? big(hours, 'h') : shape === 'B' ? tag(hours + ' h') : bar(Math.min(100, toMin(hours) / 4.8), null, null, hours + ' of 8:00');
    if (!aim) under(load).remove();
    else {
      const [from, to] = aim.split('–').map(Number);
      under(load).innerHTML = shape === 'A' ? big(aim, '', 'aim') : shape === 'B' ? tag('aim ' + aim) : bar(null, [from / .21, to / .21], now && now / .21, 'aim ' + aim);
    }
    for (const col of [sleep, atp, load]) {
      const name = col.querySelector(':scope > b');
      if (names === 'none') name.remove();
      if (names === 'top') { name.style.margin = '0 0 2px'; col.prepend(name); }
    }
    const right = cell.querySelector('.cright');
    right.innerHTML = (line ? `<h2 class="msg"><span>${line}</span></h2>` : '') + (sub ? `<p class="csub">${sub}</p>` : '')
      + (button ? `<button class="btn ${plain ? '' : 'pri '}full">${button}</button>` : '');
  }
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

  function today(names = 'top') {
    card({ names, button: 'Start workout' });
    // My day: the hours are on the card
    const sleep = [...document.querySelectorAll('.row')].find(r => r.textContent.includes('11:05 PM'));
    [...sleep.children].find(c => c.textContent.includes('7:42')).remove();
    // Health today: one "usual" in the heading, not six
    document.querySelectorAll('.mc .chip').forEach(c => {
      const text = [...c.childNodes].find(n => n.nodeType === 3);
      text.nodeValue = text.nodeValue.replace(/ (above|below) usual/, '').replace('Same as usual', 'Same');
    });
    set('Health today', 'Health today, against usual');
    rm('How ATP is worked out', '.row'); // the same page as Tor above
    rm('Day by day');
  }

  // ---------- the pages behind the cards ----------
  // Takes off the whole line of a card that holds the words: the child of the card they are in.
  const rmRow = text => { let e = el(text); while (e.parentElement && !e.parentElement.matches('.card,.cardlist,#app')) e = e.parentElement; e.remove(); };
  // One closed row at the foot of a page, for what explains and never changes.
  const foot = label => (app().querySelector('.pcols,.reads') || app()).insertAdjacentHTML('beforeend',
    `<div class="card" style="padding:0;margin-top:14px"><button class="row" style="border-top:0"><span class="nm">${label}</span>${GO}</button></div>`);

  function atp() {
    rm('ATP is how recovered'); // to "How ATP is worked out"
    rm('It comes from your watch.');
    rm('The chips are points'); // to "How ATP is worked out"
    set('Strength training brought 11.2. You are inside the range, so anything more is a choice.', 'You are inside the range.');
    set('For 7:45 of sleep before your usual 6:45 AM. Today’s Load adds 10 minutes.', 'For 7:45 of sleep.');
    foot('How ATP is worked out');
  }
  function sleep() {
    rm('Sleep says how well'); // to "How Sleep is worked out"
    set(' Normal for you is 76 to 88.', '');
    rm('Hours asleep against the hours you needed.');
    set('Stages show when your watch recorded them. They are not in the score.', 'Stages are not in the score.');
    door('Three short nights added 15 minutes.', 'Why you needed 8:00');
    rm('That gives you the 8:00 you need');
    foot('How Sleep is worked out');
  }
  function load() {
    rm('Load is how hard your heart worked'); // to "How Load is worked out"
    rm('Shares of the day’s effort.'); // to "How Load is worked out"
    door('ATP said Go this morning.', 'Why the aim is 11.5 to 14.5');
    rm('Each point above your usual');
    foot('How Load is worked out');
  }
  function reading() {
    rm('The small changes in time between heartbeats'); // to "What heart rate variability is"
    set('Your usual is 58 ms. Half of your last 30 nights were between 53 and 64 ms.', 'Usual 58 ms. Normal 53 to 64.');
    set('Load 6.8, usual 11.6. After days like it: 9 ms higher, 9 days against 21.', 'Load 6.8, usual 11.6.');
    set('6:48 asleep. On nights under 7 hours: 8 ms lower, 8 nights against 22.', '6:48 asleep.');
    rm('After a last meal before 8 PM');
    rm('Aim for Load 11.5 to 14.5.'); // on Today and on ATP
    rm('Be asleep by 10:50 PM to keep it up.');
    foot('What heart rate variability is');
  }

  function workout() {
    rm('Load came from heart rate, which covered all 35 minutes.'); // said only when minutes are missing
    rm('Today’s Load is 12.6, inside your aim'); // on Today
  }

  // ---------- the tabs ----------
  function foods() {
    set('. One bead is 10 g.', '');
    rm('Paste a meal', '.row'); // both are behind the plus
    rm('Copy last day', '.row');
  }
  function saved() {
    app().querySelectorAll('.row .chip, .nm .chip').forEach(c => { if (c.textContent.trim() === 'generic') c.remove(); }); // the line above says all 15
    rm('+ Recipe', 'button');
    rm('Search USDA', 'button');
    set('Add ingredient', 'Add');
  }
  function train() {
    rm('35% of 25 lb');
    rm('65% of 25 lb');
  }
  function progress() {
    rm('A dish fills as you eat');
    set('Sets this week. The dashed box is your aim.', 'Sets this week.');
    app().querySelectorAll('.chip').forEach(c => { if (c.textContent.trim() === 'Short') c.remove(); }); // the heading says they are short
  }
  function week() {
    rm('no complete days');
    all('— of 2,600').forEach(e => { e.textContent = ''; });
    rmRow('Plan · Custom');
    rmRow('From intake − burn');
    set('Scale pace swings with water. Judge it across 2 to 3 weeks, not one. Implied pace needs a complete day that also has Health burn.', 'Judge pace across 2 to 3 weeks, not one.');
  }
  function weight() {
    rm('Your weight is down 0.9 lb a week'); // the pink card and the chart's title say it
    set('Dots: daily readings in lb. Line: 7-day average. Touch the chart for values.', 'Dots: each day. Line: 7-day average.');
    rmRow('7-day average, Jan 15');
    rmRow('Trend, 28 days to Jan 15');
    rmRow('Goal date at plan pace');
    rm('7-day averages and 28-day trends to Jan 15');
    rm('To chart body fat, pick it above');
  }
  function settings() {
    rm('Never backed up'); // "No backup yet" is at the top
  }
  function health() {
    rm('mTOR writes food, weights you type');
    rm('mTOR reads weight, body fat');
    rm('A number you type stays');
    foot('What mTOR reads and writes');
  }
  function backup() {
    set('This file holds your food, weight and training, including your programs. Keep it private.', 'Keep this file private.');
    rm('Original files from your old trackers');
    rm('Bring in old data', 'button'); // it has its own row in Settings
    rm('Once a day mTOR copies this file');
    rm('mTOR also keeps snapshots here');
    foot('How backups work');
  }

  return { words, card, today, atp, sleep, load, reading, workout, foods, saved, train, progress, week, weight, settings, health, backup };
})();
