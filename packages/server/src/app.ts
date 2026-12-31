import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import cors from 'cors';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { bearer, verifyPlayerToken } from './auth.js';
import { config } from './config.js';
import { outbox } from './outbox.js';
import { progress } from './progress.js';
import { CrewLobby } from './rooms/Lobby.js';
import { BattleRoom } from './rooms/BattleRoom.js';
import { voiceEnabled, voiceToken } from './voice.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.use(cors({ origin: config.clientOrigins.length ? config.clientOrigins : true }));
  app.use(express.json({ limit: '32kb' }));

  app.get('/health', async (_req, res) => {
    res.json({ ok: true, rooms: (await matchMaker.query({})).length, outboxPending: await outbox.pending().catch(() => null), voice: voiceEnabled() });
  });

  /** What you have earned, and the family board. */
  app.get('/api/progress', async (req, res) => {
    try { const me = await verifyPlayerToken(bearer(req.header('authorization'))); res.json({ me: progress.get(me.id), board: progress.board() }); } catch (err: any) { res.status(401).json({ error: err.message }); }
  });

  /** Spend a point on a tower. Body: { tower }. */
  app.post('/api/open', async (req, res) => {
    let me; try { me = await verifyPlayerToken(bearer(req.header('authorization'))); } catch (err: any) { return res.status(401).json({ error: err.message }); }
    const no = progress.open(me.id, me.name, String(req.body?.tower ?? '')); return res.status(no ? 409 : 200).json(no ? { error: no, me: progress.get(me.id) } : { me: progress.get(me.id) });
  });

  /** LiveKit token for lobby or table voice. Body: { room: "lobby" | "table:<roomId>" }. */
  app.post('/api/voice-token', async (req, res) => {
    try {
      const player = await verifyPlayerToken(bearer(req.header('authorization')));
      res.json(await voiceToken(player, String(req.body?.room ?? '')));
    } catch (err: any) {
      res.status(err.status ?? 401).json({ error: err.message });
    }
  });

  if (config.clientDir) {
    // Same container serves the built client. index.html is never cached so new builds show up right away.
    app.use(express.static(config.clientDir, { index: false, maxAge: '7d', setHeaders: (res, file) => { if (/(index\.html|sw\.js|manifest\.webmanifest)$/.test(file)) res.setHeader('cache-control', 'no-cache'); } }));
    app.get('/', (_req, res) => { res.setHeader('cache-control', 'no-cache'); res.sendFile(path.join(config.clientDir, 'index.html')); });
  }

  const server = http.createServer(app);
  const gameServer = new Server({ transport: new WebSocketTransport({ server, pingInterval: 5000, pingMaxRetries: 4 }) });
  gameServer.define('lobby', CrewLobby);
  gameServer.define('table', BattleRoom).enableRealtimeListing();
  return { app, server, gameServer };
}
