// Grown spine of rifle_arch. One unit is 520 thousandths of a metre, the middle lies at (325, 130, 0) of the rifle.
let up = y + 1.294;
let q = atan2(x, up);
let r = sqrt(square(x) + square(up)) - 1.548;
let size = 0.088 - 0.062*q;
let wave = sin(q*40.0);
let ridge = square(square(wave));
let core = sqrt(square(r) + square(z*1.15)) - size*(0.60 + 0.42*ridge);
let fin = max(max(abs(z) - 0.022, r - size*(0.7 + 1.5*ridge)), 0.0 - r);
let hoop = max(max(abs(sqrt(square(r + size*0.75) + square(z)) - size*1.55) - 0.021, (0.62 - ridge)*0.06), r - size*0.2);
let open = max(hoop, 0.0 - r - size*1.95);
let turn = q*13.0;
let a = sqrt(square(r - size*1.02*cos(turn)) + square(z - size*1.02*sin(turn))) - 0.024;
let b = sqrt(square(r + size*1.02*cos(turn)) + square(z + size*1.02*sin(turn))) - 0.024;
let grown = min(min(core, fin), min(open, min(a, b)));
draw(max(grown, abs(q) - 0.61));
