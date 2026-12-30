// Aurora Curling — heads-up display: scoreboard by end, hammer marker,
// stones left, turn banner, weight meter and commentary line.

import { BACK_X, ENDS, FRICTION, HACK, HOG_X, HOUSE, MAX_POWER, MIN_POWER, TEAMS } from "./config.js";
import { stonesLeft } from "./ai.js";

const $ = (id) => document.getElementById(id);

export function say(msg) { $("commentary").textContent = msg; }

export function weightName(p) {
  const d = (p * p) / (2 * FRICTION);            // stopping distance
  const rel = HACK.x + d;
  if (rel < HOG_X + 40) return "guard weight";
  if (rel < HOUSE.x - 60) return "draw — front house";
  if (rel < HOUSE.x + 60) return "draw — to the button";
  if (rel < BACK_X + 90) return "take-out weight";
  return "hammer weight — careful!";
}

export function refreshHud(state) {
  const head = `<tr><th></th>${Array.from({ length: ENDS }, (_, i) => `<th>END ${i + 1}</th>`).join("")}<th>TOTAL</th></tr>`;
  const row = (t) => {
    const cells = Array.from({ length: ENDS }, (_, i) =>
      `<td>${state.scores[t][i] === undefined ? "·" : state.scores[t][i]}</td>`).join("");
    const total = state.scores[t].reduce((a, b) => a + b, 0);
    return `<tr><td class="team"><span class="dot ${t === "you" ? "red" : "teal"}"></span>` +
      `${TEAMS[t].name}${state.hammer === t ? '<span class="hammer">🔨 hammer</span>' : ""}</td>` +
      `${cells}<td><b>${total}</b></td></tr>`;
  };
  $("scoreTable").innerHTML = head + row("you") + row("ai");
  $("stonesLeft").textContent =
    `Stones left this end — You: ${stonesLeft(state, "you")} · Aurora AI: ${stonesLeft(state, "ai")}` +
    ` · last stone (hammer): ${TEAMS[state.hammer].name}`;
  $("turnBanner").textContent = state.phase === "over" ? "Match complete"
    : state.phase === "sliding" ? `${TEAMS[state.active.team].name} sliding…`
    : state.turn === "you"
      ? `Your stone (${state.stonesPerEnd - stonesLeft(state, "you") + 1} of ${state.stonesPerEnd})`
      : "Aurora AI to throw";
  const pct = (state.power - MIN_POWER) / (MAX_POWER - MIN_POWER) * 100;
  $("weightBar").style.width = pct.toFixed(1) + "%";
  $("weightLabel").textContent = weightName(state.power);
  $("releaseBtn").disabled = !(state.phase === "aim" && state.turn === "you");
  $("curlBtn").textContent = state.spin > 0 ? "Turn: in-turn ↷" : "Turn: out-turn ↶";
  $("sweepBtn").disabled = !(state.phase === "sliding" && state.active && state.active.team === "you");
}

export function showOverlay(title, text) {
  $("overlayTitle").textContent = title;
  $("overlayText").textContent = text;
  $("overlay").style.display = "flex";
}

export function hideOverlay() { $("overlay").style.display = "none"; }
