// The proposed changes of docs/design/dec29-sleep-causes/README.md, made on the open page for its pictures. It is not
// app code: nothing here is loaded by the app. It uses the page's own helpers (rcard, movedRow, bicon, movedChip,
// foldRow), so a row here is drawn as the app would draw it. Made-up numbers only.
window.N = (() => {
  // the script is put in before the page has a head, so a style waits for it
  const css = text => { const add = () => { const s = document.createElement('style'); s.textContent = text; document.head.appendChild(s); }; if (document.head) add(); else addEventListener('DOMContentLoaded', add); };
  const cardOf = (start, root = '#app') => [...document.querySelectorAll(root + ' .bcard')].find(c => ((c.querySelector('.micro, summary') || {}).textContent || '').startsWith(start));
  const html = text => { const t = document.createElement('template'); t.innerHTML = text.trim(); return t.content.firstElementChild; };
  const points = n => `<span class="val"><b>${n}</b> <span class="u">${n === 1 ? 'point' : 'points'}</span></span>`;
  const words = el => (el.innerText.match(/[A-Za-z0-9][^\s]*/g) || []).length;
  // a heart with a slow line: the heart that took long to settle. A glass: drinks. Drawn as the app's own icons are
  const ICON = {
    heart: '<path d="M16 26C9 21 5.500 17 5.500 12.500 5.500 9 8 7 10.800 7c2 0 3.900 1 5.200 3 1.300-2 3.200-3 5.200-3C24 7 26.500 9 26.500 12.500 26.500 17 23 21 16 26z" style="fill:var(--pink)" class="k"/><path d="M9 15.500h3.500l2-3.500 2.500 6 1.500-2.500H23" fill="none" class="k"/>',
    glass: '<path d="M9 6h14l-1.500 9a5.500 5.500 0 0 1-11 0z" style="fill:var(--white)" class="k"/><path d="M10.300 12h11.400l-.500 3a5.300 5.300 0 0 1-10.400 0z" style="fill:var(--sun)" class="k"/><path d="M16 20.500V26M11.500 26h9" fill="none" class="k"/>',
    note: '<rect x="7" y="5" width="18" height="22" rx="3" style="fill:var(--white)" class="k"/><path d="M11.500 11.500h9M11.500 16h9M11.500 20.500h5" fill="none" class="k"/>',
  };
  const icon = (k, bg = 'pinkt') => ICON[k] ? `<span class="bi ${bg}" aria-hidden="true"><svg viewBox="0 0 32 32">${ICON[k]}</svg></span>` : bicon(k, bg);

  // under 360 wide a chip goes under its row's name at every text size: today that happens only with larger text
  css('@media (max-width:359px){.mrow:has(>.chip){flex-wrap:wrap}.mrow:has(>.chip)>.nm{flex:1 1 9em}}');
  css(`.also{margin-top:4px;padding-top:12px;border-top:2px solid var(--violet-tint)}
    .also+.mrow{border-top:0;padding-top:6px}
    .mrow .val{flex:none;text-align:right;line-height:1.1}.mrow .val b{display:block;font-family:var(--display);font-size:var(--f-title)}
    .mnote h2{margin-bottom:2px}.nhead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.mnote .skip{flex:none;min-height:var(--tap);padding:0 16px;border:var(--line);border-radius:var(--r-pill);background:var(--card);font-weight:700;font-size:var(--f-text)}.mnote .q{padding:12px 0 0}.mnote .q>b{display:block;line-height:1.3}
    .mnote .seg{margin-top:8px}.mnote .ends{display:flex;justify-content:space-between;gap:8px;margin-top:4px;color:var(--muted)}
    .mnote .q.two{display:flex;align-items:center;justify-content:space-between;gap:12px}
    .mnote .q.two .seg{flex:none;width:156px;margin-top:0}
    .grown .mnote .q.two,.narrow .mnote .q.two{display:block}.grown .mnote .q.two .seg,.narrow .mnote .q.two .seg{width:auto;margin-top:8px}
    .mnote .btn.full{margin-top:16px}
    .mnote .five{display:block;padding:0;border:0;background:none;border-radius:0}
    .mnote .five button{display:flex;align-items:center;gap:12px;width:100%;min-height:48px;margin-top:8px;padding:0 14px;border:var(--line);border-radius:var(--r-field);background:var(--card);text-align:left;font-weight:400}
    .mnote .five button b{font-family:var(--display);font-size:var(--f-title);min-width:16px}
    .mnote .five button.on{background:var(--ink);color:var(--white)}
    .said{margin:8px 0 0;line-height:1.4}`);

  // ---------- 1. What cost you most ----------
  // c: {score, title, line, rows: [{icon, bg, name, detail, points}], also: [{icon, bg, name, detail}]}
  const costRows = c => c.rows.map(r => movedRow(icon(r.icon, r.bg), r.name, r.detail, points(r.points))).join('');
  const alsoRows = c => !(c.also || []).length ? '' : `<div class="micro also">Also ${c.past ? 'that' : 'last'} night, not in the score</div>` + c.also.map(r => movedRow(icon(r.icon, r.bg), r.name, r.detail, '')).join('');
  // A: the card takes the place of "What made 45". The parts that add up go into a row that opens
  function costA(c, open) {
    const old = cardOf('What made');
    if (!old) return;
    const parts = [...old.querySelectorAll('.spart')].map(p => p.outerHTML).join('');
    old.replaceWith(html(rcard('What cost you most', c.title, (c.line ? `<p class="rline">${c.line}</p>` : '') + costRows(c) + alsoRows(c))),
      html(`<details class="card bcard openrow"${open ? ' open' : ''}><summary>How ${c.score} adds up${CHEV}</summary>${parts}</details>`));
    tidy();
  }
  // B: today's card stays, open, with its three parts. Only its title changes, and the line beside the score is added
  function costB(c) {
    const old = cardOf('What made');
    if (!old || old.dataset.b) return;
    old.dataset.b = 1;
    old.querySelector('h2').textContent = c.titleB;
    old.insertAdjacentHTML('beforeend', alsoRows(c));
    tidy();
  }
  // "What moved it" on Sleep no longer repeats the bedtime: the card above says it
  function tidy() {
    const moved = cardOf('What moved it');
    if (moved && /bedtime cost you points/.test(moved.textContent)) moved.remove();
  }
  // parts of the screen alone, at the width they have on it, for a picture of one card
  function alone(...parts) {
    if (document.querySelector('#only')) return;
    const box = html('<div id="only" style="margin:0 -8px;padding:8px 8px 4px"></div>');
    box.append(...parts.filter(Boolean));
    document.querySelector('#app').replaceChildren(box);
    document.querySelector('nav').style.display = 'none';
  }
  function costOnly(c, open) {
    costA(c, open);
    const card = cardOf('What cost you most');
    if (card) alone(card, open && card.nextElementSibling);
  }

  // ---------- 2. the bedtime row in "What moved it" ----------
  // m: {title, note, rows: [{icon, bg, name, detail, tone, chip, up}]}
  function moved(m) {
    const card = cardOf('What moved it');
    if (!card) return;
    card.replaceWith(html(rcard('What moved it', m.title, m.rows.map(r => movedRow(icon(r.icon, r.bg), r.name, r.detail, movedChip(r.tone, r.chip, r.up))).join('') + rnote(m.note))));
  }
  function movedOnly(m) {
    if (m) moved(m);
    alone(cardOf('What moved it'));
  }

  // ---------- 3. the morning note ----------
  const seg = (list, on) => `<div class="seg" role="group">${list.map(x => `<button${x === on ? ' class="on" aria-pressed="true"' : ''}>${x}</button>`).join('')}</div>`;
  const yesNo = v => seg(['Yes', 'No'], v === true ? 'Yes' : v === false ? 'No' : null);
  const RESTED = ['Worn out', 'Tired', 'All right', 'Rested', 'Fully rested'];
  // a: {rested, drinks, ill}, each left out when not answered. version A: five numbers in a row. B: five rows with words
  function questions(a, version) {
    const five = version === 'B'
      ? `<div class="seg five" role="group">${RESTED.map((w, i) => `<button${a.rested === i + 1 ? ' class="on" aria-pressed="true"' : ''}><b>${i + 1}</b>${w}</button>`).join('')}</div>`
      : seg([1, 2, 3, 4, 5], a.rested) + `<div class="ends"><span>1 worn out</span><span>5 fully rested</span></div>`;
    return `<div class="q"><b>How rested do you feel?</b>${five}</div>
      <div class="q two"><b>Drinks last night?</b>${yesNo(a.drinks)}</div>
      <div class="q two"><b>Ill today?</b>${yesNo(a.ill)}</div>`;
  }
  // While the note is open, Today holds back what the night gave: the three scores, "Health today" and "This week"
  function hold() {
    const start = [...document.querySelectorAll('#app *')].find(el => /^Health today/.test(el.textContent) && !/^Health today/.test((el.firstElementChild || {}).textContent || ''));
    let el = start;
    while (el && el.parentElement.id !== 'app' && !el.previousElementSibling) el = el.parentElement; // the whole section, not its title alone
    for (; el; el = el.nextElementSibling) el.style.display = 'none';
  }
  // A: a card on Today where the three scores would be
  function noteA(a = {}) {
    const cell = document.querySelector('#app .cell');
    if (!cell) return;
    document.documentElement.classList.toggle('narrow', innerWidth < 360);
    hold();
    // Skip is at the top, so it is on the first screen of every phone at every text size
    cell.replaceWith(html(`<div class="card bcard mnote"><div class="nhead"><div><div class="micro">Before your scores</div><h2>How did you wake up?</h2></div><button class="btn skip">Skip</button></div>
      ${questions(a, 'A')}<button class="btn pri full">Show my scores</button></div>`));
  }
  // B: a sheet over Today. Its close button skips
  function noteB(a = {}) {
    document.documentElement.classList.toggle('narrow', innerWidth < 360);
    const cell = document.querySelector('#app .cell');
    if (cell) { hold(); cell.replaceWith(html(rcard('Before your scores', 'Your scores show after your note.'))); }
    sheet('How did you wake up?', `<div class="mnote">${questions(a, 'B')}<button class="btn pri full">Show my scores</button></div>`, 'Before your scores', true);
  }
  // later that day, on the Sleep page: what was answered and a way to change it
  const say = a => [a.rested ? `Rested ${a.rested} of 5.` : '', a.drinks == null ? '' : a.drinks ? 'Drinks last night.' : 'No drinks last night.', a.ill == null ? '' : a.ill ? 'Ill.' : 'Not ill.'].filter(Boolean).join(' ');
  function noteRow(a, past) {
    const how = cardOf('How Sleep is worked out');
    if (!how || cardOf('Your morning note')) return;
    const none = !say(a);
    const title = none ? (past ? 'No note that morning.' : 'No note this morning.') : say(a);
    const missing = !none && !past && [a.rested == null && 'how rested', a.drinks == null && 'drinks', a.ill == null && 'ill'].filter(Boolean);
    const line = missing && missing.length ? `<p class="rline">Not answered: ${missing.join(', ')}.</p>` : '';
    how.before(html(rcard('Your morning note', title, line + (past ? '' : pageRow(none ? 'Add it' : 'Change it', '')))));
  }
  function noteSheet(a) {
    sheet('Your morning note', `<div class="mnote">${questions(a, 'A')}<button class="btn pri full">Save</button></div>`, 'Tue, Jan 15', true);
  }

  // ---------- dark, which is not built: the app is Light only ----------
  function dark() {
    css(`:root{--page:#14102B;--card:#221A47;--muted:#C3BCE0;--violet-tint:#4B4180;--locked:#1B1638;--graph-dot:#2B2547}
      body,#app,nav,.card,.row,h1,h2,.nm,.val,input,.micro,.note,.top p,.mu,.seg button:not(.on),.k,.textbtn,#sheet,.rline,summary,.rsum,.spart,.sphead,.pagetop,.hread{color:#fff}
      small,.mu,.note,.micro,.top p,.u,.nm small,.spart p,.ends,.csub{color:#C3BCE0 !important}
      .card,nav,input,.btn:not(.pri):not(.fab):not(.on),.seg,#sheet,.pts,.five button{border-color:#6A5FB0 !important;box-shadow:none !important}
      .btn:not(.pri):not(.fab):not(.on):not(:disabled){background:#221A47;color:#fff}
      .pts{background:#14102B}.pts i{border-color:#6A5FB0}
      .chip:not(.lime):not(.sun):not(.coral){background:#14102B;color:#fff;border-color:#6A5FB0}
      .chip:not(.lime):not(.sun):not(.coral) svg{fill:#fff;stroke:#fff;color:#fff}
      .row>svg,.fold svg,summary svg,.pagetop svg{color:#fff;stroke:#fff}
      nav button:not(.fab){color:#fff}nav .on .ni{background:#fff;color:#14102B}
      .seg button.on,.five button.on{background:#fff !important;color:#14102B !important}
      .five button{background:#221A47;color:#fff}
      .bi{box-shadow:none}.bi .k{stroke:#14102B}
      #scrim{background:#000}
      .bi{--violet-tint:#E4DAFF;--card:#fff}
      .rchart text.b,.rchart text.v,.rchart text{fill:#fff}.rchart text.o{stroke:#221A47}
      .rchart .band,.legend i.band,.legend i.steady{background:#5A2F63;fill:#5A2F63}
      .rchart path:not(.band),.rchart line:not(.usual),.rchart polyline{stroke:#fff}.rchart .usual,.legend i.uline{stroke:#C3BCE0;background:#C3BCE0}
      .legend i{border-color:#fff}.legend svg,.rbar svg{fill:#fff;stroke:#fff}.rbar{border-color:#6A5FB0}
      .cell h2,.cell .csub,.cell .msg{color:#fff !important}`);
  }
  return { alone, costA, costB, costOnly, moved, movedOnly, noteA, noteB, noteRow, noteSheet, dark, words, cardOf };
})();
