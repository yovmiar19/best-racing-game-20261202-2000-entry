// SHIBUYA DRIFT — the Shibuya Night Cup: three rounds, one race per
// track, points decide the champion. Points per round: 25-18-15-12 for
// 1st-4th. The cup lives for the session: it starts on the title screen,
// advances when a race ends, and the results screen shows the standings
// after every round. It adds nothing to the driving itself.
export const CUP_POINTS = [25, 18, 15, 12];

export class NightCup {
  constructor() {
    this.active = false;
    this.round = 0; // 0-based index into the track order
    this.trackOrder = ['scramble', 'loopline', 'yokocho'];
    this.points = new Map(); // car name -> points
  }

  /** Start a fresh cup (called from the title screen). */
  start() {
    this.active = true;
    this.round = 0;
    this.points.clear();
  }

  /** The track id for the current round. */
  currentTrack() {
    return this.trackOrder[this.round % this.trackOrder.length];
  }

  /** The track id for the next round (null when the cup is over).
   *  Called after score() has advanced the round, so the next track is
   *  the one at the current round index. */
  nextTrack() {
    return this.round < this.trackOrder.length ? this.trackOrder[this.round] : null;
  }

  /** Score a finished race's results (ranked list with pos + name + spec). */
  score(results) {
    for (const r of results) {
      const pts = CUP_POINTS[r.pos - 1] || 0;
      this.points.set(r.name, (this.points.get(r.name) || 0) + pts);
    }
    this.round++;
  }

  /** The cup leader's name (null before the first round is scored). */
  leader() {
    const rows = this.standings([]);
    return rows.length ? rows[0].name : null;
  }

  /** Standings rows for the results screen, best first. */
  standings(results) {
    const specs = new Map(results.map((r) => [r.name, r.spec]));
    const rows = [...this.points.entries()].map(([name, points]) => ({
      name,
      spec: specs.get(name),
      points,
    }));
    rows.sort((a, b) => b.points - a.points);
    return rows;
  }

  /** The cup block the results screen renders (null when not a cup race). */
  cupBlock(results) {
    if (!this.active) return null;
    return { rows: this.standings(results), round: this.round, total: this.trackOrder.length };
  }

  /** True when every round is done. */
  get done() {
    return this.active && this.round >= this.trackOrder.length;
  }
}
