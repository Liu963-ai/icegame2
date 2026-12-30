// Aurora Curling — keyboard and mouse input.
// Mouse aims, wheel / arrow keys set the weight, Q/E pick the turn,
// Space releases the stone and then sweeps while held.

import { H, HACK, MAX_POWER, MIN_POWER, W } from "./config.js";
import { ensureAudio } from "./audio.js";

export function attachInput(canvas, game) {
  const { getState, playerRelease, refreshHud } = game;
  const $ = (id) => document.getElementById(id);

  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }

  canvas.addEventListener("mousemove", (e) => {
    const state = getState();
    if (state.phase !== "aim" || state.turn !== "you") return;
    const p = canvasPos(e);
    if (p.x > HACK.x + 30)
      state.aimAngle = Math.max(-0.22, Math.min(0.22, Math.atan2(p.y - HACK.y, p.x - HACK.x)));
  });

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const state = getState();
    if (state.phase !== "aim" || state.turn !== "you") return;
    state.power = Math.max(MIN_POWER, Math.min(MAX_POWER, state.power - Math.sign(e.deltaY) * 7));
    refreshHud();
  }, { passive: false });

  canvas.addEventListener("mousedown", () => {
    ensureAudio();
    const state = getState();
    if (state.phase === "sliding" && state.active && state.active.team === "you")
      state.sweeping = true;
  });
  window.addEventListener("mouseup", () => { getState().sweeping = false; });

  window.addEventListener("keydown", (e) => {
    ensureAudio();
    const state = getState();
    const k = e.key.toLowerCase();
    if (k === " ") {
      e.preventDefault();
      if (state.phase === "aim" && state.turn === "you") playerRelease();
      else if (state.phase === "sliding" && state.active && state.active.team === "you")
        state.sweeping = true;
    }
    if (state.phase !== "aim" || state.turn !== "you") return;
    if (k === "arrowup") state.power = Math.min(MAX_POWER, state.power + 6);
    if (k === "arrowdown") state.power = Math.max(MIN_POWER, state.power - 6);
    if (k === "arrowleft") state.aimAngle = Math.max(-0.22, state.aimAngle - 0.0035);
    if (k === "arrowright") state.aimAngle = Math.min(0.22, state.aimAngle + 0.0035);
    if (k === "q") state.spin = -1;
    if (k === "e") state.spin = 1;
    refreshHud();
  });
  window.addEventListener("keyup", (e) => { if (e.key === " ") getState().sweeping = false; });

  $("releaseBtn").addEventListener("click", () => { ensureAudio(); playerRelease(); });
  $("curlBtn").addEventListener("click", () => {
    const state = getState();
    state.spin *= -1; refreshHud();
  });
  $("sweepBtn").addEventListener("mousedown", () => { getState().sweeping = true; });
  $("sweepBtn").addEventListener("mouseup", () => { getState().sweeping = false; });
  $("sweepBtn").addEventListener("mouseleave", () => { getState().sweeping = false; });
}
