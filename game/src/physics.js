// Aurora Curling — stone physics: sliding friction, rotation-driven curl
// that grows as the stone slows, elastic stone-on-stone collisions, and
// sweeping that cuts friction and straightens the line. Pure functions
// with no DOM access, so Node can regression-test them headlessly.

import {
  BACK_X, CURL_K, FRICTION, HACK, HOUSE, RINGS, SHEET, STONE_R,
  STOP_SPEED, SWEPT_FRICTION,
} from "./config.js";

// A stone: {x,y,vx,vy,spin,team,moving,dead,trail[]}
// spin > 0 curls toward +y as it slows; spin < 0 toward -y.
function stepStone(s, dt, sweeping) {
  const speed = Math.hypot(s.vx, s.vy);
  if (speed <= STOP_SPEED) { s.vx = s.vy = 0; s.moving = false; return; }
  const ux = s.vx / speed, uy = s.vy / speed;
  // Curl: lateral acceleration perpendicular to travel. It bites
  // hardest late in the slide, which is what makes draws bend in.
  const curlScale = Math.min(1.6, 150 / Math.max(speed, 60));
  const curl = s.spin * CURL_K * curlScale * (sweeping ? 0.35 : 1);
  s.vx += -uy * curl * dt;
  s.vy += ux * curl * dt;
  // Friction opposes travel.
  const decel = (sweeping ? SWEPT_FRICTION : FRICTION) * dt;
  const newSpeed = Math.max(0, Math.hypot(s.vx, s.vy) - decel);
  const k = newSpeed / Math.max(Math.hypot(s.vx, s.vy), 1e-9);
  s.vx *= k; s.vy *= k;
  s.x += s.vx * dt; s.y += s.vy * dt;
  s.angle = (s.angle || 0) + s.spin * dt * 1.4;
  if (Math.hypot(s.vx, s.vy) <= STOP_SPEED) { s.vx = s.vy = 0; s.moving = false; }
}

// Equal-mass elastic collision with a whisper of spin transfer.
function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy), min = STONE_R * 2;
  if (dist === 0 || dist >= min) return 0;
  const nx = dx / dist, ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const along = rvx * nx + rvy * ny;
  if (along >= 0) return 0;
  const restitution = 0.88;
  const impulse = -(1 + restitution) * along / 2;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  b.spin += a.spin * 0.25; a.spin *= 0.7;
  a.moving = Math.hypot(a.vx, a.vy) > STOP_SPEED;
  b.moving = Math.hypot(b.vx, b.vy) > STOP_SPEED;
  a.touched = b.touched = true;
  return Math.abs(along);
}

function inPlay(s) {
  return !s.dead && s.x > SHEET.x0 - 10 && s.x < BACK_X + STONE_R &&
         s.y > SHEET.y0 + STONE_R * 0.4 && s.y < SHEET.y1 - STONE_R * 0.4;
}
function distToButton(s) { return Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y); }
// Stones count only inside the house (touching the 12-foot ring).
function counts(s) { return inPlay(s) && distToButton(s) <= RINGS[0] + STONE_R; }

function scoreEnd(stones) {
  const live = stones.filter(counts).sort((p, q) => distToButton(p) - distToButton(q));
  if (!live.length) return { team: null, points: 0, shot: null };
  const winner = live[0].team;
  const bestOther = live.find(s => s.team !== winner);
  const limit = bestOther ? distToButton(bestOther) : Infinity;
  const points = live.filter(s => s.team === winner && distToButton(s) < limit).length;
  return { team: winner, points, shot: live[0] };
}

// Simulate a delivery without touching the real game (aim preview + AI).
function simulate(stones, angle, power, spin, sweepPlan) {
  const ghost = { x: HACK.x, y: HACK.y, vx: Math.cos(angle) * power,
                  vy: Math.sin(angle) * power, spin, team: "ghost", moving: true };
  const clones = stones.filter(inPlay).map(s => ({ ...s, vx: 0, vy: 0, moving: false }));
  const path = [];
  for (let t = 0; t < 14; t += 1 / 60) {
    const sweeping = sweepPlan ? sweepPlan(ghost, t) : false;
    stepStone(ghost, 1 / 60, sweeping);
    for (const c of clones) { collide(ghost, c); }
    for (const c of clones) if (c.moving) stepStone(c, 1 / 60, false);
    for (let i = 0; i < clones.length; i++)
      for (let j = i + 1; j < clones.length; j++) collide(clones[i], clones[j]);
    if (path.length === 0 || Math.hypot(ghost.x - path[path.length - 1].x,
                                       ghost.y - path[path.length - 1].y) > 14)
      path.push({ x: ghost.x, y: ghost.y });
    if (!ghost.moving && clones.every(c => !c.moving)) break;
    if (!inPlay(ghost) && ghost.x > BACK_X + 60) break;
  }
  return { ghost, clones, path };
}

// Speed needed for a stone released at the hack to stop at distance d
// (constant-deceleration: v = sqrt(2 * a * d)).
function powerForDistance(d) { return Math.sqrt(2 * FRICTION * Math.max(d, 1)); }

export {
  stepStone, collide, inPlay, distToButton, counts, scoreEnd,
  simulate, powerForDistance,
};
