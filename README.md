# Clatterstorm

A 3D co-op tower defense for up to 4, played in the browser with real people, voice and cameras. Scrap machines march
on your power core and the crew builds towers to stop them. It is an original game with its own name, commanders,
enemies, maps, art and sounds.

* **Towers**: 8 kinds, each with two upgrade branches. One branch can go all the way, the other stops halfway.
* **Commanders**: three, each with two abilities. The crew also shares a Surge.
* **Maps and difficulty**: Skyport Nine, The Glasshouse and Ember Works, on Recruit, Veteran, Elite or Last stand
  (20 to 40 waves), then endless.
* **Lobby**: the host picks the map, difficulty, own or shared credits, and build anywhere or in your own section.
  Computer teammates fill empty places, and give theirs up when a person joins.
* **Cameras**: a card at each seat around the deck, a side strip, both, or off.
* **Unlocks**: every tower is open from the start. Commanders, maps and tower looks are earned by playing.
* Mouse and keyboard, or touch. Friends can watch (`#watch=`), a TV can show the battle (`#tv=1`), and a dropped
  player's seat is kept for 5 minutes.

## Layout

| Package | What |
| --- | --- |
| `packages/rules` | The battle engine in plain JS, with no drawing: towers, enemies, waves, computer teammates, unlocks. The server and every page run the same code. |
| `packages/server` | Colyseus server: lobbies, battles, saved unlocks, signed results to the launcher, voice tokens. Also serves the built page. |
| `packages/client` | Vite + three.js page: lobby, battle, results, unlocks, family board. |
| `packages/launcher-mock` | A small dev launcher (sign-in, settings) for local play. |

## How online play works

The server runs the battle at 60 steps a second and is the only judge. Pages send orders (build, upgrade, start a wave).
The server checks each one, numbers it, and tells every page which step it happened on. Each page runs the same engine a
moment behind and applies the same orders on the same steps, so only orders cross the network, not the positions of
hundreds of enemies. Every two seconds the pages compare a check number with the server's, and a page that differs asks
for a fresh copy (`packages/rules/src/net.js`).

The launcher contract is in [`docs/launcher-sync.md`](docs/launcher-sync.md). In production the game runs as its own
container behind the launcher at `/play/clatterstorm/` (see the launcher repo's `games/clatterstorm/`).

## Develop

```bash
npm install
npm run dev      # dev launcher :4000, game server :2567, page :5173 (dev name sign-in)
npm test         # rules + server tests
npm run build
```

`GAME_SPEED=12` on the server runs battles twelve times faster, for tests.

Docker: `docker build -f deploy/Dockerfile --build-arg VITE_BASE=/play/clatterstorm/ .`
