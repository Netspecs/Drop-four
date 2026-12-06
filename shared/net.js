/* Netspecs Game Night — shared two-player connection.
   Uses PeerJS (WebRTC). The host's game is found by a 4-letter code.
   Game state is { g: round number, moves: [...] }. The host is player 1.
   Each side sends its whole state; the longer valid move list wins,
   and on any disagreement the guest follows the host.

   Backup relay (TURN) for strict networks: see shared/config.js.
*/
window.GameNet = function (opts) {
  const ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const BASE_ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }]
    .concat(window.GAMES_TURN || []);
  /* Backup relay: if shared/config.js sets GAMES_TURN_URL, fetch relay credentials once per visit.
     Phones still connect directly when they can; the relay is only used when that fails. */
  let icePromise = null;
  function getIce() {
    if (icePromise) return icePromise;
    const url = window.GAMES_TURN_URL;
    if (!url) return (icePromise = Promise.resolve(BASE_ICE));
    const fetched = fetch(url).then(r => r.ok ? r.json() : []).then(list => {
      const ok = Array.isArray(list) ? list.filter(x => x && x.urls) : [];
      if (!ok.length) icePromise = null;           // try again next time
      return BASE_ICE.concat(ok);
    }).catch(() => { icePromise = null; return BASE_ICE; });
    const timeout = new Promise(r => setTimeout(() => r(BASE_ICE), 4000));
    return (icePromise = Promise.race([fetched, timeout]));
  }
  const MAX = opts.maxMoves || 200;
  const NETERR = ['network', 'server-error', 'socket-error', 'socket-closed'];
  const n = { state: { g: 0, moves: [] }, isHost: false, code: '', conn: null, peer: null,
              active: false, status: '', myName: '', oppName: '' };
  let tries = 0, retryT = null, hostOpened = false;
  const fire = () => { if (opts.onChange) opts.onChange(); };
  const setStatus = s => { n.status = s; fire(); };

  n.ready = () => typeof Peer !== 'undefined';
  n.relayConfigured = () => !!window.GAMES_TURN_URL;
  n.connected = () => !!(n.conn && n.conn.open);
  n.link = () => location.origin + location.pathname + '?g=' + n.code;

  function send(o) { try { if (n.connected()) n.conn.send(o); } catch (e) {} }
  n.push = st => { n.state = st; send({ t: 'state', g: st.g, moves: st.moves }); fire(); };

  function onData(d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello') {
      n.oppName = typeof d.name === 'string' ? d.name.slice(0, 16) : '';
      if (!d.r) { send({ t: 'hello', name: n.myName, r: 1 }); send({ t: 'state', g: n.state.g, moves: n.state.moves }); }
      fire(); return;
    }
    if (d.t === 'full') { tries = 999; setStatus('That game already has two players.'); return; }
    if (d.t !== 'state') return;
    const g = Number.isInteger(d.g) && d.g >= 0 ? d.g : -1;
    const m = Array.isArray(d.moves) ? d.moves.slice(0, MAX).filter(Number.isInteger) : null;
    if (g < 0 || !m) return;
    const cur = n.state, prefix = cur.moves.every((v, i) => m[i] === v);
    if (g > cur.g || (g === cur.g && m.length > cur.moves.length && prefix) || (!n.isHost && g === cur.g && !prefix)) {
      const reset = g !== cur.g || !prefix;
      n.state = { g, moves: m };
      if (reset && opts.onReset) opts.onReset();
      fire();
    }
  }
  function wire(c) {
    n.conn = c;
    c.on('open', () => { tries = 0; n.status = ''; send({ t: 'hello', name: n.myName });
      send({ t: 'state', g: n.state.g, moves: n.state.moves }); fire(); });
    c.on('data', onData);
    c.on('close', () => {
      if (n.conn !== c) return;
      n.conn = null; n.oppName = '';
      if (!n.isHost && n.active) { n.status = 'Connection dropped — reconnecting…'; schedule(2000); }
      fire();
    });
    c.on('error', () => {});
  }
  const newPeer = (id, ice) => new Peer(id, { debug: 0, config: { iceServers: ice } });

  function newCode() { let c = ''; const a = new Uint32Array(4); crypto.getRandomValues(a); for (const x of a) c += ALPH[x % ALPH.length]; return c; }

  n.host = name => {
    n.myName = name || ''; n.isHost = true; n.active = true; n.code = newCode(); hostOpened = false;
    n.state = { g: 0, moves: [] }; n.oppName = '';
    setStatus('Setting up your game…'); hostWith();
  };
  async function hostWith() {
    const ice = await getIce();
    if (!n.active || !n.isHost) return;
    try { n.peer && n.peer.destroy(); } catch (e) {}
    const p = newPeer(opts.prefix + n.code, ice); n.peer = p;
    p.on('open', () => { hostOpened = true; setStatus(''); });
    p.on('connection', nc => {
      if (n.connected()) { nc.on('open', () => { nc.send({ t: 'full' }); setTimeout(() => nc.close(), 300); }); return; }
      wire(nc);
    });
    p.on('error', e => {
      if (n.peer !== p) return;
      if (e.type === 'unavailable-id') {
        if (!hostOpened) { n.code = newCode(); hostWith(); fire(); return; }   // brand-new code clashed
        setStatus('Reconnecting your game…'); clearTimeout(retryT); retryT = setTimeout(hostWith, 3000); return;
      }
      if (NETERR.includes(e.type)) { setStatus('Reconnecting…'); clearTimeout(retryT); retryT = setTimeout(hostWith, 3000); }
    });
    p.on('disconnected', () => { if (n.peer === p && !document.hidden) { try { p.reconnect(); } catch (e) {} } });
  }

  n.join = async (code, name) => {
    n.myName = name || ''; n.isHost = false; n.active = true; n.code = code; tries = 0;
    n.state = { g: 0, moves: [] }; n.oppName = '';
    setStatus('Connecting to your friend…');
    const ice = await getIce();
    if (!n.active || n.isHost || n.code !== code) return;
    try { n.peer && n.peer.destroy(); } catch (e) {}
    const p = newPeer(undefined, ice); n.peer = p;
    p.on('open', tryConnect);
    p.on('error', e => {
      if (n.peer !== p) return;
      if (e.type === 'peer-unavailable') {
        if (tries < 40) { setStatus('Looking for game ' + n.code + '… ask your friend to keep the game open on their screen'); schedule(3000); }
        else setStatus('Couldn’t find game ' + n.code + '. Ask your friend to start a new game and share the link again.');
        return;
      }
      if (NETERR.includes(e.type)) { setStatus('Reconnecting…'); schedule(3000); }
    });
    p.on('disconnected', () => { if (n.peer === p && !document.hidden) { try { p.reconnect(); } catch (e) {} } });
  };
  function schedule(ms) { clearTimeout(retryT); retryT = setTimeout(tryConnect, ms); }
  function tryConnect() {
    if (n.isHost || !n.active || !n.peer || n.connected() || tries >= 999) return;
    if (n.peer.destroyed) { n.join(n.code, n.myName); return; }
    if (n.peer.disconnected) { try { n.peer.reconnect(); } catch (e) {} schedule(2000); return; }
    tries++; wire(n.peer.connect(opts.prefix + n.code, { reliable: true }));
  }

  n.leave = () => {
    clearTimeout(retryT); n.active = false;
    const c = n.conn, p = n.peer; n.conn = null; n.peer = null; n.oppName = ''; n.status = '';
    try { c && c.close(); } catch (e) {} try { p && p.destroy(); } catch (e) {}
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !n.active || !n.peer) return;
    if (n.isHost) { if (n.peer.destroyed) hostWith(); else if (n.peer.disconnected) { try { n.peer.reconnect(); } catch (e) { hostWith(); } } }
    else if (!n.connected()) schedule(300);
  });
  return n;
};

/* Small helpers shared by game pages */
window.GameUI = {
  inviteCode() { const q = new URLSearchParams(location.search).get('g'); return q && /^[A-Za-z0-9]{4}$/.test(q) ? q.toUpperCase() : ''; },
  getName() { try { return localStorage.getItem('gn-name') || localStorage.getItem('d4name') || ''; } catch (e) { return ''; } },
  saveName(v) { try { localStorage.setItem('gn-name', v); } catch (e) {} },
  share(net, title) {
    const url = net.link();
    if (navigator.share) return navigator.share({ title, text: 'Play ' + title + ' with me! Game code ' + net.code, url }).catch(() => {});
    return navigator.clipboard.writeText(url);
  }
};
