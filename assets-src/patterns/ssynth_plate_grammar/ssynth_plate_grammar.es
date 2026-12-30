// Structure Synth (EisenScript) — Grammar-Grown Modular Armor & Engraved Plate Layout
// Periodic 4x4 root grid on [-4, 4]^2 subdivided by weighted recursive rules into stepped plates and ribs.
set maxdepth 6

// 4x4 periodic tile root covering [-4, 4] x [-4, 4]
{ x -3 y -3 } TileRoot

rule TileRoot {
  4 * { x 2 } Row
}

rule Row {
  4 * { y 2 } Cell
}

rule Cell w 3 {
  { s 1.88 1.88 0.28 } box
  { z 0.22 } Split
}

rule Cell w 2 {
  { s 1.88 1.88 0.22 } box
  { z 0.20 } Frame
}

rule Split w 3 {
  { x -0.44 s 0.86 1.72 0.26 } box
  { x  0.44 s 0.86 1.72 0.36 } box
  { x  0.44 z 0.24 } SubRibs
}

rule Split w 3 {
  { y -0.44 s 1.72 0.86 0.34 } box
  { y  0.44 s 1.72 0.86 0.24 } box
  { y -0.44 z 0.22 } SubRibs
}

rule Split w 2 {
  { x -0.44 y -0.44 s 0.82 0.82 0.42 } box
  { x  0.44 y -0.44 s 0.82 0.82 0.26 } box
  { x -0.44 y  0.44 s 0.82 0.82 0.26 } box
  { x  0.44 y  0.44 s 0.82 0.82 0.46 } box
  { x  0.44 y  0.44 z 0.32 } Cap
}

rule Frame {
  { y -0.78 s 1.72 0.22 0.44 } box
  { y  0.78 s 1.72 0.22 0.44 } box
  { x -0.78 s 0.22 1.72 0.44 } box
  { x  0.78 s 0.22 1.72 0.44 } box
  { z 0.12 } SubRibs
}

rule SubRibs w 2 {
  1 * { y -0.48 } 4 * { y 0.32 } RibY
}

rule SubRibs w 2 {
  1 * { x -0.48 } 4 * { x 0.32 } RibX
}

rule RibY {
  { s 0.72 0.12 0.22 } box
}

rule RibX {
  { s 0.12 0.72 0.22 } box
}

rule Cap {
  { s 0.56 0.56 0.18 } box
  { z 0.14 s 0.28 0.28 0.14 } box
}
