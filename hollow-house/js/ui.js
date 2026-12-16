'use strict';
// ── Interface: everything here should feel like an object from the house ────────

const UI = (() => {
  const $ = (s, el = document) => el.querySelector(s);
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  let root, layer, stack = [], toastEl, hintEl, bannerEl, campEl, titleEl;
  const iconCache = {};
  function iconURL(id, scale = 4) {
    const k = id + '@' + scale; if (iconCache[k]) return iconCache[k];
    const [c, x] = makeCanvas(16, 16); drawIcon(x, id, 0, 0, 0.4);
    const [c2, x2] = makeCanvas(16 * scale, 16 * scale); x2.imageSmoothingEnabled = false; x2.drawImage(c, 0, 0, 16 * scale, 16 * scale);
    return (iconCache[k] = c2.toDataURL());
  }
  const img = (id, scale, cls = 'ico') => `<img class="${cls}" src="${iconURL(id, scale)}" alt="">`;

  function init() {
    root = $('#ui'); layer = $('#layer'); toastEl = $('#toast'); hintEl = $('#hint'); bannerEl = $('#banner');
  }
  function open() { return stack.length > 0; }
  function push(panel, opts = {}) {
    const wrap = h('div', 'modal' + (opts.cls ? ' ' + opts.cls : ''));
    wrap.appendChild(panel);
    if (!opts.noClose) wrap.addEventListener('pointerdown', e => { if (e.target === wrap) closeTop(); });
    layer.appendChild(wrap);
    stack.push({ wrap, onClose: opts.onClose });
    Audio.page();
    requestAnimationFrame(() => wrap.classList.add('in'));
    return wrap;
  }
  function closeTop() {
    const top = stack.pop(); if (!top) return;
    top.wrap.classList.remove('in'); setTimeout(() => top.wrap.remove(), 180);
    top.onClose && top.onClose();
  }
  function closeAll() { while (stack.length) closeTop(); }

  // ── small messages
  let toastT = null;
  function toast(text) {
    toastEl.textContent = text; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }
  let hintT = null;
  function hint(text) {
    hintEl.innerHTML = `<span>${text}</span>`; hintEl.classList.add('show');
    clearTimeout(hintT); hintT = setTimeout(() => hintEl.classList.remove('show'), 6500);
  }
  let banT = null;
  function banner(title, sub) {
    bannerEl.innerHTML = `<div class="b-title">${title}</div>${sub ? `<div class="b-sub">${sub}</div>` : ''}`;
    bannerEl.classList.remove('show'); void bannerEl.offsetWidth; bannerEl.classList.add('show');
    clearTimeout(banT); banT = setTimeout(() => bannerEl.classList.remove('show'), 3200);
  }

  // ── title
  function title() {
    // the front of the house (js/front.js) is the title screen: Elias by his fire, the red door, tap to begin
    G.mode = 'title'; Front.reset();
    if (titleEl) titleEl.remove();
    titleEl = h('div', 'title-screen front', `
      <div class="t-wrap">
        <div class="t-kicker">A survey of the Quill house at Hollow Rise</div>
        <h1>The Hollow House</h1>
        <div class="t-line"></div>
        <div class="t-tap">Tap anywhere to begin</div>
      </div>
      <button class="brass ghost small" id="t-menu">Menu</button>
      <button class="brass big" id="t-enter">Enter the House</button>`);
    root.appendChild(titleEl);
    let started = false;
    titleEl.onclick = (e) => {
      if (e.target.closest('button')) return;
      Audio.init();
      if (started) { Front.skip(); return; }
      started = true; titleEl.classList.add('started'); Audio.setAmbience(0.7);
      if (S.runs === 0 && !S.journal.pages.includes(0)) intro(); else Front.rise();
    };
    $('#t-enter', titleEl).onclick = () => { Audio.init(); prepare(true); };
    $('#t-menu', titleEl).onclick = () => { Audio.init(); frontMenu(); };
  }
  function frontReady() { if (titleEl) titleEl.classList.add('ready'); }
  function frontBusy() { if (titleEl) titleEl.classList.remove('ready'); }
  function frontMenu() {
    const p = h('div', 'panel wood narrow', `<h2>The Hollow House</h2>
      <div class="col"><button class="brass" id="fm-camp">Camp</button><button class="brass ghost" id="fm-trials">Boss Trials</button><button class="brass ghost" id="fm-sound">Sound: ${S.sound !== false ? 'On' : 'Off'}</button>${S.runs ? '<button class="brass ghost" id="fm-reset">Burn the Notes</button>' : ''}<button class="brass ghost" id="fm-close">Close</button></div>`);
    push(p);
    $('#fm-close', p).onclick = closeTop;
    $('#fm-camp', p).onclick = () => { closeAll(); hideTitle(); goCamp(); };
    $('#fm-trials', p).onclick = () => { closeAll(); openTrials('title'); };
    $('#fm-sound', p).onclick = (e) => { S.sound = S.sound === false; save(); Audio.setEnabled(S.sound); e.target.textContent = 'Sound: ' + (S.sound ? 'On' : 'Off'); };
    const rs = $('#fm-reset', p); if (rs) rs.onclick = () => confirm('Burn every note?', 'Your journal, map, camp and progress will be erased. The house will not remember you either.', 'Burn them', 'Keep them', () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} location.reload(); });
  }
  function intro() {
    const p = h('div', 'panel letter', `
      <div class="paper">
        <div class="hand">Amberline Chapter · Expedition Society</div>
        <h2>Orders</h2>
        <p>${LORE[0].b}</p>
        <p class="hand">Penwick: a house that cannot be mapped is simply a house that has not been mapped <em>yet</em>. Pack your compass. — E.P.</p>
        <button class="brass" id="i-go">Make camp at Hollow Rise</button>
      </div>`);
    if (!S.journal.pages.includes(0)) { S.journal.pages.push(0); save(); }
    push(p, { noClose: true });
    $('#i-go').onclick = () => { closeTop(); if (G.mode === 'title') Front.rise(); else goCamp(); };
  }

  // ── camp
  function camp() {
    if (campEl) campEl.remove();
    campEl = h('div', 'camp', `
      <div class="camp-top">
        <div class="plate funds">${img('astrolabe', 2)}<span>${S.funding}</span><small>Society funding</small></div>
        <div class="plate stats"><span>Expeditions ${S.runs}</span><span>Deepest room ${S.deepest}</span><span>Extractions ${S.extractions}</span></div>
        <button class="brass ghost small" id="c-trials">Boss Trials</button><button class="brass ghost small" id="c-menu">Title</button>
      </div>
      <div class="spots"></div>
      <div class="camp-bottom"><button class="brass big" id="c-go">Enter the House</button></div>`);
    root.appendChild(campEl);
    const spots = $('.spots', campEl);
    Camp.show(true);
    for (const [k, sp] of Object.entries(Camp.spots())) {
      const b = h('button', 'spot' + (k === 'descend' ? ' far' : ''), `<span>${sp.label}</span>`);
      b.dataset.k = k; b.onclick = () => openStation(k);
      spots.appendChild(b);
    }
    $('#c-go').onclick = () => prepare(true);
    $('#c-menu').onclick = () => { hideCamp(); title(); };
    $('#c-trials').onclick = () => openTrials('camp');
    placeSpots(); requestAnimationFrame(placeSpots); document.fonts && document.fonts.ready.then(placeSpots);
    if (!S.hints.camp) { S.hints.camp = 1; save(); setTimeout(() => hint('This is camp. Pack from the expedition chest, read your journal, study the map. Then enter the house.'), 700); }
    if (S.shards.length >= 3 && !S.truenorth) setTimeout(() => hint('All three needle shards are at camp. Open Storage to reassemble the compass.'), 1600);
  }
  function placeSpots() {
    if (!campEl) return;
    Camp.ensure();
    const all = Camp.spots();
    for (const b of campEl.querySelectorAll('.spot')) {
      const r = Camp.cssRect(all[b.dataset.k]);
      Object.assign(b.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      const sp = b.firstChild; sp.style.marginLeft = '0px';
      const lr = sp.getBoundingClientRect();
      const shift = lr.right > innerWidth - 8 ? innerWidth - 8 - lr.right : lr.left < 8 ? 8 - lr.left : 0;
      sp.style.marginLeft = shift + 'px';
    }
  }
  window.addEventListener('resize', () => setTimeout(placeSpots, 50));
  function hideCamp() { Camp.show(false); if (campEl) { campEl.remove(); campEl = null; } }
  function canvasClick(x, y) {
    if (G.mode !== 'camp' || open()) return;

  }
  function refreshCamp() { if (campEl) { const fu = $('.funds span', campEl); fu.textContent = S.funding; } }
  function openStation(k) {
    Audio.ui();
    if (k === 'journal') journal();
    else if (k === 'map') journal('map');
    else if (k === 'storage') storage();
    else if (k === 'supply') supplies();
    else if (k === 'prepare') prepare(false);
    else if (k === 'descend') prepare(true);
  }

  function prepare(andGo) {
    const p = h('div', 'panel wood', `
      <h2>The Expedition Chest</h2>
      <div class="sub">Oilskin, lamp smoke and old rope. Choose what to carry; everything else stays locked here.</div>
      <div class="cols">
        <div><h3>Weapon</h3><div class="picks" id="pw"></div></div>
        <div><h3>Relic</h3><div class="picks" id="pr"></div></div>
      </div>
      <div class="supplies">
        <span>${img('torch', 2)} ${60 + 8 * (S.upgrades.crates || 0)} torches</span>
        <span>${img('stone', 2)} ${10 + 6 * (S.upgrades.pouch || 0)} flint</span>
        <span>${img('heart', 2)} ${3 + (S.upgrades.surgeon || 0)} hearts</span>
        ${S.upgrades.oilworks ? `<span>${img('oil', 2)} ${S.upgrades.oilworks} oil</span>` : ''}
        ${S.upgrades.apothecary ? `<span>${img('camphor', 2)} 1 camphor</span>` : ''}
        ${S.truenorth ? `<span>${img('compass', 2)} True North</span>` : ''}
      </div>
      <div class="row end"><button class="brass ghost" id="p-inv">Inventory</button><span class="sp"></span><button class="brass ghost" id="p-close">Close</button><button class="brass big" id="p-go">Enter the House</button></div>`);
    push(p);
    $('#p-inv', p).onclick = () => storage();
    const pw = $('#pw', p), pr = $('#pr', p);
    for (const w of ['knife', 'sabre', 'poker']) {
      const have = S.weapons.includes(w);
      const b = h('button', 'pick' + (S.equip.weapon === w ? ' on' : '') + (have ? '' : ' locked'), `${img(ITEMS['w_' + w].icon, 3)}<span>${have ? WEAPONS[w].name : 'Not yet found'}</span>`);
      b.onclick = () => { if (!have) return; S.equip.weapon = w; save(); pw.querySelectorAll('.pick').forEach(x => x.classList.remove('on')); b.classList.add('on'); Audio.ui(); };
      b.oncontextmenu = (e) => { e.preventDefault(); if (have) inspect('w_' + w); };
      pw.appendChild(b);
    }
    const none = h('button', 'pick' + (!S.equip.relic ? ' on' : ''), `<div class="nothing">—</div><span>No relic</span>`);
    none.onclick = () => { S.equip.relic = null; save(); pr.querySelectorAll('.pick').forEach(x => x.classList.remove('on')); none.classList.add('on'); };
    pr.appendChild(none);
    for (const r of ['wickguard', 'monocle', 'ember']) {
      const have = S.relics.includes(r);
      const b = h('button', 'pick' + (S.equip.relic === r ? ' on' : '') + (have ? '' : ' locked'), `${img(ITEMS[r].icon, 3)}<span>${have ? ITEMS[r].name : 'Unknown relic'}</span>`);
      b.onclick = () => { if (!have) return; S.equip.relic = r; save(); pr.querySelectorAll('.pick').forEach(x => x.classList.remove('on')); b.classList.add('on'); Audio.ui(); };
      pr.appendChild(b);
    }
    const info = h('div', 'pick-info');
    p.insertBefore(info, $('.supplies', p));
    const showInfo = () => {
      const w = WEAPONS[S.equip.weapon], r = S.equip.relic ? ITEMS[S.equip.relic] : null;
      info.innerHTML = `<b>${w.name}</b> — ${w.prop}${r ? `<br><b>${r.name}</b> — ${r.prop}` : ''}`;
    };
    showInfo(); p.addEventListener('click', showInfo);
    $('#p-close', p).onclick = closeTop;
    $('#p-go', p).onclick = () => { closeAll(); beginExpedition(); };
  }

  function storage() {
    const p = h('div', 'panel wood', `<h2>Storage</h2><div class="sub">Trunks of everything brought back alive. Curios go to the Society, which pays in funding.</div><div class="grid" id="sg"></div><div id="forge"></div><div class="row end"><button class="brass ghost" id="s-close">Close</button></div>`);
    push(p);
    const g = $('#sg', p);
    const ids = [...S.weapons.map(w => 'w_' + w), ...S.relics, ...S.shards, ...(S.truenorth ? ['truenorth'] : [])];
    if (!ids.length) g.innerHTML = '<div class="empty">Empty, for now. Bring things home in the Bell-Cage.</div>';
    for (const id of ids) { const b = h('button', 'slot', img(ITEMS[id].icon, 3)); b.title = ITEMS[id].name; b.onclick = () => inspect(id); g.appendChild(b); }
    const fg = $('#forge', p);
    if (S.shards.length >= 3 && !S.truenorth) {
      fg.innerHTML = `<div class="forge">${img('shard', 3)}${img('shard', 3)}${img('shard', 3)}<span>→</span>${img('compass', 3)}<button class="brass" id="f-go">Reassemble the compass</button></div>`;
      $('#f-go', p).onclick = () => { S.truenorth = true; save(); Audio.discover(); closeTop(); inspect('truenorth', 'The needle settles. It does not point north.'); };
    } else if (!S.truenorth) fg.innerHTML = `<div class="sub">Needle shards: ${S.shards.length} of 3</div>`;
    $('#s-close', p).onclick = closeTop;
  }

  function supplies() {
    const p = h('div', 'panel wood', `<h2>Society Supplies</h2><div class="sub">Funding: <b id="fund">${S.funding}</b>. The Society pays for what you bring home.</div><div class="ups" id="ul"></div><div class="row end"><button class="brass ghost" id="u-close">Close</button></div>`);
    push(p);
    const draw = () => {
      const ul = $('#ul', p); ul.innerHTML = '';
      for (const u of UPGRADES) {
        const lv = S.upgrades[u.id] || 0, max = lv >= u.max, cost = max ? 0 : u.cost[lv];
        const row = h('div', 'up', `<div><b>${u.name}</b> <span class="pips">${'●'.repeat(lv)}${'○'.repeat(u.max - lv)}</span><div class="desc">${u.desc}</div></div>`);
        const b = h('button', 'brass small', max ? 'Complete' : `${cost}`);
        b.disabled = max || S.funding < cost;
        b.onclick = () => { if (S.funding < cost) return; S.funding -= cost; S.upgrades[u.id] = lv + 1; save(); Audio.pickup(); $('#fund', p).textContent = S.funding; refreshCamp(); draw(); };
        row.appendChild(b); ul.appendChild(row);
      }
    };
    draw();
    $('#u-close', p).onclick = closeTop;
  }

  // ── door choices: three illustrated artifacts
  function showChoices(choices, onPick, onCancel, head) {
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const p = h('div', 'choices' + (choices.every(c => c.type === 'vault') ? ' green' : choices.every(c => c.type === 'under') ? ' under' : ''), `<div class="ch-glow"></div><div class="ch-head">${head || 'Beyond this door…'}</div><div class="cards"></div><button class="brass ghost" id="ch-back">Step back</button>`);
    let picked = false, anim = 0;
    const wrap = push(p, { cls: 'dim', onClose: () => { clearInterval(anim); if (!picked) onCancel(); } });
    const cards = $('.cards', p), cvs = [], els = [];
    choices.forEach((c, i) => {
      const card = h('button', 'card k-' + c.type + (c.landmark ? ' lmk' : '') + (calm ? '' : ' deal'));
      const [cv, cx] = makeCanvas(96, 128); cv.className = 'card-art';
      drawCard(cx, c, 0); cvs.push([cx, c]);
      card.appendChild(cv);
      const danger = '<span class="dg">' + Array.from({ length: 5 }, (_, j) => `<i class="${j < c.danger ? 'on' : ''}"></i>`).join('') + '</span>';
      const [tag, finds] = cardBlurb(c);
      card.appendChild(h('div', 'card-text', `
        <div class="c-type">${ROOM_TYPES[c.type].label}</div>
        ${c.landmark ? `<div class="c-rare">✦ ${c.name} ✦</div>` : c.trial ? `<div class="c-rare">${c.name}</div>` : ''}
        ${tag ? `<div class="c-tag">${tag}</div>` : ''}
        <div class="c-meta"><span>Danger</span>${danger}</div>
        ${finds.length ? `<div class="c-finds"><span>Possible finds</span><div>${finds.map(id => img(id, 2, 'fi')).join('')}</div></div>` : ''}
        ${c.bell && c.omen && c.type !== 'boss' ? `<div class="c-omen">${img('compass', 1, 'mini')}A bell rings beyond</div>` : ''}`));
      card.onclick = () => {
        if (picked) return; picked = true; Audio.door();
        if (calm || !card.animate) { closeTop(); onPick(c); return; }
        els.forEach(o => { if (o !== card) o.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(24px) scale(.94)' }], { duration: 320, easing: 'ease-in', fill: 'forwards' }); });
        card.animate([{ transform: 'none' }, { transform: 'translateY(-6px) scale(1.06)', filter: 'brightness(1.35)' }, { transform: 'scale(1.1)', opacity: 0, filter: 'brightness(2.2)' }], { duration: 520, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'forwards' });
        p.querySelector('.ch-head').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
        setTimeout(() => { closeTop(); onPick(c); }, 480);
      };
      cards.appendChild(card); els.push(card);
    });
    // deal the cards out of the doorway: they rise from a point below centre, turn over and settle
    if (!calm && cards.animate) requestAnimationFrame(() => {
      const box = cards.getBoundingClientRect(), cxm = box.left + box.width / 2, cym = box.top + box.height * 0.65;
      els.forEach((card, i) => {
        const r = card.getBoundingClientRect(), dx = cxm - (r.left + r.width / 2), dy = cym - (r.top + r.height / 2);
        card.classList.remove('deal');
        card.animate([
          { transform: `translate(${dx}px, ${dy + 30}px) scale(.3) rotateY(100deg)`, opacity: 0, filter: 'brightness(2.4) saturate(.2)' },
          { offset: 0.45, opacity: 1 },
          { offset: 0.7, transform: `translate(${dx * 0.04}px, -10px) scale(1.03) rotateY(-6deg)`, filter: 'brightness(1.25) saturate(.9)' },
          { transform: 'none', opacity: 1, filter: 'none' }
        ], { duration: 900, delay: 160 + i * 170, easing: 'cubic-bezier(.22,.8,.26,1)', fill: 'backwards' });
        setTimeout(() => Audio.page && Audio.page(), 160 + i * 170);
      });
    });
    const t0 = performance.now();
    anim = setInterval(() => { const t = (performance.now() - t0) / 1000; for (const [cx, c] of cvs) drawCard(cx, c, t); }, 90);
    $('#ch-back', p).onclick = () => closeTop();
    if (head) return;
    if (!S.hints.choice) { S.hints.choice = 1; save(); hint('Each door can open onto three different rooms. A Resource room is safer, High Risk pays better, and a Puzzle rewards patience. Listen for the bell.'); }
    else if (!S.hints.under && choices.every(c => c.type === 'under')) { S.hints.under = 1; save(); hint('Below the house: one easy crawl, two hard ones. The ways on lead back up into the house.'); }
    else if (!S.hints.passage && choices.some(c => c.type === 'passage')) { S.hints.passage = 1; save(); hint('Sometimes a door opens only onto a passage: a hall, a nook, a turn. Quick and quiet, and usually empty. Usually.'); }
  }

  function confirm(title, body, yes, no, onYes) {
    const p = h('div', 'panel wood narrow', `<h2>${title}</h2><p>${body}</p><div class="row end"><button class="brass ghost" id="cf-no">${no}</button><button class="brass" id="cf-yes">${yes}</button></div>`);
    push(p);
    $('#cf-no', p).onclick = closeTop;
    $('#cf-yes', p).onclick = () => { closeTop(); onYes(); };
  }

  // ── satchel and inspection
  function satchel() {
    if (G.mode !== 'run') return;
    const run = G.run;
    const p = h('div', 'panel leather', `
      <h2>Satchel</h2>
      <div class="sub">Carried, not kept. Only the Bell-Cage makes it yours.</div>
      <div class="grid" id="bg"></div>
      <h3>Weapon</h3><div class="picks small" id="bw"></div>
      <div class="row"><button class="brass ghost" id="b-journal">Journal</button><button class="brass ghost" id="b-pause">Settings</button><span class="sp"></span><button class="brass" id="b-close">Back</button></div>`);
    push(p);
    const g = $('#bg', p);
    const stack = [['torch', run.torches], ['stone', run.stones], ['oil', run.oil], ['camphor', run.camphor]].filter(x => x[1] > 0).map(([id, q]) => ({ id, qty: q }));
    for (const it of [...stack, ...run.bag.filter(b => ITEMS[b.id].kind !== 'weapon')]) {
      const b = h('button', 'slot', `${img(ITEMS[it.id].icon, 3)}${it.qty > 1 ? `<b>${it.qty}</b>` : ''}`);
      b.onclick = () => inspect(it.id); g.appendChild(b);
    }
    for (const id of run.ex || []) { const b = h('button', 'slot ex', `${img(ITEMS[id].icon, 3)}`); b.onclick = () => inspect(id, 'Bought from the Pedlar. Yours until this expedition ends.'); g.appendChild(b); }
    if (run.relic) { const b = h('button', 'slot eq', `${img(ITEMS[run.relic].icon, 3)}<b>EQ</b>`); b.onclick = () => inspect(run.relic, 'Equipped.'); g.appendChild(b); }
    const bw = $('#bw', p);
    for (const w of run.weapons) {
      const b = h('button', 'pick' + (run.weapon === w ? ' on' : ''), `${img(ITEMS['w_' + w].icon, 2)}<span>${WEAPONS[w].name}</span>`);
      b.onclick = () => { run.weapon = w; bw.querySelectorAll('.pick').forEach(x => x.classList.remove('on')); b.classList.add('on'); Audio.ui(); };
      bw.appendChild(b);
    }
    $('#b-close', p).onclick = closeTop;
    $('#b-journal', p).onclick = () => journal();
    $('#b-pause', p).onclick = () => pause();
  }
  function inspect(id, note) {
    const it = ITEMS[id];
    const wpn = it.kind === 'weapon' ? WEAPONS[it.weapon] : null;
    const stats = wpn ? wpn.stats : it.stats;
    const desc = wpn ? wpn.desc : it.desc;
    const prop = wpn ? wpn.prop : it.prop;
    const kindName = { resource: 'Resource', ammo: 'Ammunition', consumable: 'Consumable', relic: 'Relic', curio: 'Curio', shard: 'Key fragment', exclusive: 'Merchant\'s ware', key: 'Key', weapon: 'Weapon', page: 'Document' }[it.kind];
    const p = h('div', 'panel inspect', `
      <div class="ins-art"><div class="ins-frame">${img(it.icon, 8, 'big')}</div></div>
      <div class="ins-body">
        <div class="ins-kind">${kindName}</div>
        <h2>${wpn ? wpn.name : it.name}</h2>
        <p>${desc}</p>
        ${stats ? `<table>${stats.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>` : ''}
        ${it.value ? `<div class="prop">Worth ${it.value} funding to the Society.</div>` : ''}
        ${prop ? `<div class="prop">${prop}</div>` : ''}
        ${it.lore && !it.value ? `<div class="lore">${it.lore}</div>` : ''}
        ${note ? `<div class="note">${note}</div>` : ''}
        <div class="row end">${(id === 'camphor' && G.mode === 'run' && G.run && G.run.camphor > 0) || (id === 'whistle' && G.mode === 'run' && hasEx('whistle')) ? '<button class="brass" id="ins-use">' + (id === 'whistle' ? 'Blow it' : 'Use') + '</button>' : ''}<button class="brass ghost" id="ins-close">Close</button></div>
      </div>`);
    push(p);
    $('#ins-close', p).onclick = closeTop;
    const u = $('#ins-use', p);
    if (u && id === 'whistle') u.onclick = () => {
      closeAll();
      if (!blowWhistle()) toast('Nothing answers here.'); else toast('No sound at all. Then, far above, a bell.');
    };
    else if (u) u.onclick = () => {
      const pl = G.player;
      if (pl.hp >= G.run.maxHp) { toast('You are not hurt.'); return; }
      G.run.camphor--; pl.hp = Math.min(G.run.maxHp, pl.hp + 1); G.run.hp = pl.hp; Audio.pickup(); closeAll(); toast('Camphor. Sharp, cold, steadying.');
    };
  }
  // ── the merchant's cart
  function merchant(m) {
    if (G.mode !== 'run') return;
    G.mode = 'trade';
    const greet = m.greeted ? 'Back again. Good. Nothing has got cheaper.' : 'Evening. Or morning. It is hard to tell in here. Have a look; everything is for sale, and nothing is cheap.';
    m.greeted = true;
    const p = h('div', 'panel wood merchant', `<h2>The Pedlar</h2><div class="sub hand">"${greet}"</div><div class="wares"></div><div class="purse"></div><div class="row end"><button class="brass ghost" id="mc-close">Leave the cart</button></div>`);
    push(p, { onClose: () => { if (G.mode === 'trade') G.mode = 'run'; } });
    const wares = $('.wares', p), purse = $('.purse', p);
    const chip = (k, v) => k === 'torches' ? `<span class="cost">${img('torch', 1, 'mini')}${v} torches</span>` : k === 'keys' ? `<span class="cost">${img('key', 1, 'mini')}${v} key${v > 1 ? 's' : ''}</span>`
      : k === 'oil' ? `<span class="cost">${img('oil', 1, 'mini')}${v} lamp oil</span>` : `<span class="cost">${img('locket', 1, 'mini')}curios worth ${v}</span>`;
    const draw = () => {
      wares.innerHTML = '';
      for (const w of m.wares) {
        const it = ITEMS[w.id], ok = !w.sold && canAfford(w.price);
        const row = h('div', 'ware' + (w.sold ? ' sold' : ''), `<button class="w-ico">${img(it.icon, 3)}</button><div class="w-body"><div class="w-name">${it.name}</div><div class="w-prop">${it.prop}</div><div class="w-price">${Object.entries(w.price).map(([k, v]) => chip(k, v)).join('')}</div></div>`);
        const b = h('button', 'brass' + (ok ? '' : ' ghost'), w.sold ? 'Sold' : 'Trade');
        b.disabled = w.sold || !ok;
        b.onclick = () => { if (buyWare(m, w)) { toast(w.id === 'whistle' ? '"Blow it when you want to go home. Once."' : '"A pleasure. Mostly mine."'); draw(); } };
        $('.w-ico', row).onclick = () => inspect(w.id);
        row.appendChild(b); wares.appendChild(row);
      }
      const curios = G.run.bag.filter(b => ITEMS[b.id].kind === 'curio'), worth = curios.reduce((a, b) => a + ITEMS[b.id].value * b.qty, 0);
      purse.innerHTML = `You carry ${img('torch', 1, 'mini')}${G.run.torches} · ${img('key', 1, 'mini')}${G.run.keys || 0} · ${img('oil', 1, 'mini')}${G.run.oil} · ${img('locket', 1, 'mini')}curios worth ${worth}. <i>He gives no change.</i>`;
    };
    draw();
    $('#mc-close', p).onclick = closeTop;
  }
  function page(i) {
    const L = LORE[i];
    const p = h('div', 'panel letter', `<div class="paper"><div class="hand">Torn page</div><h2>${L.t}</h2><p class="hand big">${L.b}</p><div class="row end"><button class="brass" id="pg-close">Keep it</button></div></div>`);
    push(p);
    $('#pg-close', p).onclick = closeTop;
  }
  // ── puzzle rooms: notes and the mechanism's screen
  const symCache = {};
  const sym = (s, cls = 'sym') => {
    if (!symCache[s]) { const [c, x] = makeCanvas(11, 11); drawGlyph(x, s, 1, 1, '#2a1a10', '#8a2a1a'); symCache[s] = c.toDataURL(); }
    return `<img class="${cls}" src="${symCache[s]}" alt="${s}">`;
  };
  // a note's lines; a run of "{sign} is N" lines (the cipher key) is laid out as a compact table
  const noteHTML = (n) => {
    let out = `<div class="nt-title">${n.title}</div>`, pairs = [];
    const flush = () => { if (pairs.length) out += `<div class="pairs">${pairs.join('')}</div>`; pairs = []; };
    for (const l of n.lines) {
      const m = l.match(/^\{sym:(\w+)\} is (\d)$/);
      if (m) { pairs.push(`<span>${sym(m[1])}<b>${m[2]}</b></span>`); continue; }
      flush(); out += `<p>${l.replace(/\{sym:(\w+)\}/g, (_, k) => sym(k))}</p>`;
    }
    flush(); return out;
  };
  function note(pz, i) {
    const p = h('div', 'panel letter note', `<div class="paper"><div class="hand">A note · ${pz.notes.filter(n => n.found).length} of ${pz.notes.length} found in this room</div><div class="nt hand big">${noteHTML(pz.notes[i])}</div><div class="row end"><button class="brass" id="nt-close">Keep it</button></div></div>`);
    push(p);
    $('#nt-close', p).onclick = closeTop;
  }
  // a plate with one sign on it, as it appears on the mechanism
  const plateCache = {};
  const plate = (s) => plateCache[s] || (plateCache[s] = (() => { const [c, x] = makeCanvas(13, 13); rect(x, 0, 0, 13, 13, '#6e5222'); rect(x, 1, 1, 11, 11, '#d8b25a'); rect(x, 1, 1, 11, 1, '#f3dc8e'); rect(x, 1, 11, 11, 1, '#b08a3e'); drawGlyph(x, s, 2, 2, '#3a2410', '#7a2a1a'); return c.toDataURL(); })());
  function puzzle(pz) {
    if (G.mode !== 'run' || pz.solved) return;
    G.mode = 'puzzle';
    const rule = PUZZLE_RULES[pz.kind], found = pz.notes.filter(n => n.found);
    const p = h('div', 'panel wood puzzlep', `<h2>${rule.mech}</h2>
      <div class="pz-body"><div class="pz-mech"></div>
        <div class="pz-notes"><h3>Your notes · ${found.length} of ${pz.notes.length}</h3>${found.length ? found.map(n => `<div class="pz-note hand">${noteHTML(n)}</div>`).join('') : ''}
          ${found.length < pz.notes.length ? `<div class="pz-missing">${found.length ? 'Another note is somewhere in this room.' : 'You have found no notes here yet.'} Look on the furniture, and light the dark corners.</div>` : ''}
          ${S.journal.clues[pz.kind] ? `<div class="pz-journal"><b>From your journal:</b> ${rule.clue}</div>` : ''}</div></div>
      <div class="pz-msg"></div>
      <div class="row end"><button class="brass ghost" id="pz-close">Step away</button><button class="brass" id="pz-try"></button></div>`);
    push(p, { onClose: () => { if (G.mode === 'puzzle') G.mode = 'run'; } });
    const mech = $('.pz-mech', p), msg = $('.pz-msg', p), tryB = $('#pz-try', p);
    const say = (t, cls = '') => { msg.className = 'pz-msg ' + cls; msg.textContent = t; if (cls === 'bad' && p.animate) p.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 260 }); };
    const submit = (ans) => {
      const r = tryPuzzle(ans);
      if (r === true) { closeTop(); return true; }
      say(r === 'released' ? 'The mechanism shudders. Something unfolds out of it, and it is not pleased.' : pz.wrong === 2 ? 'Wrong again. Something inside it stirs. It will not take much more.' : 'Wrong. The mechanism clacks back to where it started.', 'bad');
      if (r === 'released') setTimeout(() => { if (G.mode === 'puzzle') closeTop(); }, 900);
      return false;
    };
    if (pz.kind === 'cipher') {
      mech.innerHTML = `<div class="cipher">${pz.signs.map((s, i) => `<div class="dial"><img class="pzsign" src="${plate(s)}" alt=""><button class="arr" data-i="${i}" data-d="1">▲</button><div class="digit">${pz.dials[i]}</div><button class="arr" data-i="${i}" data-d="-1">▼</button></div>`).join('')}</div>`;
      mech.querySelectorAll('.arr').forEach(b => b.onclick = () => { const i = +b.dataset.i; pz.dials[i] = (pz.dials[i] + +b.dataset.d + 10) % 10; mech.querySelectorAll('.digit')[i].textContent = pz.dials[i]; Audio.ui(); });
      tryB.textContent = 'Try the lid';
      tryB.onclick = () => submit(pz.dials.slice());
    } else if (pz.kind === 'board') {
      mech.innerHTML = `<div class="board">${pz.board.map(s => `<button class="tile" data-s="${s}"><img src="${plate(s)}" alt=""></button>`).join('')}</div><div class="slots"></div>`;
      const slots = $('.slots', mech);
      const draw = () => { slots.innerHTML = [0, 1, 2, 3].map(i => `<span class="pzslot">${pz.pressed[i] ? `<img src="${plate(pz.pressed[i])}" alt="">` : ''}</span>`).join(''); };
      draw();
      mech.querySelectorAll('.tile').forEach(b => b.onclick = () => {
        if (pz.pressed.length >= 4) return;
        pz.pressed.push(b.dataset.s); Audio.ui(); draw();
        if (pz.pressed.length === 4) { const ans = pz.pressed.slice(); setTimeout(() => { if (!submit(ans)) { pz.pressed = []; draw(); } }, 350); }
      });
      tryB.textContent = 'Start again';
      tryB.onclick = () => { pz.pressed = []; draw(); say(''); };
    } else {
      const [cv, cx] = makeCanvas(64, 64); cv.className = 'clockface';
      const drawClock = () => {
        cx.clearRect(0, 0, 64, 64);
        ellipse(cx, 32, 32, 31, 31, '#6e5222'); ellipse(cx, 32, 32, 29, 29, '#b08a3e'); ellipse(cx, 32, 32, 27, 27, '#efe6cf'); ellipse(cx, 32, 32, 25, 25, '#e8dcbc');
        for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; const r0 = i % 5 ? 23 : 20; for (let k = r0; k <= 24; k++) px(cx, 32 + Math.cos(a) * k, 32 + Math.sin(a) * k, i % 5 ? '#8a7a5a' : '#2a1a10'); }
        const hand = (a, len, w, c) => { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); cx.moveTo(32, 32); cx.lineTo(32 + Math.cos(a) * len, 32 + Math.sin(a) * len); cx.stroke(); };
        const [hh, mm] = pz.hands;
        hand(((hh % 12) + mm / 60) / 12 * TAU - Math.PI / 2, 13, 2.5, '#1a1008'); hand(mm / 60 * TAU - Math.PI / 2, 20, 1.5, '#2a1a10');
        ellipse(cx, 32, 32, 2, 2, '#b08a3e');
      };
      mech.innerHTML = `<div class="clockwrap"></div><div class="clockctl"><span>Hour</span><button class="arr" data-k="h" data-d="-1">◀</button><button class="arr" data-k="h" data-d="1">▶</button><span>Minutes</span><button class="arr" data-k="m" data-d="-5">◀</button><button class="arr" data-k="m" data-d="5">▶</button><b class="readout"></b></div>`;
      $('.clockwrap', mech).appendChild(cv);
      const rd = $('.readout', mech);
      const upd = () => { drawClock(); rd.textContent = `${pz.hands[0]}:${String(pz.hands[1]).padStart(2, '0')}`; };
      upd();
      mech.querySelectorAll('.arr').forEach(b => b.onclick = () => {
        const d = +b.dataset.d;
        if (b.dataset.k === 'h') pz.hands[0] = ((pz.hands[0] - 1 + d + 12) % 12) + 1;
        else { let t = pz.hands[0] % 12 * 60 + pz.hands[1] + d; t = (t + 720) % 720; pz.hands = [Math.floor(t / 60) || 12, t % 60]; }
        Audio.ui(); upd();
      });
      tryB.textContent = 'Set the hands';
      tryB.onclick = () => submit(pz.hands.slice());
    }
    if (pz.wrong) say(pz.wrong >= 3 ? 'It has been angered once already. It will only reset now.' : 'It has been tried and failed ' + (pz.wrong === 1 ? 'once.' : 'twice.'), 'bad');
    $('#pz-close', p).onclick = closeTop;
  }

  function journal(tab = 'notes') {
    const p = h('div', 'panel journal', `
      <div class="tabs"><button data-t="notes">Notes</button><button data-t="beasts">Bestiary</button><button data-t="clues">Observations</button><button data-t="map">Map</button><span class="sp"></span><button class="x" id="j-close">✕</button></div>
      <div class="pages"><div class="page left"></div><div class="page right"></div></div>`);
    push(p);
    $('#j-close', p).onclick = closeTop;
    const L = $('.left', p), R = $('.right', p);
    const show = (t) => {
      Audio.page();
      p.querySelectorAll('.tabs button[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t));
      L.innerHTML = ''; R.innerHTML = ''; p.classList.toggle('mapmode', t === 'map');
      if (t === 'notes') {
        L.innerHTML = `<h3>Expedition Notes</h3><p class="hand">Expeditions: ${S.runs}. Returned alive: ${S.extractions}. Lost in the house: ${S.deaths}. Deepest room reached: ${S.deepest}.</p>` +
          `<p class="hand">${S.vaneDown ? 'I found Vane. I found the master map. I have decided not to finish it.' : S.truenorth ? 'The compass is whole. It points to a room I have not seen.' : S.bossDown ? 'The gallery\'s keeper is dust. The needle shard hums in its box.' : 'The house is larger inside than out. I intend to prove it on paper.'}</p>`;
        const pages = S.journal.pages.slice().sort((a, b) => a - b);
        R.innerHTML = '<h3>Collected Pages</h3>' + (pages.length ? pages.map(i => `<div class="entry"><b>${LORE[i].t}</b><p class="hand">${LORE[i].b}</p></div>`).join('') : '<p class="hand faint">Nothing yet. Pages hide in the dark.</p>') + `<p class="faint">${pages.length} of ${LORE.length} pages</p>`;
      } else if (t === 'beasts') {
        const ks = Object.keys(BESTIARY);
        const half = Math.ceil(ks.length / 2);
        const ent = k => { const lv = S.journal.beasts[k] || 0; const b = BESTIARY[k]; return `<div class="entry beast">${beastPortrait(k, lv)}<div><b>${lv ? b.name : '— unknown —'}</b><p class="hand">${lv ? b.seen : 'Not yet seen.'}</p>${lv >= 2 ? `<p class="hand known">${b.known}</p>` : lv ? '<p class="faint">Defeat one to understand it.</p>' : ''}</div></div>`; };
        L.innerHTML = '<h3>Bestiary</h3>' + ks.slice(0, half).map(ent).join('');
        R.innerHTML = '<h3>&nbsp;</h3>' + ks.slice(half).map(ent).join('');
      } else if (t === 'clues') {
        const obs = Object.keys(OBS).filter(k => S.journal.learned[k]);
        L.innerHTML = '<h3>How the House Works</h3>' + (obs.length ? obs.map(k => `<div class="entry"><p class="hand">${OBS[k]}</p></div>`).join('') : '<p class="hand faint">Nothing understood yet. Experiment.</p>');
        const cl = Object.keys(PUZZLE_RULES).filter(k => S.journal.clues[k]);
        R.innerHTML = '<h3>Mechanisms</h3>' + (cl.length ? cl.map(k => `<div class="entry"><b>${PUZZLE_RULES[k].name}</b><p class="hand">${PUZZLE_RULES[k].clue}</p></div>`).join('') : '<p class="hand faint">No mechanism solved yet.</p>') +
          `<h3>Needle Shards</h3><p class="hand">${S.truenorth ? 'Reassembled: True North.' : `${S.shards.length} of 3 kept at camp.`}</p>`;
      } else if (t === 'map') {
        const cv = h('canvas', 'mapcv'); L.appendChild(cv);
        setTimeout(() => drawMap(cv), 30);
        R.innerHTML = mapNotes();
      }
    };
    p.querySelectorAll('.tabs button[data-t]').forEach(b => b.onclick = () => show(b.dataset.t));
    show(tab);
  }
  function beastPortrait(k, lv) {
    const [c, x] = makeCanvas(48, 56);
    if (lv) {
      const e = { face: 1, state: 'idle', st: 0, flash: 0, seed: 1, reveal: 1, phase: 1, unshrouded: false, burning: false };
      const fn = { hollowling: drawHollowling, moth: drawMoth, snuffer: drawSnuffer, shade: drawShadeBody, mimic: drawMimicAwake, lintel: drawLintel, curator: drawCurator, vane: drawVane }[k];
      x.save(); const sc = ['curator', 'lintel', 'snuffer', 'mimic', 'vane'].includes(k) ? 1 : 2; x.scale(sc, sc);
      fn(x, e, 24 / sc, 52 / sc, 1.2);
      if (k === 'shade') drawEyes(x, 24 / sc, 52 / sc - 16, '#fff', 1, 1);
      x.restore();
    } else { x.fillStyle = '#5a4a32'; x.font = '24px serif'; x.fillText('?', 18, 36); }
    return `<img class="beast-img" src="${c.toDataURL()}" alt="">`;
  }
  function contradictions() {
    const by = {}; let n = 0;
    for (const e of S.map.edges) { const k = e.from + '|' + e.side; (by[k] = by[k] || new Set()).add(e.to); }
    for (const k in by) n += by[k].size - 1;
    return { n, by };
  }
  function mapNotes() {
    const { n, by } = contradictions();
    const lines = MAP_NOTES.filter(([k]) => n >= k).map(([, s]) => `<p class="hand">${s}</p>`);
    const odd = Object.entries(by).filter(([, s]) => s.size > 1).slice(0, 4).map(([k, s]) => {
      const [from, side] = k.split('|'); const dir = { N: 'north', W: 'west', E: 'east', S: 'south' }[side];
      return `<p class="hand red">The ${dir} door of ${from} has opened onto ${[...s].join(', ')}.</p>`;
    });
    const rooms = Object.keys(S.map.nodes).length;
    const bells = Object.entries(S.map.nodes).filter(([, v]) => v.bell).map(([k]) => k);
    return `<h3>Survey Notes</h3><p class="faint">${rooms} rooms charted · ${S.map.edges.length} doors walked · ${n} contradictions</p>${lines.join('')}${odd.join('')}` +
      (bells.length ? `<p class="hand teal">Bell-Cages seen in: ${bells.slice(0, 6).join(', ')}${bells.length > 6 ? '…' : ''}. Not that they stay put.</p>` : '');
  }
  function drawMap(cv) {
    const rect0 = cv.getBoundingClientRect();
    const W = Math.max(200, rect0.width), H = Math.max(200, rect0.height), dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr;
    const x = cv.getContext('2d'); x.scale(dpr, dpr);
    const names = Object.keys(S.map.nodes);
    if (!names.length) { x.fillStyle = '#5a4a32'; x.font = 'italic 18px "Caveat", cursive'; x.fillText('Nothing charted yet.', 20, 40); return; }
    // deterministic layout with a little relaxation, nodes keep their place between visits
    const pos = { 'Society Camp': { x: W / 2, y: H - 52, fixed: true } };
    names.forEach(n => { const hsh = hashStr(n); pos[n] = { x: 30 + (hsh % 1000) / 1000 * (W - 60), y: 26 + ((hsh >> 10) % 1000) / 1000 * (H - 80) }; });
    const edges = S.map.edges;
    for (let it = 0; it < 120; it++) {
      for (const a of names) for (const b of names) { if (a === b) continue; const A = pos[a], B = pos[b]; const dx = A.x - B.x, dy = A.y - B.y, d = Math.max(8, Math.hypot(dx, dy)); if (d < 90) { const f = (90 - d) * 0.02; A.x += dx / d * f; A.y += dy / d * f; } }
      for (const e of edges) { const A = pos[e.from], B = pos[e.to]; if (!A || !B) continue; const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1; const f = (d - 80) * 0.004; if (!A.fixed) { A.x += dx / d * f; A.y += dy / d * f; } if (!B.fixed) { B.x -= dx / d * f; B.y -= dy / d * f; } }
      for (const n of names) { pos[n].x = clamp(pos[n].x, 40, W - 40); pos[n].y = clamp(pos[n].y, 20, H - 66); }
    }
    const { by } = contradictions();
    const wob = (s) => (hashStr(s) % 100) / 100 - 0.5;
    x.lineCap = 'round';
    for (const e of edges) {
      const A = pos[e.from], B = pos[e.to]; if (!A || !B) continue;
      const bad = by[e.from + '|' + e.side] && by[e.from + '|' + e.side].size > 1;
      x.strokeStyle = bad ? 'rgba(150,40,40,0.55)' : 'rgba(60,40,25,0.55)'; x.lineWidth = bad ? 1.4 : 1.1;
      x.setLineDash(bad ? [4, 3] : []);
      const mx = (A.x + B.x) / 2 + wob(e.from + e.to + e.run) * 30, my = (A.y + B.y) / 2 + wob(e.to + e.run) * 30;
      x.beginPath(); x.moveTo(A.x, A.y); x.quadraticCurveTo(mx, my, B.x, B.y); x.stroke();
      const a = Math.atan2(B.y - my, B.x - mx); x.setLineDash([]);
      x.beginPath(); x.moveTo(B.x - Math.cos(a) * 12, B.y - Math.sin(a) * 12); x.lineTo(B.x - Math.cos(a - 0.4) * 18, B.y - Math.sin(a - 0.4) * 18); x.moveTo(B.x - Math.cos(a) * 12, B.y - Math.sin(a) * 12); x.lineTo(B.x - Math.cos(a + 0.4) * 18, B.y - Math.sin(a + 0.4) * 18); x.stroke();
      if (bad) { x.fillStyle = 'rgba(150,40,40,0.8)'; x.font = '16px "Caveat", cursive'; x.fillText('?', mx, my); }
    }
    const all = ['Society Camp', ...names];
    for (const n of all) {
      const P0 = pos[n], node = S.map.nodes[n] || { type: 'camp' };
      x.fillStyle = node.type === 'boss' ? 'rgba(30,20,20,0.85)' : node.type === 'puzzle' ? 'rgba(40,110,100,0.25)' : node.type === 'risk' ? 'rgba(150,40,40,0.18)' : node.type === 'passage' ? 'rgba(90,80,60,0.08)' : node.type === 'merchant' ? 'rgba(200,150,40,0.3)' : node.type === 'under' ? 'rgba(20,50,55,0.35)' : 'rgba(120,90,40,0.18)';
      x.strokeStyle = 'rgba(60,40,25,0.8)'; x.lineWidth = 1.2;
      const w = 10 + Math.min(10, (node.visits || 1) * 1.5);
      x.beginPath(); x.rect(P0.x - w / 2 + wob(n) * 2, P0.y - w / 2, w, w); x.fill(); x.stroke();
      if (node.bell) { x.strokeStyle = 'rgba(40,140,120,0.9)'; x.beginPath(); x.arc(P0.x, P0.y, w * 0.9, 0, TAU); x.stroke(); }
      x.fillStyle = '#3a2a1a'; x.font = '14px "Caveat", cursive'; x.textAlign = 'center';
      x.fillText(n.replace(/^The /, ''), P0.x, P0.y + w / 2 + 13);
    }
    x.textAlign = 'left';
    x.fillStyle = 'rgba(60,40,25,0.6)'; x.font = 'italic 12px "IM Fell English", serif';
    x.fillText('Survey of the Quill house — E. Penwick (provisional)', 10, H - 7);
  }

  // ── pause / settings
  function pause() {
    if (G.mode !== 'run' || stack.some(s => s.wrap.classList.contains('pause'))) return;
    const p = h('div', 'panel wood narrow', `<h2>Rest a Moment</h2><p class="sub">The house waits. It is very patient.</p>
      <div class="col"><button class="brass" id="pa-resume">Resume</button><button class="brass ghost" id="pa-journal">Journal</button><button class="brass ghost" id="pa-sound">Sound: ${S.sound !== false ? 'On' : 'Off'}</button><button class="brass ghost" id="pa-quit">${G.run && G.run.trial ? 'Leave the trial' : 'Abandon expedition'}</button></div>`);
    const w = push(p); w.classList.add('pause');
    $('#pa-resume', p).onclick = closeTop;
    $('#pa-journal', p).onclick = () => journal();
    $('#pa-sound', p).onclick = (e) => { S.sound = S.sound === false; save(); Audio.setEnabled(S.sound); e.target.textContent = 'Sound: ' + (S.sound ? 'On' : 'Off'); };
    if (G.run && G.run.trial) { $('#pa-quit', p).onclick = () => { closeAll(); trialEnd(null, G.run.trial); }; return; }
    $('#pa-quit', p).onclick = () => confirm('Abandon the expedition?', 'You will leave the house the hard way. Everything in your satchel stays behind. Your notes come with you.', 'Abandon', 'Stay', () => { closeAll(); killPlayer('You walked out into the dark.'); });
  }

  // ── boss trials: what next, after a win, a fall, or leaving from the pause menu
  function trialEnd(won, key, why) {
    const T = TRIALS[key];
    const head = won ? 'Victory' : won === false ? 'Fallen' : 'Boss Trials';
    const sub = won ? `${T.title} is beaten. Nothing from this trial is kept.` : won === false ? (why || `${T.title} was too much, this time.`) : `${T.title} waits.`;
    const p = h('div', 'panel wood narrow', `<h2>${head}</h2><p class="sub">${sub}</p>
      <div class="col"><button class="brass" id="tr-again">${won === null ? 'Restart the fight' : 'Fight again'}</button><button class="brass ghost" id="tr-other">Choose another boss</button><button class="brass ghost" id="tr-leave">Leave the trials</button></div>`);
    push(p, { noClose: true });
    $('#tr-again', p).onclick = () => { closeAll(); retryTrial(key); };
    $('#tr-other', p).onclick = () => { closeAll(); openTrials(); };
    $('#tr-leave', p).onclick = () => { closeAll(); leaveTrials(); };
  }
  function hideTitle() { if (titleEl) { titleEl.remove(); titleEl = null; } }

  // ── after an expedition
  function summary(ok, lines, run, funding, why) {
    const st = run.stats;
    const p = h('div', 'panel ' + (ok ? 'wood' : 'leather') + ' summary', `
      <div class="sum-kicker">${ok ? 'The Bell-Cage rises' : 'The house keeps what you carried'}</div>
      <h2>${ok ? 'Returned to Camp' : 'Lost in the House'}</h2>
      ${why ? `<p class="hand">${why}</p>` : ''}
      <div class="sum-grid">
        <div><b>${run.depth}</b><span>rooms</span></div><div><b>${st.thrown}</b><span>torches thrown</span></div>
        <div><b>${st.burned}</b><span>things burned</span></div><div><b>${st.kills}</b><span>creatures felled</span></div>
      </div>
      <div class="sum-list">${lines.length ? lines.map(([id, n, s]) => `<div class="sl ${ok ? '' : 'lost'}">${img(ITEMS[id].icon, 2)}<span>${n}</span><em>${s}</em></div>`).join('') : `<div class="sl"><span>${ok ? 'Empty-handed, but alive.' : 'Nothing was lost but time.'}</span></div>`}</div>
      ${ok && funding ? `<div class="sum-fund">+${funding} Society funding</div>` : ''}
      <p class="sub">${ok ? 'Everything you carried is yours.' : 'Your journal survives. Every note, every clue, every line of the map.'}</p>
      <div class="row end"><button class="brass big" id="sum-go">${ok ? 'To camp' : 'Wake at camp'}</button></div>`);
    push(p, { noClose: true });
    $('#sum-go', p).onclick = () => { closeAll(); goCamp(); if (!ok) setTimeout(() => toast('You wake by the fire with no memory of the way out.'), 900); };
  }
  function ending() {
    const p = h('div', 'panel letter', `<div class="paper">
      <div class="hand">The Unmapped Room</div>
      <h2>The Master Map</h2>
      <p class="hand big">Vane kneels. In his hands is the master map of the house: thousands of rooms in a careful, failing hand, and at the bottom, in fresh ink, the beginnings of my own handwriting.</p>
      <p class="hand big">${LORE[9].b}</p>
      <p class="hand big">The house was never waiting for someone to map it. It was waiting for someone to finish the map and stay.</p>
      <p class="hand big">I hold the map to my torch. The house shudders, every door at once, and then goes still. It will rearrange itself tomorrow. It will always rearrange itself. Good. Lost is safer than found.</p>
      <p class="hand">— E. Penwick, last entry of the first survey</p>
      <div class="row end"><button class="brass big" id="end-go">Ring for the cage</button></div></div>`);
    push(p, { noClose: true });
    for (const i of [9, 10, 11]) if (!S.journal.pages.includes(i)) S.journal.pages.push(i);
    save();
    $('#end-go', p).onclick = () => { closeAll(); afterEnding(); toast('The survey continues. The house is endless.'); };
  }

  return { init, open, closeTop, toast, hint, banner, title, camp, hideCamp, canvasClick, showChoices, confirm, satchel, merchant, puzzle, note, inspect, page, journal, pause, summary, ending, trialEnd, hideTitle, frontReady, frontBusy };
})();
