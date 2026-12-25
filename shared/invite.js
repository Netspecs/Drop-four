/* Netspecs Game Night — inviting, waiting and starting, the same way in every game.
   Loads after net.js / room.js and draws over the game's own page:

   - Someone who opens a link sees one box for their name and one Join button.
   - The host sees a big Invite button and a code to scan, so people in the same room
     never need a text message.
   - In games for more than two, the host says how many are playing and the game starts
     by itself when that many are in and the host is back on the screen.
   - One link lasts the whole night: when the host picks another game, everyone goes along. */
(function () {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const btn = (text, cls, fn) => { const b = el('button', 'gn-b ' + (cls || ''), text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const title = document.title.split(/ [—–|-] /)[0].trim() || 'a game';
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const $ = id => document.getElementById(id);
  const css = el('style'); css.textContent = `
.gn-over{position:fixed;inset:0;z-index:40;display:grid;place-items:center;padding:16px;overflow:auto;background:rgba(8,16,34,.72);font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-user-select:none;user-select:none}
.gn-over[hidden],.gn-box [hidden]{display:none!important}
.gn-card{width:min(400px,100%);background:#fff;color:#142033;border-radius:22px;padding:22px;box-shadow:0 24px 50px -20px rgba(0,0,0,.6);text-align:center}
.gn-card h2{font:700 25px/1.15 inherit;font-size:25px;line-height:1.15;margin:0 0 6px;letter-spacing:0;color:#142033}
.gn-card p{margin:0 0 14px;color:#4d5d75}
.gn-card input{width:100%;min-height:52px;padding:0 14px;border-radius:14px;border:2px solid #cfdaeb;background:#fff;color:#142033;font:600 19px system-ui,sans-serif;margin:0 0 12px;text-align:center}
.gn-card label{display:block;text-align:left;font-weight:600;margin:0 0 6px;color:#142033}
.gn-b{font:700 16px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:46px;padding:8px 16px;border-radius:14px;border:0;background:#1f4fd1;color:#fff;cursor:pointer;box-shadow:0 3px 0 #173da6}
.gn-b:active{transform:translateY(2px);box-shadow:0 1px 0 #173da6}
.gn-b:focus-visible,.gn-card input:focus-visible{outline:3px solid #ffc93c;outline-offset:2px}
.gn-b.gn-big{width:100%;min-height:54px;font-size:19px}
.gn-b.gn-go{background:#1f8a4c;box-shadow:0 3px 0 #14663a}
.gn-b.gn-lite{background:#e8eefb;color:#1a3f9e;box-shadow:none}
.gn-b.gn-text{background:none;color:#4d5d75;box-shadow:none;text-decoration:underline;font-weight:600}
.gn-box{background:#fff;color:#142033;border-radius:18px;padding:14px;text-align:center;font:15px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 8px 24px -16px rgba(0,0,0,.6);margin-bottom:14px}
.gn-card .gn-box{padding:0;margin:0;box-shadow:none}
.gn-two{display:flex;gap:8px;margin-top:10px}.gn-two>*{flex:1}
.gn-qr{margin:12px auto 0;width:min(190px,60vw)}.gn-qr svg{display:block;width:100%;height:auto}
.gn-small{font-size:14px;color:#4d5d75;margin:6px 0 0!important}
.gn-small b{letter-spacing:3px;color:#142033;font-size:17px}
.gn-how{margin-top:12px;padding-top:12px;border-top:1px solid #dde6f3}
.gn-pick{display:flex;gap:6px;margin-top:6px}
.gn-pick button{flex:1;min-height:42px;border-radius:12px;border:1.5px solid #cfdaeb;background:#fff;color:#142033;font:700 16px system-ui,sans-serif;cursor:pointer;padding:0 4px}
.gn-pick button[aria-pressed=true]{background:#1f4fd1;border-color:#1f4fd1;color:#fff}
.gn-count{font-weight:700;font-size:18px;margin:10px 0 0!important;color:#142033!important}
.gn-dots::after{content:"";display:block;width:34px;height:34px;margin:4px auto 14px;border-radius:50%;border:4px solid #cfdaeb;border-top-color:#1f4fd1;animation:gnspin 1s linear infinite}
@keyframes gnspin{to{transform:rotate(1turn)}}
.gn-pill{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 10px);transform:translateX(-50%);z-index:45;background:#142033;color:#fff;border-radius:999px;padding:9px 18px;font:600 15px/1.3 system-ui,sans-serif;max-width:92vw;text-align:center;box-shadow:0 10px 24px -10px rgba(0,0,0,.7)}
.gn-hide{display:none!important}
@media (prefers-reduced-motion:reduce){.gn-dots::after{animation-duration:4s!important}}`;
  document.head.append(css);

  let G = null;                                    // the online game on this page
  const live = () => G && G.active && !G.local;
  const others = () => G.isRoom ? G.players.filter(p => !p.bot && p.id !== GN.id) : [];
  const humans = () => G.isRoom ? G.players.filter(p => !p.bot && p.connected).length : 1 + (G.connected() ? 1 : 0);
  const phase = () => G.isRoom && G.view ? G.view.phase : null;
  const inLobby = () => phase() === 'lobby';
  const sfx = n => { if (window.SFX) SFX.play(n); };

  /* ---------- sharing ---------- */
  let pillT = null;
  function pill(text, ms) { let p = $('gn-pill'); if (!p) { p = el('div', 'gn-pill'); p.id = 'gn-pill'; p.setAttribute('role', 'status'); document.body.append(p); } p.textContent = text; p.hidden = false; clearTimeout(pillT); if (ms !== 0) pillT = setTimeout(() => { p.hidden = true; }, ms || 2600); }
  const unpill = () => { const p = $('gn-pill'); if (p) p.hidden = true; };
  const words = () => 'Play ' + title + ' with me! Tap to join:';
  async function copy(quiet) {
    try { await navigator.clipboard.writeText(G.link()); if (!quiet) pill('Link copied. Paste it into a text.'); return true; }
    catch (e) { const t = el('textarea'); t.value = G.link(); t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} t.remove(); if (!quiet) pill(ok ? 'Link copied. Paste it into a text.' : G.link(), ok ? 0 : 9000); return ok; }
  }
  GN.share = async () => {
    if (!G) return;
    if (navigator.share) { try { await navigator.share({ title, text: words(), url: G.link() }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    await copy(true); location.href = 'sms:?&body=' + encodeURIComponent(words() + ' ' + G.link());      // no share menu here: go straight to a new text
  };

  /* ---------- the invite box ---------- */
  let want = 2, count = -1, qrOn = null, qrFor = '';
  try { want = Math.max(0, Math.min(6, parseInt(localStorage.getItem('gn-want') || '2', 10) || 0)); } catch (e) {}
  const box = el('div', 'gn-box'), bInvite = btn('Invite someone', 'gn-big', () => GN.share());
  const two = el('div', 'gn-two'), bQr = btn('', 'gn-lite', () => { qrOn = !showQr(); paint(); }), bCopy = btn('Copy link', 'gn-lite', () => copy());
  two.append(bQr, bCopy);
  const qr = el('div'), qrPic = el('div', 'gn-qr'), qrTip = el('p', 'gn-small', 'In the same room? They point their phone’s camera at this. No text needed.');
  qr.append(qrPic, qrTip);
  const codeLine = el('p', 'gn-small'), queue = el('p', 'gn-small');
  const how = el('div', 'gn-how'), howQ = el('div', '', 'How many are playing?'), pick = el('div', 'gn-pick'), countP = el('p', 'gn-count'), bHold = btn('Wait, not yet', 'gn-lite', () => { if (G.anytime) { held = true; count = -1; tell(); paint(); } else setWant(0); });
  const bStart = btn('Start now', 'gn-big gn-go', () => G.act({ k: 'start' })); let held = false;
  howQ.style.fontWeight = '700'; how.append(howQ, pick, bStart, countP, bHold);
  box.append(bInvite, two, qr, codeLine, queue, how);
  const showQr = () => qrOn === null ? !!G && G.isHost && humans() < 2 : qrOn;
  function setWant(n) { want = n; count = -1; try { localStorage.setItem('gn-want', String(n)); } catch (e) {} tell(); paint(); }
  function drawQr() {
    if (qrFor === G.link() || typeof qrcode === 'undefined') return; qrFor = G.link();
    const q = qrcode(0, 'M'); q.addData(qrFor); q.make(); qrPic.innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
    qrPic.setAttribute('role', 'img'); qrPic.setAttribute('aria-label', 'Code to scan to join the game');
  }
  function paintBox() {
    const many = G.isRoom && G.max > 2, host = G.isHost; bInvite.hidden = !host;
    const on = showQr(); qr.hidden = !on; bQr.textContent = on ? 'Hide code' : 'Scan to join'; if (on) drawQr();
    codeLine.replaceChildren('Game code ', el('b', '', G.code));
    queue.hidden = !(G.waiting && G.waiting.length); queue.textContent = queue.hidden ? '' : list(G.waiting) + (G.waiting.length > 1 ? ' are' : ' is') + ' waiting for the next game.';
    how.hidden = !many || !inLobby(); if (how.hidden) return;
    const m = host ? { want, count } : (G.meta || { want: 0, count: -1 });
    howQ.hidden = pick.hidden = !host || G.anytime; bStart.hidden = !host || !G.anytime; bHold.hidden = !host || m.count < 0;
    if (host) {
      if (pick.children.length !== G.max) { pick.replaceChildren(); for (const n of [...Array(G.max - 1).keys()].map(i => i + 2).concat(0)) { const b = el('button', '', n ? String(n) : 'Not sure'); b.type = 'button'; b.dataset.n = n; b.style.flex = n ? '1' : '2'; b.addEventListener('click', () => setWant(n)); pick.append(b); } }
      for (const b of pick.children) b.setAttribute('aria-pressed', String(+b.dataset.n === want));
    }
    const here = humans();
    countP.textContent = G.anytime && m.count < 0 ? (host ? 'Friends jump in when they open the link.' : 'You’re in! ' + here + ' here so far.')
      : m.count >= 0 ? (G.anytime ? 'Starting in ' + Math.max(1, m.count) + '…' : 'Everyone’s here! Starting in ' + Math.max(1, m.count) + '…')
      : m.want ? here + ' of ' + m.want + ' here. ' + (here < m.want ? 'It starts by itself when everyone’s in.' : '')
      : host ? 'Tap Start when everyone’s in.' : here + ' here so far. The host starts the game.';
  }

  /* ---------- cards over the page ---------- */
  function over(id) { let o = $(id); if (!o) { o = el('div', 'gn-over'); o.id = id; o.hidden = true; document.body.append(o); } return o; }
  /* Reload back to the plain start screen (or the games page for a guest). */
  function quit(to) { try { G && G.leave(); } catch (e) {} setTimeout(() => location.replace(to || location.pathname), 300); }

  function joinCard(code) {
    const o = over('gn-invited'), c = el('form', 'gn-card'); o.replaceChildren(c);
    const n = el('input'); n.id = 'gn-name'; n.maxLength = 16; n.autocomplete = 'given-name'; n.placeholder = 'Your first name'; try { n.value = localStorage.getItem('gn-name') || ''; } catch (e) {}
    const lab = el('label', '', 'Your name'); lab.htmlFor = 'gn-name';
    const go = btn('Join the game', 'gn-big', () => {}); go.type = 'submit'; go.id = 'gn-join';
    c.append(el('h2', '', 'You’re invited to ' + title), el('p', '', 'Tap Join and you’re in. If the game hasn’t started, just stay on the screen.'), lab, n, go, btn('Look around first', 'gn-text', () => { o.hidden = true; }));
    c.addEventListener('submit', e => { e.preventDefault(); const v = n.value.trim().slice(0, 16); if (!v) { n.focus(); return; } $('nick').value = v; $('code').value = code; o.hidden = true; $('join').click(); });
    o.hidden = false;
  }

  /* Two-player games: the host's invite sits over the board until the friend is in. */
  let sheetHid = false;
  function paintSheet() {
    const embedded = placeBox(), o = over('gn-sheet');
    const need = !embedded && G.isHost && G.connected !== undefined && humans() < 2 && !(G.isRoom && G.here() >= 2);
    if (!need) { o.hidden = true; sheetHid = false; return; }
    if (sheetHid) return;
    if (!o.firstChild) { const c = el('div', 'gn-card'); c.append(el('h2'), el('p'), box, btn('Leave', 'gn-text', () => quit())); o.append(c); }
    const back = G.isRoom ? others().map(p => p.name)[0] : G.lastName;
    o.querySelector('h2').textContent = back ? 'Waiting for ' + back : 'Invite a friend';
    o.querySelector('p').textContent = G.status || (back ? 'They dropped off and get back in by themselves. The game is saved.' : 'The game starts by itself when they join. You can leave this screen to send the link, then come back.');
    o.hidden = false;
  }
  function placeBox() {
    const line = document.querySelector('#wait .codeline'); if (!line) return false;
    line.classList.add('gn-hide'); if (box.parentNode !== line.parentNode) line.after(box); box.hidden = !live(); return true;
  }

  /* A guest with no game on the screen yet, or whose line dropped, sees why and that it sorts itself out. */
  let veilT = null;
  function paintVeil() {
    const o = over('gn-veil');
    const bad = G && !G.local && ((!G.active && G.status) || (G.active && !G.isHost && (!G.connected() || (G.isRoom && !G.view))));
    if (!bad) { clearTimeout(veilT); veilT = null; o.hidden = true; return; }
    const draw = () => {
      veilT = null; if (!o.firstChild) { const c = el('div', 'gn-card'); c.append(el('h2'), el('p'), el('div', 'gn-dots'), btn('Leave', 'gn-text', () => quit(G.active ? '../' : undefined))); o.append(c); }
      const over_ = !G.active; o.querySelector('h2').textContent = over_ ? 'You’re out of this game' : 'Hang on…';
      if (over_ && /tab/.test(G.status)) o.querySelector('h2').textContent = 'Open in another tab';
      o.querySelector('p').textContent = G.status || 'Connecting to the game…'; o.querySelector('.gn-dots').hidden = over_; o.querySelector('button').textContent = over_ ? 'OK' : 'Leave'; o.hidden = false;
    };
    if (!o.hidden) return draw();
    if (!veilT) veilT = setTimeout(() => { veilT = null; if (G && (!G.active || !G.connected() || (G.isRoom && !G.view))) draw(); }, 1200);
  }

  /* ---------- starting by itself ---------- */
  function tell() { if (G && G.isHost && G.isRoom && !G.local) { const m = { want: G.anytime ? 2 : want, count }; if (JSON.stringify(m) !== JSON.stringify(G.meta || null)) { G.meta = m; if (G.active) G.broadcast(); } } }
  setInterval(() => {
    if (!live() || !G.isHost || !G.isRoom || G.max < 3) return;
    const need = G.anytime ? (held ? 0 : 2) : want;
    if (!inLobby() || !need || humans() < Math.min(need, G.max) || document.hidden) { if (count !== -1) { count = -1; tell(); paint(); } return; }
    count = count < 0 ? 5 : count - 1;
    if (count <= 0) { count = 0; G.act({ k: 'start' }); if (inLobby()) { tell(); paint(); } return; }
    sfx('beep'); tell(); paint();
  }, 1000);

  /* ---------- keep it all in step with the game ---------- */
  let seen = 0, painting = false;
  function paint() {
    if (!G || painting || !document.body) return; painting = true;
    try {
      if (!live()) { box.hidden = true; over('gn-sheet').hidden = true; paintVeil(); if (!G.active) seen = 0; return; }
      if (G.isHost && G.isRoom) tell();
      paintSheet(); paintBox(); paintVeil();
      const cb = $('codebox'); if (cb) cb.classList.add('gn-hide');
      const n = humans(); if (G.isHost && n > seen && seen > 0) { const who = G.isRoom ? others().filter(p => p.connected).pop() : { name: G.oppName }; if (who && who.name) { pill(who.name + ' is in!'); sfx('ding'); try { navigator.vibrate && navigator.vibrate(120); } catch (e) {} } } seen = n;
    } finally { painting = false; }
  }
  GN.paint = g => { G = g; paint(); };
  addEventListener('gn-away', e => { if (e.detail) pill('The host’s phone is on another screen. They’ll be right back.', 0); else unpill(); });

  /* ---------- between games ---------- */
  function nightCard() {
    const p = GN.party(); if (!p || !p.between || !p.crew || !p.crew.length) return;
    const o = over('gn-night'), c = el('div', 'gn-card'); o.replaceChildren(c);
    c.append(el('h2', '', 'Keep playing with ' + list(p.crew) + '?'), el('p', '', 'Pick the next game and they come along by themselves. No new link needed.'),
      btn('Pick the next game', 'gn-big', () => location.assign('../')), btn('Done for tonight', 'gn-text', () => { GN.setParty(null); o.hidden = true; }));
    o.hidden = false;
  }
  GN.left = () => setTimeout(nightCard, 60);

  document.addEventListener('DOMContentLoaded', () => {
    const code = GN.inviteCode(); if (code && !(G && G.active) && !GN.leaving) joinCard(code);
  });
})();
