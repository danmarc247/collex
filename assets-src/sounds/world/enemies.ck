@import "kit.ck"
// The render driver inserts the seeded output setup here.
//RUN
Std.atoi(me.arg(3)) => int sector;
Std.atoi(me.arg(4)) => int kind;
Std.atof(me.arg(5)) => float windup;

// Each material has independent modes, damping and impact weights.
[
    [61., 124., 233., 391., 646., 1050.],       // slag and press
    [372., 822., 1637., 2690., 4381., 6920.],  // stressed glass
    [114., 507., 1058., 2474., 5230., 8741.],  // tube wall and thin ice
    [51., 144., 372., 915., 2563., 5760.]     // wire and contact points
] @=> float hzBySector[][];
hzBySector[sector - 2] @=> float hz[];
[
    [.41, .32, .23, .19, .13, .08],
    [.34, .41, .31, .23, .17, .08],
    [.09, .12, .17, .09, .06, .04],
    [.46, .32, .29, .20, .14, .09]
] @=> float decayBySector[][];
decayBySector[sector - 2] @=> float decay[];
[
    [1.0, .8, .61, .44, .31, .2],
    [.25, .48, 1., .86, .65, .25],
    [.2, .38, .56, .7, .83, 1.],
    [.85, .4, .55, .8, .46, .25]
] @=> float levelsBySector[][];
levelsBySector[sector - 2] @=> float levels[];
[.92, 1.32, 1.74, .66] @=> float tuneByKind[];
tuneByKind[kind] * P => float tuning;
[1110., 2840., 4500., 1760.] @=> float edgeBySector[];
edgeBySector[sector - 2] => float edge;
(kind == 1 || ((sector == 2 || sector == 4) && kind == 2)) => int glide;

fun void particles(float t, float count, float amp)
{
    Kit.grit([0., .012, t * .45, t], [0., count, count * .5, 0.],
        edge * .42, edge * 2.2, .003, .022, .76, amp);
}
fun void impact(float scale, float damp, float amp, float contact)
{
    Kit.strike(hz, decay, levels, tuning * scale, damp, amp, contact);
}
fun void current(float t, float gain, float from, float to)
{
    Kit.drag([0., .018, t * .48, t], [from, from * .64, to * 1.21, to],
        [0., gain * .65, gain, 0.], hz, decay, levels, tuning, .21, 1.5);
}

if (ROLE == "move") {
    if (glide) {
        spork ~ current(.20, .49, 56, 22);
        spork ~ particles(.18, 290, .22);
    } else {
        spork ~ impact(1., .55, 1., sector == 3 ? 0.6 : 2.7);
        spork ~ particles(.12, 340, .25);
        if (kind == 3) {
            39::ms => now;
            spork ~ impact(.62, .53, .58, 4.);
        }
    }
    240::ms => now;
} else if (ROLE == "aggro") {
    spork ~ impact(.87, .8, .78, 1.4);
    spork ~ current(.31, .92, 26, 107);
    spork ~ Kit.air([0., .026, .09, .32], [0., .7, .5, 0.],
        [0., .31], [edge * .43, edge * 1.05], 2.1, 1, 2.);
    117::ms => now;
    spork ~ particles(.22, 400, .46);
    300::ms => now;
} else if (ROLE == "telegraph") {
    // At onset an abrupt contact. An accelerating narrow air band leads to the attack.
    [3300., 4200., 5400., 2850.] @=> float cueBySector[];
    cueBySector[sector - 2] * (1. + kind * .045) => float cue;
    spork ~ impact(1.34, .5, .34, .6);
    spork ~ Kit.strain(windup, cue, P, 1.2);
    spork ~ Kit.air([0., .009, windup * .35, windup * .88, windup],
        [0., .82, .72, 1.0, 0.], [0., windup], [cue * .72, cue * 1.21], 6.8, 1, 1.);
    spork ~ current(windup, .24, 35., 226.);
    if (sector == 5) spork ~ Kit.push([0., .09, windup], [0., .33, 0.], 54, 91, .21, 1.8);
    (windup + .035)::second => now;
} else if (ROLE == "hurt") {
    spork ~ impact(1.26, .48, 1., .57);
    spork ~ particles(.09, 530, .47);
    spork ~ Kit.air([0., .002, .10], [0., .88, 0.],
        [0., .10], [edge * 1.7, edge * .34], 1.4, 1, 3.);
    195::ms => now;
} else if (ROLE == "death") {
    spork ~ impact(1.02, .87, .92, .8);
    spork ~ current(.40, .52, 126., 19.);
    spork ~ particles(.50, 550, .46);
    W.r(147., 201.)::ms => now;
    spork ~ impact(.65, 1.14, 1.18, 3.4);
    if (sector == 2 || sector == 5) {
        spork ~ Kit.push([0., .018, .28], [0., .74, 0.], 86, 38, .08, 2.2);
    }
    W.r(75., 110.)::ms => now;
    spork ~ impact(.51, .79, .52, 3.);
    420::ms => now;
}
file.closeFile();
