// Aurora Curling — Northern Lights Cup.
// A complete original curling match: 4 ends, 6 stones a side, hammer
// rotation, hog-line rule, sweeping, and an AI that calls take-outs,
// guards and draws. This module owns the match state and turn flow;
// physics, rendering, HUD, input, AI and sound live in their own files.

import {
  DIFFICULTY_NAMES, ENDS, HACK, HOG_X, HOUSE, STONES_PER_END, TEAMS,
} from "./config.js";
import {
  collide, inPlay, powerForDistance, scoreEnd, stepStone,
} from "./physics.js";
import { AI_CALLS, aiPlan, currentShot, stonesLeft } from "./ai.js";
import { ensureAudio, playClack, playSlide, playSweep, toggleSound } from "./audio.js";
import { createRenderer } from "./render.js";
import { hideOverlay, refreshHud as renderHud, say, showOverlay } from "./hud.js";
import { attachInput } from "./input.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const renderer = createRenderer(ctx);
const params = new URLSearchParams(location.search);
const FREEZE = params.has("shot"); // screenshot scenes hold still

let state;
const refreshHud = () => renderHud(state);

function newMatch() {
  state = {
    end: 1, stones: [], thrown: { you: 0, ai: 0 },
    hammer: "you", turn: "ai", phase: "aim",   // non-hammer throws first
    aimAngle: 0, power: powerForDistance(HOUSE.x - HACK.x),
    spin: 1, sweeping: false, active: null, aiSweep: false,
    scores: { you: [], ai: [] },
    difficulty: state ? state.difficulty : 1,
    stonesPerEnd: STONES_PER_END,
    broomPhase: 0, shake: 0, demo: false,
  };
  state.turn = state.hammer === "you" ? "ai" : "you";
  say(state.turn === "you"
    ? "You have the hammer — the AI throws first. Answer every stone."
    : "The AI has the hammer. Build something it has to chase.");
  refreshHud();
  if (state.turn === "ai") setTimeout(aiThrow, 900);
}

// ---------- Delivery ----------
function deliver(team, angle, power, spin) {
  const s = {
    x: HACK.x, y: HACK.y, vx: Math.cos(angle) * power,
    vy: Math.sin(angle) * power, spin, team, moving: true,
    dead: false, touched: false, angle: 0, trail: [],
  };
  state.stones.push(s);
  state.active = s;
  state.thrown[team]++;
  state.phase = "sliding";
  state.sweeping = false;
  playSlide();
  refreshHud();
}

function playerRelease() {
  if (state.phase !== "aim" || state.turn !== "you") return;
  deliver("you", state.aimAngle, state.power, state.spin);
  say("Away she goes — hold SPACE or the SWEEP button to hurry it along.");
}

function aiThrow() {
  if (state.phase !== "aim" || state.turn !== "ai") return;
  const p = aiPlan(state);
  say(AI_CALLS[p.plan]);
  deliver("ai", p.angle, p.power, p.spin);
  state.aiSweep = p.plan !== "take-out"; // the AI sweeps its own draws
}

// ---------- Turn / end flow ----------
function settleShot() {
  // Hog-line rule: a delivered stone that never crossed the far hog
  // line and touched nothing comes off.
  const s = state.active;
  if (s && !s.touched && s.x < HOG_X && inPlay(s)) {
    s.dead = true;
    say("Hogged! It never crossed the hog line, so it comes off.");
  }
  for (const st of state.stones) if (!inPlay(st)) st.dead = true;
  state.active = null;
  state.sweeping = false;

  const done = stonesLeft(state, "you") === 0 && stonesLeft(state, "ai") === 0;
  if (done) return finishEnd();
  state.turn = state.turn === "you" ? "ai" : "you";
  if (stonesLeft(state, state.turn) === 0)
    state.turn = state.turn === "you" ? "ai" : "you";
  state.phase = "aim";
  const shot = currentShot(state);
  if (state.turn === "you") {
    say(shot ? (shot.team === "you"
        ? "You're sitting shot. Protect it — or add another."
        : "The AI sits shot. Take it out, or draw around it.")
      : "House is empty. The button is yours for the taking.");
  }
  refreshHud();
  if (state.turn === "ai") setTimeout(aiThrow, 950);
}

function finishEnd() {
  const r = scoreEnd(state.stones);
  state.scores.you.push(r.team === "you" ? r.points : 0);
  state.scores.ai.push(r.team === "ai" ? r.points : 0);
  const total = (t) => state.scores[t].reduce((a, b) => a + b, 0);
  if (state.end >= ENDS) {
    state.phase = "over";
    const y = total("you"), a = total("ai");
    showOverlay(y > a ? "🏆 You take the Cup!" : y < a ? "The Aurora AI wins" : "Honours even",
      `Final score — You ${y} · Aurora AI ${a}. ` +
      (y > a ? "Ice-cold nerve under the northern lights."
             : "Run it back: guards early, hammer late."));
    say(`Match over. You ${y} — ${a} Aurora AI.`);
    refreshHud();
    return;
  }
  // Scoring team gives up the hammer; a blank end keeps it.
  if (r.team) state.hammer = r.team === "you" ? "ai" : "you";
  say(r.team
    ? `End ${state.end}: ${TEAMS[r.team].name} score${r.team === "you" ? "" : "s"} ${r.points}. ` +
      `${state.hammer === "you" ? "You hold" : "The AI holds"} the hammer next end.`
    : `End ${state.end} is blank — hammer stays with ${state.hammer === "you" ? "you" : "the AI"}.`);
  state.end++;
  state.stones = [];
  state.thrown = { you: 0, ai: 0 };
  state.turn = state.hammer === "you" ? "ai" : "you";
  state.phase = "aim";
  refreshHud();
  if (state.turn === "ai") setTimeout(aiThrow, 1400);
}

// ---------- Frame loop: physics substeps, then draw ----------
let lastT = performance.now(), sweepSoundT = 0;
function frame(now) {
  const dt = Math.min(0.033, (now - lastT) / 1000); lastT = now;
  if (!FREEZE && state.phase === "sliding") {
    const sub = 3;
    for (let i = 0; i < sub; i++) {
      const h = dt / sub;
      const aiSweeping = state.active && state.active.team === "ai" && state.aiSweep &&
        Math.hypot(state.active.vx, state.active.vy) < 150;
      for (const s of state.stones) {
        if (!s.moving || s.dead) continue;
        const sweeping = s === state.active && (state.sweeping || aiSweeping);
        stepStone(s, h, sweeping);
        if (s === state.active) {
          s.trail.push({ x: s.x, y: s.y });
          if (s.trail.length > 90) s.trail.shift();
        }
      }
      for (let a = 0; a < state.stones.length; a++)
        for (let b = a + 1; b < state.stones.length; b++) {
          const hit = collide(state.stones[a], state.stones[b]);
          if (hit > 26) { playClack(hit); state.shake = Math.min(5, hit / 40); }
        }
    }
    if (state.sweeping && now - sweepSoundT > 170) { playSweep(); sweepSoundT = now; }
    if (state.stones.every((s) => !s.moving)) settleShot();
  }
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    state.shake *= 0.82;
  }
  renderer.drawSheet(state);
  for (const s of state.stones) if (!s.dead) renderer.drawStone(s);
  renderer.drawAim(state);
  renderer.drawSweeping(state);
  ctx.restore();
  requestAnimationFrame(frame);
}

// ---------- Screenshot scenes (?shot=cover|sweep|aim|final) ----------
// Real game states rendered by the game's own code, held still so the
// maker can capture screenshots/ from a browser. Not a game mode.
function demoStone(team, x, y, trailFrom) {
  const trail = [];
  if (trailFrom) {
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      trail.push({
        x: trailFrom.x + (x - trailFrom.x) * t,
        y: trailFrom.y + (y - trailFrom.y) * t + Math.sin(t * Math.PI) * 26,
      });
    }
  }
  return {
    x, y, vx: 0, vy: 0, spin: 1, team, moving: false,
    dead: false, touched: true, angle: x * 0.01, trail,
  };
}

function demoState(kind) {
  newMatch();
  state.demo = true;
  if (kind === "cover") {
    state.end = 2; state.scores = { you: [2], ai: [0] };
    state.hammer = "you"; state.turn = "you"; state.phase = "aim";
    state.thrown = { you: 3, ai: 4 };
    state.stones = [
      demoStone("ai", 768, 248, { x: 420, y: 330 }),
      demoStone("you", 906, 284, { x: 430, y: 360 }),
      demoStone("ai", 948, 332, { x: 460, y: 250 }),
      demoStone("you", 878, 348, { x: 450, y: 270 }),
      demoStone("ai", 852, 296, { x: 440, y: 380 }),
    ];
    state.aimAngle = -0.045;
    state.power = powerForDistance(HOUSE.x - HACK.x) * 1.04;
    say("End 2: you're sitting shot behind their guard. Draw around it — or take it out.");
  } else if (kind === "sweep") {
    state.end = 3; state.scores = { you: [2, 0], ai: [0, 1] };
    state.hammer = "ai"; state.turn = "you"; state.phase = "sliding";
    state.thrown = { you: 4, ai: 4 };
    const active = demoStone("you", 636, 318, { x: 210, y: 372 });
    active.vx = 190; active.vy = -14; active.moving = true;
    state.stones = [
      demoStone("ai", 900, 292, { x: 470, y: 350 }),
      demoStone("you", 946, 344, { x: 480, y: 260 }),
      demoStone("ai", 784, 356, { x: 430, y: 300 }),
      active,
    ];
    state.active = active;
    state.sweeping = true;
    state.broomPhase = 1.2;
    say("Sweeping hard — the brooms polish the ice, the stone runs farther and straighter.");
  } else if (kind === "aim") {
    state.end = 1; state.scores = { you: [], ai: [] };
    state.hammer = "you"; state.turn = "you"; state.phase = "aim";
    state.thrown = { you: 0, ai: 1 };
    state.stones = [demoStone("ai", 922, 306, { x: 440, y: 366 })];
    state.aimAngle = 0.055; state.spin = -1;
    state.power = powerForDistance(HOUSE.x - HACK.x) * 1.18;
    say("Take-out weight: the dashed line is a true simulation, curl and collision included.");
  } else if (kind === "final") {
    state.end = 4; state.scores = { you: [2, 0, 1, 2], ai: [0, 1, 0, 0] };
    state.hammer = "ai"; state.turn = "you"; state.phase = "over";
    state.thrown = { you: 6, ai: 6 };
    state.stones = [
      demoStone("you", 912, 296, { x: 450, y: 360 }),
      demoStone("you", 940, 330, { x: 460, y: 255 }),
      demoStone("ai", 884, 344, { x: 440, y: 275 }),
      demoStone("ai", 966, 282, { x: 470, y: 370 }),
    ];
    showOverlay("🏆 You take the Cup!",
      "Final score — You 5 · Aurora AI 1. Ice-cold nerve under the northern lights.");
    say("Match over. You 5 — 1 Aurora AI.");
  }
  refreshHud();
}

// ---------- Wire up ----------
attachInput(canvas, { getState: () => state, playerRelease, refreshHud });
const $ = (id) => document.getElementById(id);
$("newMatchBtn").addEventListener("click", () => { hideOverlay(); newMatch(); });
$("overlayBtn").addEventListener("click", () => { hideOverlay(); newMatch(); });
$("soundBtn").addEventListener("click", (e) => {
  e.target.textContent = "Sound: " + (toggleSound() ? "on" : "off");
});
$("difficultyBtn").addEventListener("click", (e) => {
  state.difficulty = (state.difficulty + 1) % 3;
  e.target.textContent = "AI: " + DIFFICULTY_NAMES[state.difficulty];
});

if (FREEZE) demoState(params.get("shot") || "cover");
else newMatch();
requestAnimationFrame(frame);
