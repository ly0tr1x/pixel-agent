// Pixel Agent — 100% Unified, Crisp, Pixel-Art Habbo Office Pack (uilianks/pxl)

pal({
  k: "#0c1015", // dark Habbo ink outline
  w: "#f8fafc", // pure specular white
  // Warm Oak Wood
  o: "#ecc695", O: "#c99259", q: "#9b6436", Q: "#6e4220",
  // Cool Slate / Steel / Charcoal
  m: "#a3b1c2", M: "#64748b", n: "#384659", N: "#1d2735",
  // Brushed Silver / White
  u: "#ffffff", U: "#e2e9f0", v: "#b4c2d1", V: "#8fa1b5",
  // Chair Fabric
  a: "#526071", A: "#3a4654", d: "#252e3a",
  // Cyan Core / Glow
  c: "#22d3ee", C: "#0891b2", t: "#134e63",
  // Lush Botanical Greens
  g: "#4ade80", G: "#16a34a", D: "#14532d",
  // Terracotta & Warm Leather
  e: "#d47d4e", E: "#b05c32", j: "#7c3d1e",
  f: "#eb9052", F: "#c76122", h: "#8f3f11",
  // Accents
  r: "#ef4444", R: "#991b1b",
  y: "#fbbf24", Y: "#b45309",
  p: "#f472b6", b: "#38bdf8", B: "#1d4ed8",
})

const ib = (x, y, z, w, d, h, top, left, right, cfg) =>
  isobox(x, y, z, w, d, h, top, { ...cfg, top, left, right })

// 1) DUAL-MONITOR OAK WORKSTATION
const DK = { size: 17, at: [28, 39] }
sprite("desk_pc", { w: 56, h: 54, outline: "k" },
  rect(11, 31, 3, 13, "n"), rect(9, 43, 7, 2, "N"),
  rect(42, 31, 3, 13, "N"), rect(40, 43, 7, 2, "N"),
  rect(26, 38, 3, 12, "n"),
  ib(-0.98, -0.05, 0.0, 0.62, 0.68, 0.78, "O", "q", "Q", DK),
  rect(15, 34, 4, 1, "U"), rect(15, 37, 4, 1, "U"),
  ib(-1.1, -0.88, 0.78, 2.2, 1.65, 0.16, "o", "O", "q", DK),
  line(16, 26, 38, 26, "O"), line(14, 29, 34, 29, "O"),
  ib(-0.48, -0.08, 0.94, 1.05, 0.58, 0.04, "N", "n", "N", DK),
  rect(19, 25, 11, 3, "U"), rect(20, 25, 9, 1, "w"), rect(20, 27, 9, 1, "v"),
  rect(32, 26, 3, 2, "m"), px(33, 26, "w"),
  ib(0.72, -0.62, 0.94, 0.34, 0.56, 0.68, "n", "N", "k", DK),
  rect(39, 19, 2, 2, "c"), px(39, 23, "g"),
  rect(12, 23, 3, 4, "w"), rect(12, 23, 3, 1, "Y"),
  rect(26, 17, 3, 6, "M"), rect(23, 22, 9, 2, "n"),
  rect(14, 9, 19, 10, "N"), rect(15, 10, 17, 8, "t"),
  rect(16, 11, 8, 1, "w"), rect(16, 13, 12, 1, "c"), rect(16, 15, 7, 1, "g"), rect(16, 17, 10, 1, "b"),
  rect(34, 7, 7, 12, "N"), rect(35, 8, 5, 10, "t"),
  rect(36, 9, 3, 2, "y"), rect(36, 12, 3, 1, "p"), rect(36, 14, 3, 1, "c"), rect(36, 16, 3, 1, "g"),
  glow("c", { r: 2, strength: 0.22 })
)

// 2) TALL ERGONOMIC SWIVEL CHAIR (4 orientations!)
function makeChair(name, dir, topC, leftC, rightC, headC) {
  const b = dir === "SW" ? [-0.46, -0.52] : dir === "NW" ? [0.34, -0.46] : dir === "SE" ? [-0.52, -0.46] : [-0.46, 0.34]
  const bw = (dir === "NW" || dir === "SE") ? 0.20 : 0.92
  const bd = (dir === "NW" || dir === "SE") ? 0.92 : 0.20
  const cfg = { size: 17, at: [24, 41] }
  sprite(name, { w: 48, h: 54, outline: "k" },
    rect(15, 42, 18, 2, "M"), rect(23, 33, 2, 10, "U"),
    rect(13, 43, 3, 3, "N"), rect(32, 43, 3, 3, "N"), rect(22, 45, 4, 3, "N"),
    rect(18, 41, 2, 2, "n"), rect(28, 41, 2, 2, "n"),
    ib(-0.52, -0.52, 0.50, 1.04, 1.04, 0.24, topC, leftC, rightC, cfg),
    rect(16, 26, 2, 5, "n"), rect(15, 25, 4, 2, "M"),
    rect(30, 26, 2, 5, "N"), rect(29, 25, 4, 2, "M"),
    ib(b[0], b[1], 0.74, bw, bd, 1.18, topC, leftC, rightC, cfg),
    ib(b[0] + (bw > bd ? 0.14 : 0), b[1] + (bd > bw ? 0.14 : 0), 1.92, bw > bd ? 0.64 : bw, bd > bw ? 0.64 : bd, 0.28, headC, leftC, rightC, cfg)
  )
}
makeChair("chair_ne", "NE", "a", "A", "d", "n")
makeChair("chair_se", "SE", "a", "A", "d", "n")
makeChair("chair_sw", "SW", "a", "A", "d", "n")
makeChair("chair_nw", "NW", "a", "A", "d", "n")
makeChair("chair_meet_head", "SE", "c", "C", "t", "n")
makeChair("chair_meet", "NE", "u", "U", "v", "M")

// 3) GLOSSY WHITE BOARDROOM TABLE
const TB = { size: 16, at: [26, 33] }
sprite("conf_table", { w: 52, h: 46, outline: "k" },
  rect(24, 28, 4, 11, "M"), rect(19, 38, 14, 2, "n"),
  ib(-1.05, -0.88, 0.72, 2.1, 1.76, 0.18, "u", "U", "v", TB),
  line(16, 20, 26, 15, "w"),
  ib(-0.36, -0.14, 0.90, 0.72, 0.28, 0.04, "m", "M", "n", TB),
  rect(23, 15, 5, 3, "N"), px(25, 16, "c"),
  rect(34, 17, 2, 4, "b"), px(34, 16, "w"), rect(37, 19, 2, 2, "U")
)

// 4) ALUMINUM-FRAMED ROLLING WHITEBOARD
sprite("whiteboard", { w: 42, h: 52, outline: "k" },
  rect(11, 35, 2, 12, "M"), rect(9, 46, 5, 2, "N"),
  rect(29, 35, 2, 12, "M"), rect(27, 46, 5, 2, "N"),
  rect(12, 41, 18, 2, "n"),
  rect(8, 8, 26, 27, "M"), rect(10, 10, 22, 23, "u"),
  rect(10, 32, 22, 2, "v"),
  rect(13, 31, 3, 1, "r"), rect(17, 31, 3, 1, "C"), rect(21, 31, 3, 1, "G"),
  rect(12, 13, 4, 4, "y"), rect(17, 13, 4, 4, "p"),
  rect(12, 23, 3, 7, "C"), rect(17, 20, 3, 10, "y"), rect(22, 17, 3, 13, "G"), rect(27, 22, 3, 8, "b")
)

// 5) CLEAN TWIN ENTERPRISE SERVER RACK + CYAN BUBBLE-TUBE CORE (aligned pixel-perfect!)
sprite("server_core", { w: 56, h: 68, outline: "k" },
  // Left & Right racks (clean upright 3/4 view matching walls & characters!)
  rect(6, 24, 20, 38, "n"), rect(26, 24, 2, 38, "N"), rect(8, 26, 16, 34, "N"),
  rect(30, 24, 20, 38, "n"), rect(50, 24, 2, 38, "N"), rect(32, 26, 16, 34, "N"),
  // Top cap bezel
  rect(6, 22, 22, 3, "M"), rect(30, 22, 22, 3, "M"),
  // Server blades + blinking LEDs
  ...[0, 1, 2, 3, 4, 5].flatMap((i) => {
    const yy = 28 + i * 5
    return [
      rect(9, yy, 14, 3, "d"), px(11, yy + 1, i % 2 === 0 ? "g" : "c"), px(13, yy + 1, "g"), px(21, yy + 1, i % 3 === 0 ? "y" : "c"),
      rect(33, yy, 14, 3, "d"), px(35, yy + 1, i % 3 === 0 ? "c" : "g"), px(37, yy + 1, "g"), px(45, yy + 1, i % 2 === 0 ? "c" : "y"),
    ]
  }),
  // Support brackets on rack tops
  rect(14, 19, 5, 4, "M"), rect(37, 19, 5, 4, "M"),
  // Horizontal glowing cyan glass bubble-tube core
  rect(11, 7, 34, 13, "C"),
  rect(13, 8, 30, 11, "c"),
  rect(13, 8, 30, 2, "w"),
  rect(16, 8, 3, 11, "U"),
  // End-caps
  rect(9, 6, 4, 15, "U"), rect(43, 6, 4, 15, "v"),
  // Rising bubbles
  px(21, 13, "w"), px(27, 11, "w"), px(33, 15, "w"), px(39, 12, "U"),
  glow("c", { r: 3, strength: 0.35 })
)

// 6) CLEAN TERRACOTTA PLANTER WITH LUSH TROPICAL LEAVES & RED BUDS
sprite("plant", { w: 44, h: 48, outline: "k" },
  // Terracotta planter box with rim & shading
  rect(8, 28, 28, 4, "e"), rect(28, 28, 8, 4, "E"),
  rect(10, 32, 24, 11, "E"), rect(26, 32, 8, 11, "j"),
  rect(10, 26, 24, 3, "Q"),
  // Full layered spiked tropical leaves
  poly([22, 27, 6, 17, 13, 21, 22, 27], "D"),
  poly([22, 27, 38, 16, 31, 21, 22, 27], "D"),
  poly([22, 26, 9, 10, 17, 18, 22, 26], "G"),
  poly([22, 26, 35, 10, 27, 18, 22, 26], "G"),
  poly([22, 25, 16, 5, 22, 16, 22, 25], "g"),
  poly([22, 25, 28, 6, 23, 16, 22, 25], "g"),
  // Red Habbo blossom buds with bright specular dot
  rect(20, 5, 4, 4, "r"), px(21, 5, "w"),
  rect(10, 13, 4, 4, "r"), px(11, 13, "w"),
  rect(30, 12, 4, 4, "r"), px(31, 12, "w")
)

// 7) CLEAN STAINLESS SPLIT-DOOR REFRIGERATOR
sprite("fridge", { w: 38, h: 56, outline: "k" },
  rect(7, 8, 24, 44, "U"),
  rect(26, 8, 5, 44, "v"),
  rect(7, 6, 24, 3, "u"),
  // Top split doors + bottom freezer drawer
  rect(19, 9, 1, 26, "M"),
  rect(7, 35, 24, 2, "M"),
  // Chrome handles
  rect(16, 16, 2, 12, "M"), rect(21, 16, 2, 12, "M"),
  rect(12, 39, 14, 2, "M"),
  // Water dispenser niche + glowing cyan LED
  rect(10, 18, 5, 9, "N"), px(12, 16, "c"),
  // Colorful magnets
  rect(22, 28, 2, 2, "y"), rect(24, 13, 2, 2, "p"),
  glow("c", { r: 2, strength: 0.22 })
)

// 8) CLEAN ILLUMINATED SNACK & DRINK VENDING MACHINE
sprite("vending", { w: 42, h: 58, outline: "k" },
  rect(6, 6, 30, 48, "n"),
  rect(31, 6, 5, 48, "N"),
  rect(6, 5, 30, 2, "M"),
  // Illuminated glass display cavity
  rect(9, 10, 17, 29, "b"),
  rect(10, 11, 15, 27, "w"),
  ...[0, 1, 2, 3].flatMap((row) => {
    const ry = 13 + row * 6
    return [
      rect(10, ry + 4, 15, 1, "M"),
      rect(11, ry, 2, 4, "r"), rect(14, ry, 2, 4, "y"),
      rect(17, ry, 2, 4, "G"), rect(20, ry, 2, 4, "B"), rect(23, ry, 1, 4, "p"),
    ]
  }),
  // Cyan touchscreen & keypad + pickup flap
  rect(28, 16, 6, 10, "c"), rect(29, 17, 4, 2, "w"),
  rect(28, 29, 6, 6, "M"), px(29, 30, "w"), px(32, 30, "w"), px(29, 33, "w"), px(32, 33, "w"),
  rect(9, 42, 17, 7, "N"), rect(10, 43, 15, 2, "M"),
  glow("c", { r: 2, strength: 0.25 })
)

// 9) CLEAN PLUSH ORANGE-BROWN LEATHER HABBO SOFA
sprite("sofa", { w: 54, h: 42, outline: "k" },
  // Wooden legs
  rect(10, 34, 3, 5, "Q"), rect(41, 34, 3, 5, "Q"),
  // Backrest
  rect(8, 10, 38, 13, "F"), rect(10, 10, 34, 3, "f"),
  // Side armrests
  rect(6, 18, 5, 15, "F"), rect(6, 18, 5, 3, "f"),
  rect(43, 18, 5, 15, "h"), rect(43, 18, 5, 3, "F"),
  // Two plush seat cushions + crease
  rect(11, 22, 32, 12, "f"), rect(11, 30, 32, 4, "F"),
  rect(26, 10, 2, 22, "h"),
  // Cozy mustard throw pillow
  rect(13, 17, 7, 6, "y"), rect(13, 17, 7, 2, "w")
)

// 10) SWARM AGENT ROBOTS (Habbo-proportioned pixel-art bot with glowing visor & chest core!)
sprite("robot_base", { mx: true, outline: "k" }, `
  ..........bb
  ..........bw
  ...........M
  ...........n
  ...UUUUUUUuu
  ..Uvvvvvvvvv
  ..UvNNNNNNNN
  ..UvNNccNNNN
  ..UvNNcwNNNN
  .nMvNNNNNNNN
  .nMvvvvvvvvv
  ..UUUUUUUUvv
  .....nnnnn..
  ..UUUbbbbbbb
  .nMUUbBBBBBB
  .nMUvbBBBBcc
  .nMUvbBBBBcw
  .nMUUbBBBBBB
  .nMUUvvvvvvv
  .nnUUvvvvvvv
  ..m..nnnnnnn
  ..n..UUUUUUU
  ..n..vvvvvvv
  ..k..vvvvvvv
  .....nnn....
  .....vvv....
  .....vvv....
  .....vvv....
  .....vvv....
  .....MMM....
  .....MMM....
  ....nnnn....
  ....NNNN....
  ....NNNN....
  ...nnnnn....
  ...kkkkk....
`)

const ROBOT_SWAPS = {
  "backend-api":    { b: "#3b82f6", B: "#1d4ed8", c: "#60a5fa" },
  "frontend-ui":    { b: "#ec4899", B: "#be185d", c: "#f9a8d4" },
  "core-wiring":    { b: "#8b5cf6", B: "#6d28d9", c: "#c4b5fd" },
  "db-rls":         { b: "#10b981", B: "#047857", c: "#6ee7b7" },
  "auth-security":  { b: "#ef4444", B: "#b91c1c", c: "#fca5a5" },
  "infra-domains":  { b: "#06b6d4", B: "#0e7490", c: "#67e8f9" },
  "devops-release": { b: "#6366f1", B: "#4338ca", c: "#a5b4fc" },
  "qa-verifier":    { b: "#14b8a6", B: "#0f766e", c: "#5eead4" },
  "ops-billing":    { b: "#f97316", B: "#c2410c", c: "#fdba74" },
  "landing-mkt":    { b: "#eab308", B: "#a16207", c: "#fde047" },
  "crm-marketing":  { b: "#fb7185", B: "#be123c", c: "#fda4af" },
}
for (const [id, sw] of Object.entries(ROBOT_SWAPS)) {
  sprite(`robot_${id}`, { base: "robot_base", swap: sw })
}

