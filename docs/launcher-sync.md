# Launcher sync contract

This is what the Game Launcher (the launcher repository's own docs/LAUNCHER_SYNC.md) needs to provide for
Clatterstorm, and what the game sends back. `packages/launcher-mock` implements every endpoint below, so you can
use it as a reference and run the game end to end before the real launcher is ready.

## What we decided

| Question | Decision |
| --- | --- |
| Where player data and ranks live | **The launcher owns everything.** The game stores no ratings or match history of its own, only live lobbies, results that haven't been delivered yet, and what each player has unlocked (`data/progress.json`). |
| Who calculates ratings | Nobody: Clatterstorm is co-op, so its games are never ranked. |
| How results reach the launcher | **The game server sends them, signed.** It retries until the launcher confirms, and a match id stops a result from counting twice. |
| How ranks are split | **No ladders.** Every result has `ranked: false` and `ladder: null`. The crew wins or loses together. |
| Profile settings | Mic, camera and volume settings are **shared across all games**. Clatterstorm settings (commander, tower look, camera cards, graphics, music, last lobby) are saved in the launcher **under the game's id**. The chosen microphone is remembered per device in the browser. |

## 1. Player tokens (launcher → game)

The launcher opens the game with a short-lived signed token:

```
https://play.example.com/#lt=<JWT>
```

The game reads the token from the URL fragment (fragments never reach server logs), keeps it in `sessionStorage`,
and removes it from the address bar.

**JWT claims**

| Claim | Value |
| --- | --- |
| `sub` | Stable player id. Never reused, never changes. This is the only id the game uses. |
| `name` | Display name (the game trims it to 24 characters). |
| `aud` | `clatterstorm` (set `LAUNCHER_AUDIENCE` on the game server if different) |
| `iss` | Launcher issuer string (optional check via `LAUNCHER_ISSUER`) |
| `exp` | About 1 hour ahead |

**Signing.** Preferred: RS256 or ES256, with public keys published as JWKS (`LAUNCHER_JWKS_URL`). Also supported: HS256 with a shared secret (`LAUNCHER_JWT_SECRET`).

The game server checks the token whenever a player joins the lobby or a table, or asks for a voice token.

**Refresh.** About 5 minutes before `exp`, the game calls:

```
POST {LAUNCHER_API}/v1/games/clatterstorm/token
Authorization: Bearer <current token>
→ 200 { "token": "<new JWT>" }
```

If that fails, the game asks the player to reopen it from the launcher.

## 2. Profile, settings and stats (game client → launcher)

The game's browser code calls these with `Authorization: Bearer <player token>`. The launcher must allow CORS from the game's origin.

```
GET  /v1/me                                   → { id, displayName }
GET  /v1/me/settings?game=clatterstorm   → { shared: {...}, game: {...} }
PUT  /v1/me/settings?game=clatterstorm   body { shared?: {...}, game?: {...} }  (merge, return the result)
GET  /v1/me/stats?game=clatterstorm      → { ladders: {},
                                                  overall: {rating, games, wins, losses} | null,
                                                  casual: { wins, losses }, recent: [ ... up to 25 ] }
```

**Settings keys the game uses**

* `shared` (every game): `micVolume` 0–100, `speakerVolume` 0–100, `noiseSuppression` boolean.
* `game` (Clatterstorm only): `hero`, `skin`, `cards`, `size`, `gfx`, `music`, `last`. The launcher stores them as they are.

The launcher should store any unknown keys as they are, so a game can add settings without a launcher change.

## 3. Match results (game server → launcher)

When a match ends, the game server writes the result to its outbox on disk, then sends:

```
POST {LAUNCHER_API}/v1/matches
Content-Type: application/json
Idempotency-Key: <matchId>
X-Game-Id: clatterstorm
X-Game-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>
```

**Body**

```json
{
  "schema": 1,
  "matchId": "8a6c1d2e-…",
  "game": "clatterstorm",
  "ranked": false,
  "ladder": null,
  "tableName": "Ana’s lobby",
  "rules": {
    "name": "Ana’s lobby",
    "map": "skyport",
    "level": "easy",
    "bots": 1,
    "wallet": "own",
    "areas": "any"
  },
  "startedAt": "2026-12-31T01:15:12.000Z",
  "endedAt": "2026-12-31T01:32:40.000Z",
  "endReason": "won",
  "rounds": 20,
  "seed": 81234,
  "seats": [
    {
      "seat": 0,
      "playerId": "p_ana",
      "displayName": "Ana",
      "bot": false,
      "botLevel": null,
      "place": 1,
      "finalCash": 20,
      "timedOutTurns": 0,
      "leftEarly": false,
      "stats": {
        "won": 1,
        "coresSaved": 1,
        "eliteWins": 0,
        "bestWave": 20,
        "wavesHeld": 20,
        "scrapped": 412,
        "damage": 9120,
        "endless": 0,
        "finalScore": 20
      }
    },
    {
      "seat": 1,
      "playerId": null,
      "displayName": "Rivet",
      "bot": true,
      "botLevel": 1,
      "place": 1,
      "finalCash": 20,
      "timedOutTurns": 0,
      "leftEarly": false,
      "stats": {
        "...": "same keys"
      }
    }
  ]
}
```

* `place` is 1 for everyone when the core is safe and 2 for everyone when it fell.
* `finalCash` is the **wave reached**. It keeps that name because it is the launcher's shared score field.
* Computer teammates have `playerId: null`.
* An endless run after a win is a second result with its own `matchId` and `stats.endless` 1.
* `wavesHeld` and `scrapped` count from when that person sat down.
* `stats` holds extra per-seat numbers. The launcher stores every numeric key and its manifest decides which ones it
  shows, so new stats need no contract change.

**What the launcher should do**

1. Check the signature: same secret as `LAUNCHER_RESULT_SECRET` on the game server, and reject a timestamp more than 5 minutes off. Compare in constant time.
2. If `matchId` is already stored, return the stored reply with `200` (or `409`). The game treats both as delivered.
3. Every human seat gets a win (place 1) or a loss on its casual record. Ratings never change.
4. Reply `201` with `{ "matchId": "…", "ratings": [] }`.

**Retries.** On a network error, a `5xx`, or a `408`, `425` or `429`, the game retries with back-off (5 s, 10 s, 20 s … up to 1 hour) for up to 7 days. Results are kept on disk across restarts. Any other `4xx` moves the result to `data/failed/` for a person to look at.

## 4. Reports (game server → launcher)

When a player taps **Report**, the game server stores it in `data/reports.jsonl` and also posts it, signed the same way, to:

```
POST {LAUNCHER_API}/v1/reports
X-Game-Id: clatterstorm
{ at, room, matchId, from, about, reason, recentChat: [ last 20 lines from that player ] }
```

## Game server settings for the launcher

| Env var | Meaning |
| --- | --- |
| `LAUNCHER_API_URL` | Launcher API base, for example `https://launcher.example.com/api` |
| `LAUNCHER_JWKS_URL` or `LAUNCHER_JWT_SECRET` | How to verify player tokens |
| `LAUNCHER_AUDIENCE`, `LAUNCHER_ISSUER` | Expected `aud` / `iss` |
| `LAUNCHER_RESULT_SECRET` | HMAC secret for results and reports |
| `GAME_ID` | Defaults to `clatterstorm` |

## Who's in the lobby (friends' invites and avatars)

`packages/client/src/launcher-bridge.ts` (the same file in every game) talks to the launcher page
this game is framed in, over `postMessage`. The lobby tells the launcher which lobby you are in,
shows every seated player with their launcher avatar, lists friends invited to the table (Invited, On the
way, Can't make it) and has an **Invite friends** button that opens the launcher's Friends drawer. A friend
who accepts opens the game with `#join=<table id>` and lands straight at your table. Protocol: "Who's at
the table" in the launcher's docs/LAUNCHER_SYNC.md. No server changes; outside the launcher nothing changes.
