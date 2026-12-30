@import "kit.ck"
//RUN
[73., 168., 392., 759., 1801., 3510.] @=> float iron[];
[.58, .48, .34, .23, .14, .09] @=> float decay[];
[1., .83, .76, .68, .47, .21] @=> float size[];
fun void slam(float tune, float damp, float gain, float contact)
{
    Kit.strike(iron, decay, size, tune * P, damp, gain, contact);
}
if (NAME == "ballast_tink") { // Tube fails to strike.
    spork ~ Kit.relay(7., 5, P, .8);
    spork ~ Kit.chatter([0., .04, .09, .14], [35., 96., 119., 20.], [.7, 1., .4, 0.], P);
    186::ms => now;
    spork ~ Kit.relay(4., 7, P * .83, 1.);
    265::ms => now;
} else if (NAME == "vent_burst") { // Valve lifts and vents under pressure.
    spork ~ slam(1.2, .38, .68, .7);
    spork ~ Kit.air([0., .009, .08, .27, .61], [0., 1., .86, .49, 0.],
        [0., .12, .61], [3600., 5800., 1350.], .85, 1, 2.);
    spork ~ Kit.air([0., .02, .26, .62], [0., .8, .64, 0.],
        [0., .62], [650., 240.], 2.1, 1, 2.);
    670::ms => now;
} else if (NAME == "story_clank") { // Pipe reflected down a housing.
    spork ~ slam(1.43, 1.06, 1., .96);
    57::ms => now;
    spork ~ slam(1.29, .92, .42, 1.55);
    410::ms => now;
} else if (NAME == "story_stamp") { // Press engages, lands, then exhausts.
    spork ~ Kit.air([0., .03, .14], [0., .56, 0.], [0., .14], [800., 345.], 2., 1, 1.);
    152::ms => now;
    spork ~ slam(.53, .75, 1.28, 4.);
    spork ~ Kit.push([0., .009, .20], [0., .72, 0.], 82., 40., .06, 1.7);
    185::ms => now;
    spork ~ Kit.air([0., .01, .16], [0., .7, 0.], [0., .16], [2800., 1100.], .8, 1, 2.);
    200::ms => now;
} else if (NAME == "exitOpen" || NAME == "story_slate") {
    // Gate and shutter have different travel, load and stop.
    (NAME == "exitOpen" ? 1. : .45) => float travel;
    spork ~ Kit.relay(8., 5, P, .86);
    spork ~ Kit.drag([0., .025, travel * .55, travel], [23., 58., 92., 37.],
        [0., .7, .64, 0.], iron, decay, size, P, .31, 1.4);
    (.9 * travel)::second => now;
    spork ~ slam(NAME == "exitOpen" ? .70 : 1.76, .72, .9, 2.);
    330::ms => now;
} else if (NAME == "story_click") { // Terminal contact and return spring.
    spork ~ Kit.relay(2.4, 3, P * 1.7, .85);
    30::ms => now;
    spork ~ Kit.relay(2.1, 2, P * 1.35, .39);
    136::ms => now;
} else if (NAME == "distant_machinery") { // Machinery conducted through a distant bulkhead.
    spork ~ slam(.56, 1.2, 1., 7.);
    spork ~ Kit.air([0., .1, .32, .68, 1.2], [0., .9, .8, .52, 0.],
        [0., .6, 1.2], [285., 215., 175.], 2.3, 1, 1.5);
    1.24::second => now;
}
file.closeFile();
