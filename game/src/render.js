// Aurora Curling — canvas rendering: pebbled ice sheet seen from above,
// house rings, granite stones with rotating handles and brush trails,
// the dashed aim prediction, and the two-broom sweeping animation.

import {
  BACK_X, CENTRE_Y, ENDS, H, HACK, HOG_X, HOUSE, RINGS, SHEET,
  STONE_R, TEAMS, W,
} from "./config.js";
import { simulate } from "./physics.js";
import { currentShot } from "./ai.js";

// Deterministic pebble texture so every load (and screenshot) matches.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const rand = seededRandom(20261228);
const pebbles = [];
for (let i = 0; i < 900; i++) pebbles.push({
  x: SHEET.x0 + rand() * (SHEET.x1 - SHEET.x0),
  y: SHEET.y0 + rand() * (SHEET.y1 - SHEET.y0),
  r: rand() * 1.6 + 0.4, a: rand() * 0.10 + 0.03,
});

export function createRenderer(ctx) {
  function line(x0, y0, x1, y1) {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }

  function drawSheet(state) {
    // Wooden boards around the ice
    ctx.fillStyle = "#5b3a22"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#6e4729";
    for (let x = 0; x < W; x += 64) ctx.fillRect(x, 0, 3, H);
    const ice = ctx.createLinearGradient(0, SHEET.y0, 0, SHEET.y1);
    ice.addColorStop(0, "#dff2ff"); ice.addColorStop(0.5, "#eef9ff"); ice.addColorStop(1, "#d7ecfd");
    ctx.fillStyle = ice;
    ctx.beginPath(); ctx.roundRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0, 14);
    ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.roundRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0, 14);
    ctx.clip();
    // Pebble texture + swept sheen lane down the centre
    for (const p of pebbles) {
      ctx.fillStyle = `rgba(90,140,190,${p.a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,0.20)";
    ctx.fillRect(SHEET.x0, CENTRE_Y - 46, SHEET.x1 - SHEET.x0, 92);
    // House rings: 12ft blue, 8ft white, 4ft red, button
    const ringColors = ["#2563eb", "#f8fafc", "#dc2626", "#f8fafc"];
    RINGS.forEach((r, i) => {
      ctx.fillStyle = ringColors[i];
      ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(15,40,80,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();
    });
    // Centre, tee, hog and back lines
    ctx.strokeStyle = "rgba(30,80,150,0.55)"; ctx.lineWidth = 2;
    line(SHEET.x0, CENTRE_Y, SHEET.x1, CENTRE_Y);
    line(HOUSE.x, SHEET.y0, HOUSE.x, SHEET.y1);
    ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 5;
    line(HOG_X, SHEET.y0, HOG_X, SHEET.y1);
    ctx.strokeStyle = "rgba(30,80,150,0.8)"; ctx.lineWidth = 3;
    line(BACK_X, SHEET.y0, BACK_X, SHEET.y1);
    // Hack and labels
    ctx.fillStyle = "#334155";
    ctx.beginPath(); ctx.roundRect(HACK.x - 26, CENTRE_Y - 30, 10, 60, 4); ctx.fill();
    ctx.fillStyle = "#0f2c52"; ctx.font = "700 13px system-ui"; ctx.textAlign = "center";
    ctx.fillText("HACK", HACK.x - 4, CENTRE_Y + 58);
    ctx.fillText("HOG LINE", HOG_X, SHEET.y0 + 20);
    ctx.fillText("HOUSE", HOUSE.x, SHEET.y0 + 20);
    ctx.restore();
    // End / turn ribbon, top-left
    ctx.fillStyle = "rgba(4,18,43,0.85)";
    ctx.beginPath(); ctx.roundRect(14, 14, 330, 44, 12); ctx.fill();
    ctx.fillStyle = "#eaf4ff"; ctx.font = "800 19px system-ui"; ctx.textAlign = "left";
    const who = state.phase === "over" ? "Match complete"
      : state.phase === "sliding" ? `${TEAMS[state.active.team].name} sliding…`
      : state.turn === "you" ? "Your delivery" : "Aurora AI to throw";
    ctx.fillText(`End ${Math.min(state.end, ENDS)} of ${ENDS} · ${who}`, 30, 43);
    // Shot-stone ribbon, top-right
    const shot = currentShot(state);
    if (shot && state.phase !== "over") {
      ctx.fillStyle = "rgba(4,18,43,0.85)";
      ctx.beginPath(); ctx.roundRect(W - 300, 14, 286, 44, 12); ctx.fill();
      ctx.fillStyle = TEAMS[shot.team].color;
      ctx.beginPath(); ctx.arc(W - 272, 36, 9, 0, 7); ctx.fill();
      ctx.fillStyle = "#eaf4ff"; ctx.font = "700 17px system-ui";
      ctx.fillText(`Shot stone: ${TEAMS[shot.team].name}`, W - 254, 42);
    }
  }

  function drawStone(s, ghost) {
    ctx.save();
    if (ghost) ctx.globalAlpha = 0.55;
    // Brush trail the stone has swept along the ice
    if (s.trail && s.trail.length > 1) {
      ctx.strokeStyle = "rgba(70,130,190,0.35)"; ctx.lineWidth = STONE_R * 1.5;
      ctx.lineCap = "round"; ctx.beginPath();
      ctx.moveTo(s.trail[0].x, s.trail[0].y);
      for (const p of s.trail) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    // Shadow + granite body
    ctx.fillStyle = "rgba(10,40,80,0.28)";
    ctx.beginPath(); ctx.ellipse(s.x + 4, s.y + 6, STONE_R, STONE_R * 0.82, 0, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R);
    g.addColorStop(0, "#f1f5f9"); g.addColorStop(0.55, "#94a3b8"); g.addColorStop(1, "#475569");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, 7); ctx.fill();
    ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 1.6; ctx.stroke();
    // Coloured handle, rotating with the stone's turn
    const a = s.angle || 0;
    ctx.strokeStyle = TEAMS[s.team] ? TEAMS[s.team].color : "#fff";
    ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(s.x - Math.cos(a) * 9, s.y - Math.sin(a) * 9);
    ctx.lineTo(s.x + Math.cos(a) * 9, s.y + Math.sin(a) * 9);
    ctx.stroke();
    ctx.fillStyle = TEAMS[s.team] ? TEAMS[s.team].dark : "#fff";
    ctx.beginPath(); ctx.arc(s.x, s.y, 4.5, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawAim(state) {
    if (state.phase !== "aim" || state.turn !== "you") return;
    // Dashed prediction from a true simulation: curl and collisions included
    const sim = simulate(state.stones, state.aimAngle, state.power, state.spin, null);
    ctx.save();
    ctx.setLineDash([3, 9]); ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(220,38,38,0.75)";
    ctx.beginPath(); ctx.moveTo(HACK.x, HACK.y);
    for (const p of sim.path) ctx.lineTo(p.x, p.y);
    ctx.stroke(); ctx.setLineDash([]);
    drawStone({ ...sim.ghost, team: "you", trail: [] }, true);
    // Broom target marker where the player is aiming
    const mx = HACK.x + Math.cos(state.aimAngle) * 150;
    const my = HACK.y + Math.sin(state.aimAngle) * 150;
    ctx.strokeStyle = "#0f2c52"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(mx, my - 26); ctx.lineTo(mx, my + 6); ctx.stroke();
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath(); ctx.roundRect(mx - 13, my + 4, 26, 9, 3); ctx.fill();
    ctx.restore();
    // Stone waiting in the hack
    drawStone({ x: HACK.x, y: HACK.y, team: "you", angle: state.spin > 0 ? 0.5 : -0.5, trail: [] });
  }

  function drawSweeping(state) {
    if (state.phase !== "sliding" || !state.active || !state.sweeping) return;
    const s = state.active, sp = Math.hypot(s.vx, s.vy) || 1;
    const ux = s.vx / sp, uy = s.vy / sp;
    state.broomPhase += 0.55;
    for (const side of [-1, 1]) {
      const bx = s.x + ux * 34 + -uy * side * 20 + Math.sin(state.broomPhase + side) * 7;
      const by = s.y + uy * 34 + ux * side * 20 + Math.cos(state.broomPhase + side) * 7;
      ctx.save();
      ctx.strokeStyle = "#0f2c52"; ctx.lineWidth = 4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(bx, by - 30); ctx.lineTo(bx, by); ctx.stroke();
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath(); ctx.roundRect(bx - 16, by, 32, 10, 4); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#9a3412"; ctx.font = "900 26px system-ui"; ctx.textAlign = "center";
    ctx.fillText("SWEEP!", s.x, s.y - 44);
  }

  return { drawSheet, drawStone, drawAim, drawSweeping };
}
