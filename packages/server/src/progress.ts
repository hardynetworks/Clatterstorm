import { levelOf, levelRank, upgradeProgress, waveXp, whyNot, winXp, type Progress, type Tally } from '@clatterstorm/rules';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

export interface Row { id: string; name: string; level: number; wins: number; best: number; waves: number; own: number; dmg: number; tw: Tally }

/** What each player has earned: XP, opened towers, waves held, machines scrapped, best wave, wins by map, and kills and damage by kind of tower. Kept in DATA_DIR/progress.json. */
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
  get(id: string): Progress { const all = this.load(), p = Object.hasOwn(all, id) ? all[id] : null; return upgradeProgress(p); }
  private put(id: string, name: string, p: Progress) {
    const all = this.load(); all[id] = { ...p, name };
    fs.mkdirSync(config.dataDir, { recursive: true }); fs.writeFileSync(this.file() + '.tmp', JSON.stringify(all)); fs.renameSync(this.file() + '.tmp', this.file());
  }
  /** One wave held: counted right away, so nothing is lost if a game is cut short. */
  held(id: string, name: string, wave: number, level: string, kills: number) { const p = this.get(id); p.xp += waveXp(wave, level); p.waves++; p.kills += kills; p.best = Math.max(p.best, wave); this.put(id, name, p); }
  /** A battle ended. */
  ended(id: string, name: string, o: { won: boolean; map: string; level: string; kills: number }) {
    const p = this.get(id); p.games++; p.kills += o.kills; if (o.won) { p.wins++; p.xp += winXp(o.level); p.won = { ...p.won, [o.map]: Math.max(p.won[o.map] ?? 0, levelRank(o.level)) }; } this.put(id, name, p);
  }
  /** Kills and damage from this player's own towers since the last time they were saved. */
  fought(id: string, name: string, gain: Tally) {
    const p = this.get(id), tw: Tally = { ...p.tw }; for (const [k, [n, d, b, u = 0]] of Object.entries(gain)) { const q = Object.hasOwn(tw, k) ? tw[k] : [0, 0, 0, 0]; tw[k] = [q[0] + n, Math.round((q[1] + d) * 10) / 10, q[2] + b, (q[3] ?? 0) + u]; p.own += n; p.dmg = Math.round((p.dmg + d) * 10) / 10; }
    p.tw = tw; this.put(id, name, p);
  }
  /** Spend a point on a tower. Returns what went wrong, or null. */
  open(id: string, name: string, tower: string) { const p = this.get(id), no = whyNot(p, tower); if (no) return no; this.put(id, name, { ...p, got: [...p.got, tower] }); return null; }
  board(): Row[] { return Object.keys(this.load()).map(id => ({ id, p: this.get(id) as Progress & { name: string } })).map(({ id, p }) => ({ id, name: p.name, level: levelOf(p.xp), wins: p.wins, best: p.best, waves: p.waves, own: p.own, dmg: p.dmg, tw: p.tw })).sort((a, b) => b.wins - a.wins || b.best - a.best || b.own - a.own).slice(0, 50); }
  /** For tests. */
  forget() { this.data = null; }
}
export const progress = new Store();
