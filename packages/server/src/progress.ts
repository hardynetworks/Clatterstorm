import { freshProgress, levelRank, type Progress } from '@clatterstorm/rules';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

export interface Row { id: string; name: string; wins: number; best: number; waves: number; kills: number }

/** What each player has earned: waves held, machines scrapped, best wave, wins by map. Kept in DATA_DIR/progress.json. */
class Store {
  private data: Record<string, Progress & { name: string }> | null = null;
  private file() { return path.join(config.dataDir, 'progress.json'); }
  private load() {
    if (this.data) return this.data;
    try { this.data = JSON.parse(fs.readFileSync(this.file(), 'utf8')); } catch (err: any) {
      if (err.code !== 'ENOENT') { console.error('[progress] could not read, keeping a copy and starting fresh', err.message); try { fs.copyFileSync(this.file(), `${this.file()}.bad-${Date.now()}`); } catch { /* nothing to keep */ } }
    }
    return (this.data ??= {});
  }
  get(id: string): Progress { const all = this.load(), p = Object.hasOwn(all, id) ? all[id] : null; return { ...freshProgress(), ...p }; }
  private put(id: string, name: string, p: Progress) {
    const all = this.load(); all[id] = { ...p, name };
    fs.mkdirSync(config.dataDir, { recursive: true }); fs.writeFileSync(this.file() + '.tmp', JSON.stringify(all)); fs.renameSync(this.file() + '.tmp', this.file());
  }
  /** One wave held: counted right away, so nothing is lost if a game is cut short. */
  held(id: string, name: string, wave: number, kills: number) { const p = this.get(id); p.waves++; p.kills += kills; p.best = Math.max(p.best, wave); this.put(id, name, p); }
  /** A battle ended. */
  ended(id: string, name: string, o: { won: boolean; map: string; level: string; kills: number }) {
    const p = this.get(id); p.games++; p.kills += o.kills; if (o.won) { p.wins++; p.won = { ...p.won, [o.map]: Math.max(p.won[o.map] ?? 0, levelRank(o.level)) }; } this.put(id, name, p);
  }
  board(): Row[] { return Object.entries(this.load()).map(([id, p]) => ({ id, name: p.name, wins: p.wins, best: p.best, waves: p.waves, kills: p.kills })).sort((a, b) => b.wins - a.wins || b.best - a.best || b.kills - a.kills).slice(0, 50); }
  /** For tests. */
  forget() { this.data = null; }
}
export const progress = new Store();
