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

## How it works
Start a game, tap **Share link**, and your friend opens it and taps **Join**. Phones connect directly over WebRTC using PeerJS. Every game also has **Pass and play** on one phone.

## Connection modules
- `shared/net.js` — two players sharing one move list (Drop Four, Dots and Boxes, Hangman).
- `shared/room.js` — 2–6 players; the host's phone runs the game and sends each player only what they may see (Color Clash, Fleet Strike, Sunny Putt). Supports computer players.
- `shared/config.js` — backup relay (TURN) servers.
- `shared/sfx.js` — sound effects made in the browser, with one mute setting for every game.

## Adding a game
1. Make a folder with an `index.html`.
2. Load PeerJS and `../shared/net.js`, then create `GameNet({ prefix: 'yourgame-netspecs-', maxMoves, onChange, onReset })`.
3. Keep the game as `{ g: round, moves: [...] }` and rebuild the board from the move list. The host is player 1.
4. Add a card for it on the landing page (`index.html`).

To add a relay (TURN) server for strict networks, set `window.GAMES_TURN` before `net.js` loads.
