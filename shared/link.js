/* Netspecs Game Night — the connection under every online game.
   One phone hosts; the others find it by a 4-letter code (PeerJS / WebRTC).
   net.js and room.js sit on top of this. It exists to survive real phones:

   - The host has to leave the browser to text the link. Phones then cut the page's
     connections, or throw the page away. The host always comes back on the SAME code
     (a private token proves to the matchmaking server that it's the same phone).
   - The host's game is saved on the phone, so a reload, or opening their own link,
     picks the game back up.
   - Friends who open the link early keep trying by themselves until the host is back.
   - Both sides check the line every few seconds, so a dead connection is noticed.
   - The code belongs to the evening, not to one game. When the host opens another
     game, friends still on the old page are sent along to it.                       */
(function () {
  const ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const PREFIX = 'gamenight-netspecs-';
  const NETERR = ['network', 'server-error', 'socket-error', 'socket-closed'];
  const HOURS = 12 * 3600e3;
  const PING = 4000, DEAD = 14000;
  const rand = k => { let s = ''; const a = new Uint32Array(k); crypto.getRandomValues(a); for (const x of a) s += ALPH[x % ALPH.length]; return s; };
  const get = (st, k) => { try { return window[st].getItem(k); } catch (e) { return null; } };
  const put = (st, k, v) => { try { v === null ? window[st].removeItem(k) : window[st].setItem(k, v); } catch (e) {} };
  const okCode = c => typeof c === 'string' && /^[A-Z0-9]{4}$/.test(c);
  const okSlug = g => typeof g === 'string' && /^[a-z][a-z-]{1,20}$/.test(g);

  const GN = window.GN = { rand, tab: rand(8) };
  GN.slug = location.pathname.split('/').filter(x => x && x !== 'index.html').pop() || '';
  /* One id per phone, so tapping the link twice is still the same player. */
  GN.id = get('localStorage', 'gn-id') || ''; if (!/^[A-Z0-9]{10}$/.test(GN.id)) { GN.id = rand(10); put('localStorage', 'gn-id', GN.id); }
  GN.inviteCode = () => { const q = (new URLSearchParams(location.search).get('g') || '').toUpperCase(); return okCode(q) ? q : ''; };

  /* What this phone is hosting: { code, token, g: game folder, tab, t, crew: [names], save } */
  GN.party = () => { try { const p = JSON.parse(get('localStorage', 'gn-host') || 'null'); return p && okCode(p.code) && okSlug(p.g) && Date.now() - p.t < HOURS ? p : null; } catch (e) { return null; } };
  GN.setParty = p => put('localStorage', 'gn-host', p ? JSON.stringify(p) : null);
  /* The code belongs to the evening: a new game uses it again, so friends come along. */
  GN.reuse = () => { const p = GN.party(); return p ? { code: p.code, token: p.token, crew: p.crew, save: null } : null; };
  GN.resume = null;            // set by boot() when this page load continues a saved game
  GN.go = (g, code) => { GN.leaving = true; location.replace('../' + g + '/?g=' + code); };

  const BASE_ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }].concat(window.GAMES_TURN || []);
  let icePromise = null;
  function getIce() {
    if (icePromise) return icePromise;
    const url = window.GAMES_TURN_URL;
    if (!url) return (icePromise = Promise.resolve(BASE_ICE));
    const fetched = fetch(url).then(r => r.ok ? r.json() : []).then(list => {
      const ok = Array.isArray(list) ? list.filter(x => x && x.urls) : [];
      if (!ok.length) icePromise = null;
      return BASE_ICE.concat(ok);
    }).catch(() => { icePromise = null; return BASE_ICE; });
    return (icePromise = Promise.race([fetched, new Promise(r => setTimeout(() => r(BASE_ICE), 4000))]));
  }

  /* on: { up(conn), msg(conn, data), down(conn), status(text), save() -> anything JSON, crew() -> names } */
  window.GameLink = function (on) {
    const L = { isHost: false, active: false, code: '', conn: null };
    let peer = null, token = '', opened = false, fresh = false, timer = null, wait = 0, dialT = null, hiddenAt = 0, moved = false, picking = false;
    const conns = new Set();   // host: every phone on the line
    const PICK = 'The host is picking the next game. Stay on this screen and you’ll go along by yourself.';
    const say = s => on.status(picking && s ? PICK : s);
    const send = (c, d) => { try { if (c && c.open) c.send(d); } catch (e) {} };
    L.send = send;
    L.up = () => !!(L.conn && L.conn.open);

    function drop(c) {
      if (c.gone) return; c.gone = true; conns.delete(c);
      if (L.conn === c) L.conn = null;
      try { c.close(); } catch (e) {}
      if (L.active) { on.down(c); if (!L.isHost) { say('Lost the connection. Getting back in…'); soon(800); } }
    }
    L.drop = drop;
    function wire(c) {
      c.seen = Date.now();
      c.on('data', d => {
        c.seen = Date.now();
        if (!d || typeof d !== 'object' || c.gone) return;
        if (d.t === '?') return send(c, { t: '.' });
        if (d.t === '.') return;
        if (L.isHost && d.t === 'at') { if (okSlug(d.g) && d.g !== GN.slug) { c.elsewhere = true; send(c, { t: 'goto', g: GN.slug }); } return; }
        if (c.elsewhere || moved) return;              // still on another game's page: they're on their way here
        if (!L.isHost && d.t === 'goto') { if (okSlug(d.g) && d.g !== GN.slug) { put('sessionStorage', 'gn-in', L.code); moved = true; L.active = false; GN.go(d.g, L.code); } return; }
        if (!L.isHost && (d.t === 'away' || d.t === 'back')) return dispatchEvent(new CustomEvent('gn-away', { detail: d.t === 'away' }));
        if (!L.isHost && d.t === 'hostleft') picking = true;
        on.msg(c, d);
      });
      c.on('close', () => drop(c));
      c.on('error', () => {});
    }

    /* ---------- finding each other ---------- */
    async function open() {
      clearTimeout(timer); timer = null;
      const ice = await getIce();
      if (!L.active) return;
      const old = peer; peer = null; try { old && old.destroy(); } catch (e) {}
      const cfg = { debug: 0, config: { iceServers: ice } }; if (L.isHost) cfg.token = token;
      const p = peer = new Peer(L.isHost ? PREFIX + L.code : undefined, cfg);
      p.on('open', () => { if (peer !== p) return; wait = 0; if (L.isHost) { opened = true; say(''); } else dial(); });
      p.on('connection', c => { if (!L.isHost || peer !== p) return; conns.add(c); wire(c); c.on('open', () => { c.seen = Date.now(); }); });
      p.on('error', e => {
        if (peer !== p || !L.active) return;
        if (e.type === 'peer-unavailable') { say('Waiting for the host’s phone. Stay on this screen and you’ll go in by yourself.'); return redial(2000); }
        if (e.type === 'unavailable-id') {
          if (fresh && !opened) { L.code = rand(4); remember(); return open(); }      // a brand-new code that someone else has
          say('Getting your game back…'); return soon(3000);
        }
        if (NETERR.includes(e.type)) { say('Reconnecting…'); soon(); }
      });
      p.on('disconnected', () => { if (peer === p && L.active) soon(); });
    }
    /* Get the matchmaking line back without hanging up on anyone who's already in. */
    function soon(ms) {
      if (timer && ms === undefined) return;
      clearTimeout(timer);
      if (ms === undefined) { wait = Math.min(5000, wait ? wait * 2 : 300); ms = wait; }
      timer = setTimeout(kick, ms);
    }
    function kick() {
      clearTimeout(timer); timer = null;
      if (!L.active) return;
      if (!peer || peer.destroyed) return open();
      if (peer.disconnected) { try { peer.reconnect(); } catch (e) { open(); } return; }
      if (!L.isHost && peer.open && !L.up()) dial();
    }
    function redial(ms) { clearTimeout(dialT); dialT = setTimeout(() => { const c = L.conn; if (c && !c.open) { c.gone = true; L.conn = null; try { c.close(); } catch (e) {} } kick(); }, ms); }
    function dial() {
      if (L.isHost || !L.active || L.up() || !peer || peer.destroyed || peer.disconnected) return;
      if (L.conn && !L.conn.gone) { L.conn.gone = true; try { L.conn.close(); } catch (e) {} }
      const c = L.conn = peer.connect(PREFIX + L.code, { reliable: true });
      redial(9000);                                              // no answer: the host's phone is asleep, so try again
      if (!c) return;
      wire(c);
      c.on('open', () => { if (c.gone) return; clearTimeout(dialT); picking = false; say(''); send(c, { t: 'at', g: GN.slug }); on.up(c); });
    }

    /* ---------- checking the line ---------- */
    let beat = null;
    const lines = () => L.isHost ? [...conns] : L.conn ? [L.conn] : [];
    function check() {
      for (const c of lines()) {
        if (!c.open) continue;
        if (!document.hidden && Date.now() - c.seen > DEAD) drop(c); else send(c, { t: '?' });
      }
    }
    function wake() {
      if (!L.active) return;
      if (L.isHost && steppedAside()) return;
      const away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
      const now = Date.now();
      for (const c of lines()) if (c.open) { c.seen = now - DEAD + 5000; send(c, { t: '?' }); setTimeout(() => { if (L.active && !c.gone && !document.hidden && Date.now() - c.seen > DEAD) drop(c); }, 5200); }
      wait = 0;
      // After a while in the background the matchmaking line can be dead without saying so: renew it. Players stay connected.
      if (away > 15000 && peer && !peer.destroyed && !peer.disconnected) { try { peer.disconnect(); } catch (e) {} }
      if (L.isHost) for (const c of conns) send(c, { t: 'back' });
      if (L.isHost || !L.up()) soon(50);
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) { hiddenAt = Date.now(); remember(); if (L.active && L.isHost) for (const c of conns) send(c, { t: 'away' }); } else wake(); });
    addEventListener('pagehide', () => remember());
    addEventListener('pageshow', e => { if (e.persisted) wake(); });
    addEventListener('online', () => { if (L.active) { wait = 0; soon(200); } });

    /* ---------- the host's saved game ---------- */
    let saveT = null;
    function remember() {
      clearTimeout(saveT); saveT = null;
      if (!L.active || !L.isHost || moved) return;
      const p = GN.party(); if (p && p.code === L.code && p.tab !== GN.tab) return;      // another tab has it now
      let save = null; try { save = on.save ? on.save() : null; } catch (e) {}
      GN.setParty({ code: L.code, token, g: GN.slug, tab: GN.tab, t: Date.now(), crew: on.crew ? on.crew() : [], save });
      if (GN.inviteCode() !== L.code) history.replaceState(null, '', location.pathname + '?g=' + L.code);
    }
    L.remember = () => { if (!saveT) saveT = setTimeout(remember, 250); };
    /* The host opened their own link in a second tab: that one runs the game now. */
    function steppedAside() {
      const p = GN.party(); if (!p || p.code !== L.code || p.tab === GN.tab) return false;
      moved = true; stop(); say('Your game carried on in another tab. Switch to that one, or reload this page.'); return true;
    }
    addEventListener('storage', e => { if (e.key === 'gn-host' && L.active && L.isHost) steppedAside(); });

    function begin(isHost, code) { stop(); moved = picking = false; L.isHost = isHost; L.active = true; L.code = code; opened = false; wait = 0; beat = setInterval(check, PING); }
    L.host = saved => {
      begin(true, saved ? saved.code : rand(4)); fresh = !saved; token = saved ? saved.token : rand(16);
      GN.setParty({ code: L.code, token, g: GN.slug, tab: GN.tab, t: Date.now(), crew: saved && saved.crew || [], save: saved && saved.save || null });
      say(saved && saved.save ? 'Getting your game back…' : 'Setting up your game…'); L.remember(); open();
    };
    L.join = code => { begin(false, code); put('sessionStorage', 'gn-in', code); say('Connecting to the game…'); open(); };
    function stop() {
      clearTimeout(timer); clearTimeout(dialT); clearInterval(beat); clearTimeout(saveT); timer = dialT = beat = saveT = null;
      L.active = false; L.conn = null; conns.clear();
      const p = peer; peer = null; try { p && p.destroy(); } catch (e) {}
    }
    /* Leaving on purpose: tell the others, then hang up. */
    L.leave = () => {
      if (!L.active) return;
      for (const c of lines()) send(c, { t: L.isHost ? 'hostleft' : 'leave' });
      const p = peer; peer = null; const mine = L.isHost && (GN.party() || {}).tab === GN.tab;
      const crew = mine && on.crew ? on.crew() : [];
      stop(); setTimeout(() => { try { p && p.destroy(); } catch (e) {} }, 250);
      put('sessionStorage', 'gn-in', null); if (!mine) return;
      GN.setParty({ code: L.code, token, g: GN.slug, tab: '', t: Date.now(), crew, save: null, between: true });
      if (GN.left) GN.left();
    };
    return L;
  };

  /* A page load that continues something: the host's own game, or a game this phone was already in. */
  function boot() {
    if (typeof Peer === 'undefined') return;
    const code = GN.inviteCode();
    const p = GN.party(), press = id => { const b = document.getElementById(id); if (b) b.click(); };
    if (!code) { if (p && new URLSearchParams(location.search).get('crew')) press('create'); return; }      // picked from the games page with friends along
    if (p && p.code === code) { if (p.g !== GN.slug) return GN.go(p.g, code); GN.resume = p; press('create'); GN.resume = null; return; }
    if (get('sessionStorage', 'gn-in') === code) press('join');
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
