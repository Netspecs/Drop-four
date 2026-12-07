/* Netspecs Game Night — rooms for 2-6 players with private hands.
   The host's phone is the table: it holds the full game, checks every action,
   and sends each player only what that player may see (their own "view").

   Host side:   GameRoom({ prefix, maxPlayers, onChange, onAction(pid, a), onPlayers(), viewFor(pid), onEmit(d) })
                room.emit(d) sends a one-off message to every phone (and to the host's own onEmit)
   Everyone:    room.host(name) / room.join(code, name) / room.act(action) / room.leave()
                room.players  -> [{ id, name, connected, bot, host }]
                room.view     -> the latest view for this phone (host: viewFor(room.me))
   Needs PeerJS, and shared/config.js for the optional relay.            */
window.GameRoom = function (opts) {
  const ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const NETERR = ['network', 'server-error', 'socket-error', 'socket-closed'];
  const BASE_ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }]
    .concat(window.GAMES_TURN || []);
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
  const rand = k => { let s = ''; const a = new Uint32Array(k); crypto.getRandomValues(a); for (const x of a) s += ALPH[x % ALPH.length]; return s; };
  let myId = ''; try { myId = sessionStorage.getItem('gr-id') || ''; } catch (e) {}
  if (!myId) { myId = rand(10); try { sessionStorage.setItem('gr-id', myId); } catch (e) {} }

  const r = { me: myId, isHost: false, active: false, code: '', name: '', status: '', players: [], view: null };
  const table = new Map();   // host only: id -> { id, name, conn, connected, bot }
  let peer = null, hostConn = null, tries = 0, retryT = null, hostOpened = false, botN = 0;
  const fire = () => { if (opts.onChange) opts.onChange(); };
  const setStatus = s => { r.status = s; fire(); };
  const clean = (s, n) => typeof s === 'string' ? s.replace(/[\u0000-\u001f]/g, '').slice(0, n) : '';
  r.ready = () => typeof Peer !== 'undefined';
  r.link = () => location.origin + location.pathname + '?g=' + r.code;
  r.connected = () => r.isHost ? !!hostOpened : !!(hostConn && hostConn.open);

  /* ---------- host ---------- */
  function listPlayers() {
    r.players = [...table.values()].map(p => ({ id: p.id, name: p.name, connected: p.connected, bot: !!p.bot, host: p.id === myId }));
  }
  function changed() { listPlayers(); if (opts.onPlayers) opts.onPlayers(); r.broadcast(); }
  r.broadcast = () => {
    if (!r.isHost) return;
    listPlayers();
    for (const p of table.values()) {
      if (p.bot || p.id === myId || !p.conn || !p.conn.open) continue;
      try { p.conn.send({ t: 'view', v: opts.viewFor(p.id), players: r.players, you: p.id }); } catch (e) {}
    }
    r.view = opts.viewFor(myId); fire();
  };
  /* One-off message from the host to every phone (replays, live positions). Not stored:
     a phone that is offline at that moment misses it. Host's own onEmit runs too. */
  r.emit = d => {
    if (!r.isHost) return;
    for (const p of table.values()) {
      if (p.bot || p.id === myId || !p.conn || !p.conn.open) continue;
      try { p.conn.send({ t: 'emit', d }); } catch (e) {}
    }
    if (opts.onEmit) opts.onEmit(d);
  };
  r.addBot = name => {
    if (!r.isHost || table.size >= (opts.maxPlayers || 6)) return null;
    const id = 'bot-' + (++botN) + '-' + rand(4);
    table.set(id, { id, name: name || 'Computer', conn: null, connected: true, bot: true });
    changed(); return id;
  };
  r.removePlayer = id => {
    if (!r.isHost || id === myId) return;
    const p = table.get(id); if (!p) return;
    table.delete(id); try { p.conn && p.conn.send({ t: 'reject', why: 'You were removed from the game.' }); p.conn && p.conn.close(); } catch (e) {}
    changed();
  };
  r.host = name => {
    r.name = clean(name, 16) || 'Player'; r.isHost = true; r.active = true; r.code = rand(4); hostOpened = false;
    table.clear(); table.set(myId, { id: myId, name: r.name, conn: null, connected: true });
    setStatus('Setting up your game…'); hostWith(); r.broadcast();
  };
  async function hostWith() {
    const ice = await getIce();
    if (!r.active || !r.isHost) return;
    try { peer && peer.destroy(); } catch (e) {}
    const p = new Peer(opts.prefix + r.code, { debug: 0, config: { iceServers: ice } }); peer = p;
    p.on('open', () => { hostOpened = true; setStatus(''); });
    p.on('connection', c => {
      c.on('data', d => onHostData(c, d));
      c.on('close', () => {
        for (const pl of table.values()) if (pl.conn === c) { pl.connected = false; pl.conn = null; changed(); }
      });
      c.on('error', () => {});
    });
    p.on('error', e => {
      if (peer !== p) return;
      if (e.type === 'unavailable-id') {
        if (!hostOpened) { r.code = rand(4); hostWith(); fire(); return; }
        setStatus('Reconnecting your game…'); clearTimeout(retryT); retryT = setTimeout(hostWith, 3000); return;
      }
      if (NETERR.includes(e.type)) { hostOpened = false; setStatus('Reconnecting…'); clearTimeout(retryT); retryT = setTimeout(hostWith, 3000); }
    });
    p.on('disconnected', () => { if (peer === p && !document.hidden) { try { p.reconnect(); } catch (e) {} } });
  }
  function onHostData(c, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'join') {
      const id = clean(d.id, 20), name = clean(d.name, 16) || 'Player';
      if (!id || id === myId) return;
      const known = table.get(id);
      if (known) { known.conn = c; known.connected = true; known.name = name; }
      else {
        const why = table.size >= (opts.maxPlayers || 6) ? 'That game is full.'
          : (opts.canJoin && !opts.canJoin()) ? 'That game has already started.' : '';
        if (why) { try { c.send({ t: 'reject', why }); } catch (e) {} setTimeout(() => c.close(), 300); return; }
        table.set(id, { id, name, conn: c, connected: true });
      }
      changed(); return;
    }
    if (d.t === 'act') {
      for (const p of table.values()) if (p.conn === c) { opts.onAction(p.id, d.a); return; }
    }
  }

  /* ---------- guest ---------- */
  r.join = async (code, name) => {
    r.name = clean(name, 16) || 'Player'; r.isHost = false; r.active = true; r.code = code; tries = 0; r.view = null; r.players = [];
    setStatus('Connecting to the game…');
    const ice = await getIce();
    if (!r.active || r.isHost || r.code !== code) return;
    try { peer && peer.destroy(); } catch (e) {}
    const p = new Peer(undefined, { debug: 0, config: { iceServers: ice } }); peer = p;
    p.on('open', tryConnect);
    p.on('error', e => {
      if (peer !== p) return;
      if (e.type === 'peer-unavailable') {
        if (tries < 40) { setStatus('Looking for game ' + r.code + '… ask the host to keep the game open on their screen'); schedule(3000); }
        else setStatus('Couldn’t find game ' + r.code + '. Ask the host for a fresh link.');
        return;
      }
      if (NETERR.includes(e.type)) { setStatus('Reconnecting…'); schedule(3000); }
    });
    p.on('disconnected', () => { if (peer === p && !document.hidden) { try { p.reconnect(); } catch (e) {} } });
  };
  function schedule(ms) { clearTimeout(retryT); retryT = setTimeout(tryConnect, ms); }
  function tryConnect() {
    if (r.isHost || !r.active || !peer || (hostConn && hostConn.open) || tries >= 999) return;
    if (peer.destroyed) { r.join(r.code, r.name); return; }
    if (peer.disconnected) { try { peer.reconnect(); } catch (e) {} schedule(2000); return; }
    tries++;
    const c = peer.connect(opts.prefix + r.code, { reliable: true }); hostConn = c;
    c.on('open', () => { tries = 0; r.status = ''; c.send({ t: 'join', id: myId, name: r.name }); fire(); });
    c.on('data', d => {
      if (!d || typeof d !== 'object') return;
      if (d.t === 'emit') { if (opts.onEmit) opts.onEmit(d.d); return; }
      if (d.t === 'view') { r.view = d.v; r.players = Array.isArray(d.players) ? d.players : []; r.status = ''; fire(); }
      else if (d.t === 'reject') { tries = 999; r.active = false; setStatus(clean(d.why, 80) || 'Couldn’t join that game.'); }
    });
    c.on('close', () => {
      if (hostConn !== c) return; hostConn = null;
      if (r.active) { r.status = 'Connection dropped — reconnecting…'; schedule(2000); }
      fire();
    });
    c.on('error', () => {});
  }

  /* ---------- both ---------- */
  r.act = a => {
    if (r.isHost) opts.onAction(myId, a);
    else { try { if (hostConn && hostConn.open) hostConn.send({ t: 'act', a }); } catch (e) {} }
  };
  r.leave = () => {
    clearTimeout(retryT); r.active = false; r.view = null; r.players = []; r.status = '';
    const c = hostConn, p = peer; hostConn = null; peer = null; table.clear(); hostOpened = false;
    try { c && c.close(); } catch (e) {} try { p && p.destroy(); } catch (e) {}
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !r.active || !peer) return;
    if (r.isHost) { if (peer.destroyed) hostWith(); else if (peer.disconnected) { try { peer.reconnect(); } catch (e) { hostWith(); } } }
    else if (!(hostConn && hostConn.open)) schedule(300);
  });
  return r;
};
