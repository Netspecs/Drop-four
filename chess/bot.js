/* The computer thinks in here, off to the side, so the board keeps turning smoothly. */
importScripts('rules.js');
onmessage = e => { const d = e.data, r = Chess.think(d.moves, d.white, d.level); postMessage({ id: d.id, m: r.m, v: r.v }); };
