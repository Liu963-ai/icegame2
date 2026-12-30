// Aurora Curling — sheet geometry, physics constants and team colours.
// Canvas pixels: hack on the left, house on the right, seen from above.

export const W = 1120, H = 600;
export const SHEET = { x0: 46, x1: 1074, y0: 78, y1: 522 }; // ice surface
export const CENTRE_Y = (SHEET.y0 + SHEET.y1) / 2;           // 300
export const HACK = { x: 150, y: CENTRE_Y };                 // delivery point
export const HOUSE = { x: 918, y: CENTRE_Y };                // button (tee)
export const RINGS = [118, 80, 42, 15];                      // 12ft / 8ft / 4ft / button
export const HOG_X = 700;                                    // far hog line
export const BACK_X = HOUSE.x + RINGS[0] + 6;                // back line
export const STONE_R = 17;
export const ENDS = 4, STONES_PER_END = 6;

export const FRICTION = 34;          // px/s^2 deceleration on unswept ice
export const SWEPT_FRICTION = 19;    // sweeping polishes the ice ahead of the stone
export const CURL_K = 7;             // lateral accel scale from rotation
export const STOP_SPEED = 4;         // below this a stone is at rest
export const MIN_POWER = 150, MAX_POWER = 460; // release speed px/s (weight)

export const TEAMS = {
  you: { name: "You", color: "#ff5a5a", dark: "#b91c1c" },
  ai: { name: "Aurora AI", color: "#2fd4c4", dark: "#0f766e" },
};
export const DIFFICULTY_NAMES = ["Social", "Club", "Elite"];
