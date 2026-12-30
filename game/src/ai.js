// Aurora Curling — the Aurora AI opponent. It reads the house each turn:
// take out your shot stone, guard its own, or draw toward the button,
// with human-scale aim and weight error set by the difficulty rung.

import { CENTRE_Y, HACK, HOG_X, HOUSE, MAX_POWER } from "./config.js";
import { counts, distToButton, powerForDistance } from "./physics.js";

export function stonesLeft(state, team) {
  return state.stonesPerEnd - state.thrown[team];
}

export function currentShot(state) {
  const live = state.stones.filter(counts)
    .sort((p, q) => distToButton(p) - distToButton(q));
  return live[0] || null;
}

// Plan one AI delivery: returns { angle, power, spin, plan }.
export function aiPlan(state) {
  const err = [0.030, 0.016, 0.007][state.difficulty];   // aim error, rad
  const wErr = [0.055, 0.032, 0.015][state.difficulty];  // weight error
  const shot = currentShot(state);
  const lastStone = stonesLeft(state, "ai") === 1;
  let target, power, plan;
  if (shot && shot.team === "you" && (lastStone || Math.random() < 0.75)) {
    target = shot; plan = "take-out";
    power = powerForDistance(Math.hypot(shot.x - HACK.x, shot.y - HACK.y)) * 1.22;
  } else if (shot && shot.team === "ai" && !lastStone && Math.random() < 0.6) {
    target = { x: HOG_X + 70, y: HOUSE.y + (shot.y > HOUSE.y ? -52 : 52) };
    plan = "guard";
    power = powerForDistance(Math.hypot(target.x - HACK.x, target.y - HACK.y));
  } else {
    target = { x: HOUSE.x + (Math.random() * 36 - 18), y: HOUSE.y + (Math.random() * 56 - 28) };
    plan = "draw";
    power = powerForDistance(Math.hypot(target.x - HACK.x, target.y - HACK.y));
  }
  const spin = target.y >= CENTRE_Y ? 1 : -1;
  // Aim off-line so the curl bends the stone back onto the target.
  let angle = Math.atan2(target.y - HACK.y, target.x - HACK.x)
            - spin * (plan === "take-out" ? 0.05 : 0.10);
  angle += (Math.random() * 2 - 1) * err;
  power *= 1 + (Math.random() * 2 - 1) * wErr;
  return { angle, power: Math.min(power, MAX_POWER), spin, plan };
}

export const AI_CALLS = {
  "take-out": "The AI calls the take-out…",
  guard: "The AI lays a guard…",
  draw: "The AI draws toward the button…",
};
