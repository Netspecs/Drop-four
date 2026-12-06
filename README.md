# Netspecs Game Night

Multiplayer games that run in any phone browser. iPhone and Android play together.

**Play:** https://netspecs.github.io/Drop-four/

| Game | Folder |
|---|---|
| Drop Four | `drop-four/` |
| Dots and Boxes | `dots/` |
| Color Clash (3D, 2–6 players) | `clash/` |
| Fleet Strike (3D) | `fleet/` |

## How it works
Start a game, tap **Share link**, and your friend opens it and taps **Join**. Phones connect directly over WebRTC using PeerJS. Every game also has **Pass and play** on one phone.

## Connection modules
- `shared/net.js` — two players sharing one move list (Drop Four, Dots and Boxes).
- `shared/room.js` — 2–6 players; the host's phone runs the game and sends each player only what they may see (Color Clash, Fleet Strike). Supports computer players.
- `shared/config.js` — optional backup relay (TURN) URL.

## Adding a game
1. Make a folder with an `index.html`.
2. Load PeerJS and `../shared/net.js`, then create `GameNet({ prefix: 'yourgame-netspecs-', maxMoves, onChange, onReset })`.
3. Keep the game as `{ g: round, moves: [...] }` and rebuild the board from the move list. The host is player 1.
4. Add a card for it on the landing page (`index.html`).

To add a relay (TURN) server for strict networks, set `window.GAMES_TURN` before `net.js` loads.
