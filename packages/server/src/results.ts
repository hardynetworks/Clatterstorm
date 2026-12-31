import type { Settings, Sim } from '@clatterstorm/rules';

/** One finished battle, as sent to the launcher. Schema in docs/launcher-sync.md. */
export interface MatchResult {
  schema: 1; matchId: string; game: string; ranked: false; ladder: null; tableName: string; rules: Settings;
  startedAt: string; endedAt: string; endReason: string; rounds: number; seed: number; seats: SeatResult[];
}
export interface SeatResult {
  seat: number;
  /** Launcher player id, or null for a computer teammate. */
  playerId: string | null; displayName: string; bot: boolean; botLevel: number | null;
  /** Co-op: everyone gets 1 when the core is safe, 2 when it fell. */
  place: number;
  /** The wave reached. Named finalCash because that is the launcher's shared score field. */
  finalCash: number;
  /** Always 0: there is no turn timer. Kept for the launcher's shared schema. */
  timedOutTurns: number; leftEarly: boolean; stats: Record<string, number>;
}
/** One place in the crew. id is null for the computer. waves and kills count from when this person sat down (or from the win, for an endless run). */
export interface CrewResult { id: string | null; name: string; left: boolean; waves: number; kills: number; damage: number }

export function buildResult(o: { matchId: string; game: string; settings: Settings; startedAt: number; sim: Sim; crew: CrewResult[]; endless: boolean; won: boolean; reason: string }): MatchResult {
  const reached = o.sim.wave - (o.sim.on || o.sim.over === 'lost' ? 1 : 0), one = o.won ? 1 : 0;
  return {
    schema: 1, matchId: o.matchId, game: o.game, ranked: false, ladder: null, tableName: o.settings.name, rules: o.settings, startedAt: new Date(o.startedAt).toISOString(), endedAt: new Date().toISOString(), endReason: o.reason, rounds: o.sim.wave, seed: o.sim.seed,
    seats: o.crew.map((p, seat) => ({
      seat, playerId: p.id, displayName: p.name, bot: !p.id, botLevel: p.id ? null : 1, place: o.won ? 1 : 2, finalCash: reached, timedOutTurns: 0, leftEarly: p.left,
      stats: { won: one, coresSaved: o.endless ? 0 : one, eliteWins: !o.endless && o.won && (o.settings.level === 'hard' || o.settings.level === 'last') ? 1 : 0, bestWave: reached, wavesHeld: p.waves, scrapped: p.kills, damage: Math.round(p.damage), endless: o.endless ? 1 : 0, finalScore: reached },
    })),
  };
}
