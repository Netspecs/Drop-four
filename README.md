# Netspecs Game Night

Multiplayer games that run in any phone browser. iPhone and Android play together.

**Play:** https://netspecs.github.io/Drop-four/

| Game | Folder |
|---|---|
| Drop Four | `drop-four/` |
| Dots and Boxes | `dots/` |
| Color Clash (3D, 2–6 players) | `clash/` |
| Fleet Strike (3D) | `fleet/` |
| Strike Night (3D bowling, 2–6 players) | `bowling/` |
| Puck Rush (3D real-time air hockey) | `hockey/` |
| Pipe Panic (2–4 player puzzle race) | `pipes/` |
| Hangman (2 players, chalkboard classic) | `hangman/` |
| Sunny Putt (3D mini golf, 2–4 players) | `golf/` |
| Mancala (2 players, pass and play or vs computer) | `mancala/` |
| Backyard Toss (3D bean bag toss, 1–4 players) | `toss/` |
| Letter Towers (3D stacking word game, 2–4 players, word list from the public-domain ENABLE list) | `words/` |
| Desk Derby (3D real-time racing, 2–4 players, computer drivers) | `derby/` |
| Haunted House (3D, 360-degree view, co-op, 1–6 players, turn by swiping or with the phone) | `haunted/` |
| Clack & Roll (3D marble run, build together then race, 1–8 players) | `marbles/` |
| 3D Chess (2 players, turn and tilt the board, pass and play or vs computer) | `chess/` |

Five Dice was here until December 24, 2026. `dice/` now only sends old links on to Clack & Roll; the game itself is in the git history (commit `e788355`).

## How it works
Start a game and invite people: in the same room they scan the code on your screen, anywhere else you tap **Invite someone** and text the link. They tap **Join**. Tap **Start now** whenever you like: you warm up (or make the first move) and friends drop in as they arrive. The first friend starts a fresh game with you; later ones are dealt in, except in Desk Derby, where they join the next race. In Haunted House and Clack & Roll everyone is on one team, so friends just walk in.

You can leave the browser to send the link. Your game is kept on your phone and comes back on the same code, even after a reload. One code lasts the whole evening: when the host picks another game, everyone goes along. If a game is full, the next person waits for a seat or the next game.

Phones connect directly over WebRTC using PeerJS. Most games also have pass and play or a computer opponent.

## Connection modules
- `shared/link.js` — finds the host by its code, reconnects, checks the line, keeps the host's saved game, and sends guests along to the next game. Used by both modules below.
- `shared/invite.js` — the Join card, the invite box with the scan code, starting by itself, and the "hang on" screen. Needs nothing from a game's page beyond the usual `#nick`, `#code`, `#create`, `#join` (and `#wait .codeline` for games with a waiting room).
- `shared/qr.js` — QR Code Generator by Kazuhiko Arase, MIT licence.
- `shared/net.js` — two players sharing one move list (Drop Four, Dots and Boxes, Hangman, Mancala, 3D Chess).
- `shared/room.js` — 2–8 players; the host's phone runs the game and sends each player only what they may see (Color Clash, Fleet Strike, Sunny Putt, Haunted House, Clack & Roll). Supports computer players.
- `shared/config.js` — backup relay (TURN) servers.
- `shared/sfx.js` — sound effects made in the browser, with one mute setting for every game.

When a file in `shared/` changes, raise the `?v=` number on its script tags in every game, so a phone can't mix an old saved copy with a new page.

## Adding a game
1. Make a folder with an `index.html`.
2. Load PeerJS, then `config.js`, `link.js`, `net.js` (or `room.js`), `qr.js` and `invite.js` from `../shared/`, and create `GameNet({ maxMoves, onChange, onReset })`. With `GameRoom`, also pass `save` and `load` so the host can reload mid-game.
3. Keep the game as `{ g: round, moves: [...] }` and rebuild the board from the move list. The host is player 1.
4. Add a card for it on the landing page (`index.html`).

To add a relay (TURN) server for strict networks, set `window.GAMES_TURN` before `net.js` loads.
