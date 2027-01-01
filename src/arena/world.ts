// Pure game engine for the free-roaming "Arena" mode (slither-style).
// No React here: the UI drives it through step() and reads snapshot().

export type Vec = { x: number; y: number };

export interface Style {
  body: string;
  head: string;
  eye: string;
}

export interface Snake {
  id: string;
  name: string;
  style: Style;
  isBot: boolean;
  isBoss: boolean;
  alive: boolean;
  head: Vec;
  angle: number;
  targetAngle: number;
  path: Vec[]; // dense head-first trail used to place body segments
  body: Vec[]; // body[0] is the head
  mass: number; // grows when eating, shrinks when boosting
  boosting: boolean;
  kills: number;
  aiTimer: number;
  boostAcc: number;
  respawnTimer: number;
}

export interface Orb {
  id: number;
  x: number;
  y: number;
  value: number;
  color: string;
  kind: 'food' | 'coin'; // coins are drops from snakes and boost pellets
}

export interface FeedItem {
  id: number;
  text: string;
  kind: 'kill' | 'death' | 'boss';
}

export interface LeaderEntry {
  id: string;
  name: string;
  mass: number;
  isPlayer: boolean;
  isBoss: boolean;
}

export interface RunStats {
  orbsEaten: number;
  bossKills: number;
  boostSeconds: number;
}

export interface ArenaOptions {
  orbMult?: number; // multiplier on orb length gain
  bossIntervalSec?: number; // seconds between boss spawns
  boostCostMult?: number; // multiplier on boost mass cost
  botCount?: number;
  turnMult?: number; // player steering speed (sensitivity setting)
}

export type FxEvent = 'eat' | 'boost' | 'kill' | 'death' | 'boss' | 'reward';

export interface ArenaSnapshot {
  time: number;
  over: boolean;
  paused: boolean;
  player: Snake;
  snakes: Snake[]; // alive snakes only (includes the player when alive)
  orbs: Orb[];
  leaderboard: LeaderEntry[];
  feed: FeedItem[];
  killer: string | null;
  kills: number;
  length: number;
  bossAlive: boolean;
  stats: RunStats;
}

export const WORLD_SIZE = 3000;
export const SEG = 11; // distance between body segments (world units)
export const START_MASS = 10;
const BASE_SPEED = 120;
const BOOST_SPEED = 210;
const BOSS_SPEED_MULT = 0.85;
const TURN_RATE = 3.8; // radians per second
const MIN_BOOST_MASS = 6; // boost works from the starting length, but never below this
const BOOST_DROP_EVERY = 0.5; // seconds between boost-pellet drops (1 mass per drop)
const BOSS_MASS = 180;
const ORB_TARGET = 420;
const ORB_MAX = 1200;
const RESPAWN_DELAY = 3;
const WALL_MARGIN = 220;

export const BOT_NAMES = [
  'Viper', 'Nova', 'Blitz', 'Cobra', 'Ghost', 'Pixel', 'Rogue',
  'Luna', 'Tank', 'Echo', 'Zed', 'Frost', 'Sable', 'Jet',
];

export const BOT_STYLES: Style[] = [
  { body: '#E74C3C', head: '#C0392B', eye: '#FFD700' },
  { body: '#3498DB', head: '#2980B9', eye: '#FFFFFF' },
  { body: '#9B59B6', head: '#8E44AD', eye: '#00CEC9' },
  { body: '#F1C40F', head: '#F39C12', eye: '#000000' },
  { body: '#1ABC9C', head: '#16A085', eye: '#FFFFFF' },
  { body: '#E67E22', head: '#D35400', eye: '#FFFFFF' },
  { body: '#FF6B81', head: '#E84366', eye: '#FFFFFF' },
  { body: '#7BED9F', head: '#2ED573', eye: '#000000' },
];

const BOSS_STYLE: Style = { body: '#8E2DE2', head: '#4A00E0', eye: '#FF4757' };

export const ORB_COLORS = [
  '#FF4757', '#FFD700', '#00CEC9', '#A29BFE',
  '#FF9FF3', '#55EFC4', '#FDCB6E', '#74B9FF',
];

// ---------- helpers ----------

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
const angleTo = (from: Vec, to: Vec) => Math.atan2(to.y - from.y, to.x - from.x);

export function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/** Visual + collision radius of a snake, grows slowly with mass. Bosses are chunkier. */
export function radiusOf(mass: number, isBoss = false): number {
  return 9 + Math.min(9, Math.sqrt(mass) * 0.9) + (isBoss ? 6 : 0);
}

/** Places `count` body points, SEG apart, walking back along the trail. */
function bodySegments(head: Vec, path: Vec[], count: number): Vec[] {
  const out: Vec[] = [{ ...head }];
  let prev: Vec = head;
  let acc = 0;
  for (let j = 0; j < path.length && out.length < count; j++) {
    const p = path[j];
    let d = dist(prev, p);
    while (out.length < count && acc + d >= SEG && d > 0) {
      const t = (SEG - acc) / d;
      const q = { x: prev.x + (p.x - prev.x) * t, y: prev.y + (p.y - prev.y) * t };
      out.push(q);
      prev = q;
      d = dist(q, p);
      acc = 0;
    }
    acc += d;
    prev = p;
  }
  while (out.length < count) out.push({ ...out[out.length - 1] });
  return out;
}

// ---------- engine ----------

export class ArenaWorld {
  snakes: Snake[] = [];
  player: Snake;
  orbs: Orb[] = [];
  feed: FeedItem[] = [];
  time = 0;
  over = false;
  paused = false;
  killer: string | null = null;
  stats: RunStats = { orbsEaten: 0, bossKills: 0, boostSeconds: 0 };

  private opts: Required<ArenaOptions>;
  private fx: FxEvent[] = [];
  private nextId = 1;
  private feedId = 1;
  private nextBossAt: number;
  private bossCount = 0;
  private wasBoosting = false;

  constructor(playerStyle: Style, playerName: string, options: ArenaOptions = {}) {
    this.opts = {
      orbMult: 1,
      bossIntervalSec: 90,
      boostCostMult: 1,
      botCount: 10,
      turnMult: 1,
      ...options,
    };
    this.nextBossAt = this.opts.bossIntervalSec;
    this.player = this.makeSnake('player', playerName, playerStyle, false);
    this.snakes.push(this.player);
    for (let i = 0; i < this.opts.botCount; i++) {
      this.snakes.push(
        this.makeSnake(
          `bot-${i}`,
          BOT_NAMES[i % BOT_NAMES.length],
          BOT_STYLES[i % BOT_STYLES.length],
          true
        )
      );
    }
    while (this.orbs.length < ORB_TARGET) {
      this.orbs.push(this.makeOrb(rnd(0, WORLD_SIZE), rnd(0, WORLD_SIZE), 1));
    }
  }

  // ----- public API used by the UI -----

  setTarget(angle: number) {
    if (this.player.alive) this.player.targetAngle = angle;
  }

  setBoost(on: boolean) {
    this.player.boosting = on;
  }

  togglePause() {
    if (!this.over) this.paused = !this.paused;
  }

  /** Returns and clears the sound/haptic events raised since the last call. */
  drainFx(): FxEvent[] {
    const out = this.fx;
    this.fx = [];
    return out;
  }

  step(rawDt: number) {
    if (this.over || this.paused) return;
    const dt = Math.min(Math.max(rawDt, 0), 0.1);
    this.time += dt;

    this.maybeSpawnBoss();
    this.replenishOrbs();

    for (const s of this.snakes) {
      if (!s.alive) {
        if (s.isBot && !s.isBoss) {
          s.respawnTimer -= dt;
          if (s.respawnTimer <= 0) this.respawn(s);
        }
        continue;
      }
      if (s.isBot) this.think(s, dt);
      this.move(s, dt);
    }

    // Boost sound and stats, edge-triggered so it plays once per press.
    if (this.player.alive) {
      const boosting = this.player.boosting && this.player.mass > MIN_BOOST_MASS;
      if (boosting) this.stats.boostSeconds += dt;
      if (boosting && !this.wasBoosting) this.fx.push('boost');
      this.wasBoosting = boosting;
    }

    for (const s of this.snakes) {
      if (s.alive) s.body = bodySegments(s.head, s.path, Math.max(3, Math.floor(s.mass)));
    }

    this.eatOrbs();
    this.resolveCollisions();
  }

  snapshot(): ArenaSnapshot {
    const alive = this.snakes.filter((s) => s.alive);
    const leaderboard = [...alive]
      .sort((a, b) => b.mass - a.mass)
      .slice(0, 8)
      .map((s) => ({
        id: s.id,
        name: s.name,
        mass: Math.floor(s.mass),
        isPlayer: s === this.player,
        isBoss: s.isBoss,
      }));
    return {
      time: this.time,
      over: this.over,
      paused: this.paused,
      player: { ...this.player },
      snakes: alive.map((s) => ({ ...s })),
      orbs: this.orbs.slice(),
      leaderboard,
      feed: this.feed,
      killer: this.killer,
      kills: this.player.kills,
      length: Math.floor(this.player.mass),
      bossAlive: alive.some((s) => s.isBoss),
      stats: { ...this.stats },
    };
  }

  // ----- setup -----

  private makeOrb(x: number, y: number, value: number, kind: Orb['kind'] = 'food'): Orb {
    return {
      id: this.nextId++,
      x,
      y,
      value,
      color: ORB_COLORS[Math.floor(Math.random() * ORB_COLORS.length)],
      kind,
    };
  }

  private spawnPoint(): Vec {
    // Try a few spots and keep the one farthest from living snakes.
    let best: Vec = { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
    let bestD = -1;
    for (let i = 0; i < 12; i++) {
      const p = { x: rnd(300, WORLD_SIZE - 300), y: rnd(300, WORLD_SIZE - 300) };
      let minD = Infinity;
      for (const s of this.snakes) {
        if (s.alive) minD = Math.min(minD, dist(p, s.head));
      }
      if (minD > bestD) {
        bestD = minD;
        best = p;
      }
    }
    return best;
  }

  private makeSnake(id: string, name: string, style: Style, isBot: boolean, mass = START_MASS): Snake {
    const head = this.spawnPoint();
    const angle = rnd(0, Math.PI * 2);
    return {
      id,
      name,
      style,
      isBot,
      isBoss: false,
      alive: true,
      head,
      angle,
      targetAngle: angle,
      path: [{ ...head }],
      body: [{ ...head }],
      mass,
      boosting: false,
      kills: 0,
      aiTimer: 0,
      boostAcc: 0,
      respawnTimer: 0,
    };
  }

  private respawn(s: Snake) {
    const fresh = this.makeSnake(s.id, s.name, s.style, s.isBot);
    Object.assign(s, fresh, { kills: 0 });
  }

  private maybeSpawnBoss() {
    if (this.time < this.nextBossAt) return;
    if (this.snakes.some((s) => s.isBoss && s.alive)) return;
    this.nextBossAt = this.time + this.opts.bossIntervalSec;

    const boss = this.makeSnake(
      `boss-${++this.bossCount}`,
      'BOSS',
      BOSS_STYLE,
      true,
      BOSS_MASS
    );
    boss.isBoss = true;
    // Reuse the old boss object if there is one, so the list doesn't grow forever.
    const idx = this.snakes.findIndex((s) => s.isBoss);
    if (idx >= 0) this.snakes[idx] = boss;
    else this.snakes.push(boss);

    this.pushFeed('A boss snake has appeared!', 'boss');
    this.fx.push('boss');
  }

  private replenishOrbs() {
    let added = 0;
    while (this.orbs.length < ORB_TARGET && added < 10) {
      this.orbs.push(this.makeOrb(rnd(0, WORLD_SIZE), rnd(0, WORLD_SIZE), 1));
      added++;
    }
  }

  // ----- movement & interaction -----

  private move(s: Snake, dt: number) {
    const boosting = s.boosting && s.mass > MIN_BOOST_MASS;
    const turnMult = s === this.player ? this.opts.turnMult : 1;
    const speedMult = s.isBoss ? BOSS_SPEED_MULT : 1;

    const diff = normalizeAngle(s.targetAngle - s.angle);
    const maxTurn = TURN_RATE * dt * turnMult * (boosting ? 0.7 : 1);
    s.angle = normalizeAngle(s.angle + Math.max(-maxTurn, Math.min(maxTurn, diff)));

    const speed = (boosting ? BOOST_SPEED : BASE_SPEED) * speedMult;
    s.head = {
      x: s.head.x + Math.cos(s.angle) * speed * dt,
      y: s.head.y + Math.sin(s.angle) * speed * dt,
    };

    if (boosting) {
      s.boostAcc += dt;
      if (s.boostAcc >= BOOST_DROP_EVERY) {
        s.boostAcc = 0;
        s.mass -= this.opts.boostCostMult;
        const tail = s.body[s.body.length - 1] ?? s.head;
        this.orbs.push(this.makeOrb(tail.x + rnd(-4, 4), tail.y + rnd(-4, 4), 0.8, 'coin'));
      }
    }

    const last = s.path[0];
    if (!last || dist(last, s.head) >= 2) s.path.unshift({ ...s.head });
    else s.path[0] = { ...s.head };
    const maxPts = Math.ceil((s.mass * SEG) / 2) + 30;
    if (s.path.length > maxPts) s.path.length = maxPts;
  }

  private eatOrbs() {
    const rest: Orb[] = [];
    for (const o of this.orbs) {
      let taken = false;
      for (const s of this.snakes) {
        if (!s.alive) continue;
        if (dist(s.head, o) < radiusOf(s.mass, s.isBoss) + 4) {
          s.mass += o.value * this.opts.orbMult;
          if (s === this.player) {
            this.stats.orbsEaten++;
            this.fx.push('eat');
          }
          taken = true;
          break;
        }
      }
      if (!taken) rest.push(o);
    }
    this.orbs = rest;
  }

  private resolveCollisions() {
    type Death = { s: Snake; by: Snake | null; reason: 'wall' | 'body' };
    const deaths: Death[] = [];
    const alive = this.snakes.filter((s) => s.alive);

    for (const a of alive) {
      const h = a.head;
      if (h.x < 0 || h.x > WORLD_SIZE || h.y < 0 || h.y > WORLD_SIZE) {
        deaths.push({ s: a, by: null, reason: 'wall' });
        continue;
      }
      let hitter: Snake | null = null;
      let hit = false;
      for (const b of alive) {
        if (b === a) continue;
        const limit = (radiusOf(a.mass, a.isBoss) + radiusOf(b.mass, b.isBoss)) * 0.6;
        for (const p of b.body) {
          if (dist(h, p) < limit) {
            hit = true;
            hitter = b;
            break;
          }
        }
        if (hit) break;
      }
      if (hit) deaths.push({ s: a, by: hitter, reason: 'body' });
    }

    const dying = new Set(deaths.map((d) => d.s));
    for (const d of deaths) {
      const killerAlive = d.by !== null && !dying.has(d.by);
      if (d.by && killerAlive) d.by.kills++;
      this.kill(d.s, d.by, d.reason, d.by !== null && dying.has(d.by));
    }

    if (this.orbs.length > ORB_MAX) this.orbs.splice(0, this.orbs.length - ORB_MAX);
  }

  private kill(s: Snake, by: Snake | null, reason: 'wall' | 'body', mutual: boolean) {
    s.alive = false;
    s.boosting = false;

    // Drop the snake's mass as food along its body. Bosses drop a big feast.
    const drops = Math.max(3, Math.ceil(s.body.length / 2));
    const each = Math.max(1, s.mass / drops);
    for (let i = 0; i < s.body.length; i += 2) {
      const p = s.body[i];
      this.orbs.push(this.makeOrb(p.x + rnd(-6, 6), p.y + rnd(-6, 6), each, 'coin'));
    }

    if (s.isBoss) {
      if (by === this.player) {
        this.stats.bossKills++;
        this.fx.push('reward');
      }
      this.pushFeed(`BOSS defeated${by ? ` by ${by.name}` : ''}!`, 'boss');
      return;
    }

    let text: string;
    if (reason === 'wall') text = `${s.name} hit the wall`;
    else if (by && mutual) text = `${s.name} and ${by.name} collided`;
    else if (by) text = `${by.name} ate ${s.name}`;
    else text = `${s.name} crashed`;

    this.pushFeed(text, by ? 'kill' : 'death');

    if (by === this.player) this.fx.push('kill');

    if (s === this.player) {
      this.over = true;
      this.killer = reason === 'wall' ? 'the wall' : by ? by.name : 'a snake';
      this.fx.push('death');
    } else {
      s.respawnTimer = RESPAWN_DELAY;
    }
  }

  private pushFeed(text: string, kind: FeedItem['kind']) {
    this.feed = [{ id: this.feedId++, text, kind }, ...this.feed].slice(0, 4);
  }

  // ----- bot AI -----

  private think(s: Snake, dt: number) {
    // Bosses have a simpler brain: stay inside the map, chase the player when close.
    if (s.isBoss) {
      this.thinkBoss(s, dt);
      return;
    }

    // 1) Never run into a body ahead of us.
    const threat = this.findThreat(s);
    if (threat) {
      s.targetAngle = angleTo(threat, s.head);
      s.boosting = false;
      return;
    }

    // 2) Steer back toward the middle when near the border.
    const m = WALL_MARGIN;
    if (s.head.x < m || s.head.x > WORLD_SIZE - m || s.head.y < m || s.head.y > WORLD_SIZE - m) {
      s.targetAngle = angleTo(s.head, { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 });
      s.boosting = false;
      return;
    }

    // 3) Re-decide every few hundred ms (feels less robotic than per-frame).
    s.aiTimer -= dt;
    if (s.aiTimer > 0) return;
    s.aiTimer = rnd(0.3, 0.8);

    // 4) Hunt a smaller snake nearby.
    const prey = this.nearestSnake(s, 450, (o) => o.mass < s.mass * 0.85);
    if (prey && Math.random() < 0.75) {
      const d = dist(s.head, prey.head);
      s.targetAngle = angleTo(s.head, prey.head);
      s.boosting = s.mass > 25 && d < 220 && Math.random() < 0.6;
      return;
    }

    // 5) Otherwise go for the nearest food.
    let bestOrb: Orb | null = null;
    let bestD = 350;
    for (const o of this.orbs) {
      const d = dist(s.head, o);
      if (d < bestD) {
        bestD = d;
        bestOrb = o;
      }
    }
    if (bestOrb) {
      s.targetAngle = angleTo(s.head, bestOrb);
      s.boosting = false;
      return;
    }

    // 6) Wander.
    s.targetAngle = s.angle + rnd(-1.2, 1.2);
    s.boosting = false;
  }

  private thinkBoss(s: Snake, dt: number) {
    s.boosting = false;
    const m = WALL_MARGIN;
    if (s.head.x < m || s.head.x > WORLD_SIZE - m || s.head.y < m || s.head.y > WORLD_SIZE - m) {
      s.targetAngle = angleTo(s.head, { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 });
      return;
    }
    s.aiTimer -= dt;
    if (s.aiTimer > 0) return;
    s.aiTimer = rnd(1, 2);
    if (this.player.alive && dist(s.head, this.player.head) < 900) {
      s.targetAngle = angleTo(s.head, this.player.head);
    } else {
      s.targetAngle = s.angle + rnd(-1.5, 1.5);
    }
  }

  private findThreat(s: Snake): Vec | null {
    const fx = Math.cos(s.angle);
    const fy = Math.sin(s.angle);
    for (const b of this.snakes) {
      if (!b.alive || b === s) continue;
      for (let i = 0; i < b.body.length; i += 2) {
        const p = b.body[i];
        const dx = p.x - s.head.x;
        const dy = p.y - s.head.y;
        const d = Math.hypot(dx, dy);
        if (d < 90 && dx * fx + dy * fy > 0) return p;
      }
    }
    return null;
  }

  private nearestSnake(
    s: Snake,
    range: number,
    filter: (o: Snake) => boolean
  ): Snake | null {
    let best: Snake | null = null;
    let bestD = range;
    for (const o of this.snakes) {
      if (!o.alive || o === s || o.isBoss || !filter(o)) continue;
      const d = dist(s.head, o.head);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  }
}
