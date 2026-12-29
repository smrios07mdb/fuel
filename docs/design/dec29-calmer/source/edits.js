// The changes proposed in docs/design/dec29-calmer/README.md, made on the open page for its "after" pictures.
// Loaded by draw.cjs. Nothing here is app code: each function redraws one screen of the running page.
window.D = (() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const css = text => document.head.insertAdjacentHTML('beforeend', `<style>${text}</style>`);
  const words = el => (el.innerText.match(/[A-Za-z0-9][^\s]*/g) || []).length;

  // Today. The button names the workout, My day holds what happened, and `health: 'rows'` turns the six tiles
  // into one card of thin rows.
  function today(health) {
    const chev = $('#myday .row > svg:last-of-type').outerHTML;
    const plan = $('#myday .row.todo');
    if (plan) {
      $('.cell .cright .btn').textContent = 'Start ' + $('.nm', plan).firstChild.textContent;
      plan.remove();
    }
    $('#myday .row[data-id="sleep"]')?.remove();
    if (health !== 'rows') return;
    css(`#hrows .row{min-height:56px}#hrows .val b{font-family:var(--display);font-size:20px}
      #hrows .chip{display:inline-flex;align-items:center;gap:4px;min-height:26px;padding:0 6px}#hrows .chip svg{flex:none;width:12px;height:10px;fill:var(--ink);stroke:var(--ink);stroke-width:1.5;stroke-linejoin:round}#hrows .nm{white-space:nowrap}#hrows .row{gap:8px}`);
    const rows = $$('.cells .mc').map(mc => {
      const [value, chip] = $$(':scope > p', mc);
      const unit = $('.u', value).textContent;
      return `<button class="row"><span class="nm">${$('.t span:last-child', mc).textContent}${unit.trim() ? `<small>${unit}</small>` : ''}</span>`
        + `<span class="val"><b>${$('b', value).textContent}</b></span>${chip.innerHTML}${chev}</button>`;
    });
    $('.cells').outerHTML = `<div class="card" id="hrows">${rows.join('')}</div>`;
  }

  // Foods. "Fits what is left" closes to one row beside the two rows at the foot, and the sentence under
  // "Mark day complete" goes.
  function foods() {
    const chev = $('#fquick .row > svg:last-of-type').outerHTML;
    const fits = $$('#ffits .row .nm').map(n => n.firstChild.textContent);
    $('#ffits').remove();
    $('#fquick small')?.remove();
    // What one tap on "Add" logs is on the row: the amount last logged in that meal.
    const last = slot => { const es = entries('2030-01-14').filter(e => e.slot === slot); return { g: Math.round(es.reduce((n, e) => n + e.g, 0)), kcal: fmt(sum(es).kcal) }; };
    for (const row of $$('#fmeals .row.meal')) {
      const add = $('[data-a="addMeal"]', row), small = $('small', row);
      if (!add || !small) continue;
      const amount = last(add.dataset.slot), food = /yogurt/.test(small.textContent);
      small.textContent += food ? `, ${amount.g} g · ${amount.kcal} kcal` : ` · ${amount.kcal} kcal`;
    }
    const icon = $('#fmeals .bi').outerHTML;
    $('#fquick').insertAdjacentHTML('afterbegin', `<button class="row">${icon}<span class="nm">Fits what is left<small>${fits.length} foods and meals</small></span>${chev}</button>`);
  }

  // Train. One set has fields and the lime button: the one to do now, warm-ups too. The others are a line each.
  function train() {
    const ex = $('#ex-0'), now = $('.trnow', ex), line = $('.trline.todo', ex);
    const amt = (w, r) => `<b>${w}</b> <span class="u">lb</span> <span class="x">×</span> <b>${r}</b> <span class="u">reps</span>`;
    const make = (name, html) => { const l = line.cloneNode(true); $('.trset b', l).textContent = name; $('.amt', l).innerHTML = html; return l; };
    $('b', now).textContent = 'Warm-up 1, now';
    const [w, r] = $$('input', now);
    w.placeholder = '10'; r.placeholder = '9';
    $('.trgo', now).textContent = 'Done';
    $('#wu-0', ex).replaceWith(now);
    now.after(make('Warm-up 2', amt(15, 3)), make('Set 1', amt(25, 9)));
  }
  // The rest bar: three buttons. A tap on its words goes to the next set.
  function rest() { $('#rgo').remove(); }

  // Focus mode. The same parts as the card on Train: name, note, last time, target, one table of sets.
  // What is rarely pressed goes behind three dots.
  function focus() {
    const f = $('.focus');
    $('.fhead .micro', f).textContent = $('.fhead .micro', f).textContent.replace(/^Cycle \d+ · /, '');
    const notes = $$('.ex > p.note', f);
    notes[0].remove();
    notes[2].textContent = 'Last time: 25 lb × 9 and 8';
    $('.tg', f).textContent = 'Target: 25 lb, more reps than last time.';
    $('[data-a="trUse"]', f).remove();
    $('.warmhead', f).remove();
    $$('.sethead', f)[1].remove();
    // One set has fields and the lime button, as on Train's card. The others are a line each.
    const head = $('.sethead', f), rows = $$('.set', f), tick = () => $('.tick', rows[2]).outerHTML;
    head.firstElementChild.remove(); head.lastElementChild.remove();
    head.insertAdjacentHTML('beforebegin', '<p class="nowname"><b>Warm-up 1, now</b></p>');
    $('.micro', rows[0]).remove(); $('.wtick', rows[0]).remove(); $('.wl', rows[0])?.remove();
    rows[0].insertAdjacentHTML('afterend', '<button class="btn pri full nowgo">Done</button>');
    const line = (row, name, w, r) => { row.classList.add('ln'); row.innerHTML = `<span class="lb">${name}</span><span class="amt"><b>${w}</b> lb × <b>${r}</b> reps</span>${tick()}`; };
    const plan = [['Warm-up 2', 15, 3], ['Set 1', 25, 9], ['Set 2', 25, 8], ['Set 3', 25, '7-11']];
    rows.slice(1).map((row, i) => [row, ...plan[i]]).forEach(a => line(...a));
    $('.fnav .pri', f).classList.remove('pri');
    css(`.focus .sethead,.focus .set:not(.ln){grid-template-columns:1fr 1fr}.focus .nowname{margin:14px 0 2px}.focus .nowgo{margin:12px 0 14px}
      .focus .set.ln{display:flex;align-items:center;gap:12px;border-top:var(--dash)}.focus .ln .lb{flex:1;font-weight:700}.focus .ln .amt b{font-family:var(--display);font-size:20px}`);
    $('.resttime', f).remove(); $('.btns', f).remove(); $('.fnotes', f).remove();
    const dots = '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
    $('.exhead', f).insertAdjacentHTML('beforeend', `<button class="btn round" aria-label="More for Wobble press">${dots}</button>`);
    css('.focus .exhead{display:flex;justify-content:space-between;align-items:center}');
  }

  // Dark, for a picture only: the iPhone app is light only today. Colours from docs/widgets.md and docs/watch-look.md.
  function dark() {
    css(`:root{--page:#14102B;--card:#221A47;--muted:#C3BCE0;--violet-tint:#4B4180;--locked:#1B1638;--graph-dot:#2B2547}
      body,#app,nav,.card,.row,.mc,h1,h2,.nm,.val,.fig,input,.trset,.amt,.micro,.note,.tg,.top p,.mu,.rinfo,#rest,.rtime,.seg button:not(.on),.k,.textbtn{color:#fff}
      small,.mu,.note,.micro,.top p,.u,.nm small{color:#C3BCE0 !important}
      .card,.mc,nav,#rest,input,.btn:not(.pri):not(.fab):not(.on),.seg{border-color:#6A5FB0 !important;box-shadow:none !important}
      .btn:not(.pri):not(.fab):not(.on):not(:disabled){background:#221A47;color:#fff}
      .chip:not(.lime):not(.sun):not(.coral){background:#14102B;color:#fff;border-color:#6A5FB0}
      .row > svg,.mc > svg,.fold svg,.trrow svg{color:#fff;stroke:#fff}
      #hrows .chip:not(.lime):not(.sun):not(.coral) svg,.chip:not(.lime):not(.sun):not(.coral) svg{fill:#fff;stroke:#fff;color:#fff}
      nav button:not(.fab){color:#fff}nav .on .ni{background:#fff;color:#14102B}
      .seg button.on{background:#fff;color:#14102B}
      .trline.todo,.trline{border-color:#6A5FB0}`);
  }
  return { today, foods, train, rest, focus, dark, words };
})();
