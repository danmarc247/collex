@import "kit.ck"
// Sector I: wet concrete and relays. Slabs without ring, water in every joint, contacts that chatter.
//RUN
[92., 163., 248., 371., 560., 905.] @=> float SLAB[]; [.16, .13, .1, .075, .05, .035] @=> float SLABT[]; [1., .8, .65, .5, .4, .3] @=> float SLABA[];
[58., 104., 171., 233., 412., 690.] @=> float DUCT[]; [.34, .3, .22, .2, .14, .08] @=> float DUCTT[]; [1., .9, .7, .5, .5, .3] @=> float DUCTA[];
[610., 1430., 2690., 4120., 6050.] @=> float ROD[]; [.17, .13, .1, .07, .045] @=> float RODT[]; [.8, 1., .7, .5, .3] @=> float RODA[];

// Frame: hollow limbs filled with water, a relay in each joint.
fun void standin()
{
    if( ROLE == "move" )
    {
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P * 1.5, .7, .9, 5 );
        spork ~ Kit.water( [0., .012, .07], [0., 900., 0.], 700, 2900, .6 );
        spork ~ Kit.air( [0., .004, .05], [0., .35, 0.], [0., .05], [2600., 900.], .9, 1, 2 );
        W.r( 14, 30 )::ms => now; spork ~ Kit.relay( 3, 3, P * 1.2, .35 ); 140::ms => now;
    }
    else if( ROLE == "aggro" )
    {
        spork ~ Kit.chatter( [0., .16, .30, .46], [22., 48., 96., 100.], [.9, .6, .8, 0.], P );
        spork ~ Kit.push( [0., .1, .3, .5], [0., .25, .7, 0.], 50, 100, .22, 2.4 );
        spork ~ Kit.relay( 9, 6, P, 1.0 ); 290::ms => now;
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P, 1.2, 1.1, 3 ); spork ~ Kit.relay( 5, 4, P * .8, .9 );
        spork ~ Kit.water( [0., .02, .16], [0., 260., 0.], 300, 1100, .4 ); 260::ms => now;
    }
    else if( ROLE == "telegraph" )
    {
        spork ~ Kit.strain(0.333, 2550., P, 1.3);   // 20 steps: contacts close faster and faster, then hold.
        spork ~ Kit.chatter( [0., .1, .24, .333, .37], [26., 54., 130., 210., 210.], [.35, .55, .9, 1.1, 0.], P * 1.35 );
        spork ~ Kit.air( [0., .3, .333, .37], [0., .5, .6, 0.], [0., .333], [500., 1900.], 3.5, 1, -2 );
        spork ~ Kit.push( [0., .3, .37], [0., .35, 0.], 60, 140, .3, 3 ); 400::ms => now;
    }
    else if( ROLE == "hurt" )
    {
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P * 1.9, .8, 1., 2 ); spork ~ Kit.relay( 4, 5, P * 1.1, .8 );
        spork ~ Kit.air( [0., .002, .06], [0., .8, 0.], [0., .05], [3400., 700.], 1.1, 1, 3 );
        spork ~ Kit.water( [0., .01, .1], [0., 1300., 0.], 800, 3600, .6 ); 190::ms => now;
    }
    else
    {   // Coils drop out one after another, then the frame lies down in the water.
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P * 1.3, 1., 1.2, 2 ); spork ~ Kit.relay( 12, 7, P, 1. );
        spork ~ Kit.chatter( [0., .12, .34, .5], [100., 70., 18., 7.], [.8, .7, .6, 0.], P * .8 );
        W.r( 150, 190 )::ms => now; spork ~ Kit.strike( SLAB, SLABT, SLABA, P * .95, 1.3, .9, 6 ); spork ~ Kit.relay( 7, 3, P * .7, .5 );
        W.r( 90, 130 )::ms => now; spork ~ Kit.strike( SLAB, SLABT, SLABA, P * .74, 1.7, 1.3, 8 );
        spork ~ Kit.water( [0., .015, .12, .45], [0., 1700., 700., 0.], 300, 2600, .6 );
        spork ~ Kit.air( [0., .01, .22], [0., .5, 0.], [0., .2], [1700., 420.], .8, 1, 2 ); 520::ms => now;
    }
}
// Runner: thin rods on a wet floor, everything quick and close.
fun void runner()
{
    if( ROLE == "move" )
    {
        spork ~ Kit.strike( ROD, RODT, RODA, P * .9, .55, .55, .8 );
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P * 2.6, .5, .5, 2 );
        spork ~ Kit.water( [0., .006, .04], [0., 1100., 0.], 1200, 4200, .5 ); 90::ms => now;
    }
    else if( ROLE == "aggro" )
    {
        spork ~ Kit.chatter( [0., .07, .17, .26], [70., 160., 320., 340.], [.7, .8, .9, 0.], P * 1.8 );
        spork ~ Kit.drag( [0., .06, .22, .28], [180., 420., 760., 800.], [0., .4, .5, 0.], ROD, RODT, RODA, P * .8, .1, 2.2 );
        spork ~ Kit.strike( ROD, RODT, RODA, P, 1., .8, .6 ); 170::ms => now;
        spork ~ Kit.strike( ROD, RODT, RODA, P * 1.19, 1.2, 1., .5 ); 170::ms => now;
    }
    else if( ROLE == "telegraph" )
    {
        spork ~ Kit.strain(0.3, 3030., P, 1.3);   // 18 steps: a rod is drawn over an edge.
        spork ~ Kit.drag( [0., .1, .28, .30, .325], [90., 210., 640., 700., 700.], [.2, .5, 1., 1.1, 0.], ROD, RODT, RODA, P * .74, .12, 3. );
        spork ~ Kit.air( [0., .27, .30, .325], [0., .4, .5, 0.], [0., .3], [1300., 3300.], 5, 1, -2 ); 345::ms => now;
    }
    else if( ROLE == "hurt" )
    {
        spork ~ Kit.strike( ROD, RODT, RODA, P * 1.1, .8, 1.1, .6 ); spork ~ Kit.relay( 2.4, 6, P * 1.5, .6 );
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P * 2.2, .5, .6, 1.5 );
        spork ~ Kit.air( [0., .001, .035], [0., .7, 0.], [0., .035], [5200., 1500.], 1, 1, 3 ); 130::ms => now;
    }
    else
    {
        spork ~ Kit.strike( ROD, RODT, RODA, P * .95, 1.3, 1.2, .8 ); spork ~ Kit.strike( SLAB, SLABT, SLABA, P * 1.6, 1., 1., 3 );
        spork ~ Kit.water( [0., .01, .3], [0., 1500., 0.], 700, 3400, .55 );
        for( 0 => int i; i < 5; i++ ) { W.r( 34, 62 )::ms * ( 1 + i * .16 ) => now; spork ~ Kit.strike( ROD, RODT, RODA, P * W.r( .72, 1.25 ), .9, .8 / ( 1 + i * .5 ), .5 ); }
        220::ms => now;
    }
}
// Drone: a blown pipe on a chopped motor. It hangs in the air, so no blow, only a throat.
fun void drone()
{
    BlowBotl pipe => Gain ring => Drive d => Env e => Kit.out; 2.6 => d.d; 3 => ring.op;
    PulseOsc blade => LPF soft => Gain half => ring; .22 => blade.width; 900 => soft.freq; .55 => half.gain; Step up => ring; .55 => up.next;
    3 => ring.op; .55 => pipe.noiseGain; 0 => pipe.vibratoGain;
    if( ROLE == "move" )
    {
        88 * P => pipe.freq; 46 * P => blade.freq; .9 => pipe.noteOn; e.set( [0., .09, .2, .34], [0., .8, .7, 0.], 1. );
        spork ~ Kit.chatter( [0., .1, .3], [46. * P, 46. * P, 46. * P], [0., .22, 0.], 1.6 ); 360::ms => now;
    }
    else if( ROLE == "aggro" )
    {
        96 * P => pipe.freq; .95 => pipe.noteOn; e.set( [0., .05, .34, .46], [0., .8, 1., 0.], 1. );
        spork ~ Kit.relay( 6, 5, P * 1.3, .9 ); now => time t0;
        while( now < t0 + 460::ms ) { ( now - t0 ) / second => float t; ( 30 + 190 * t ) * P => blade.freq; ( 96 + 150 * t ) * P => pipe.freq; 1::ms => now; }
    }
    else if( ROLE == "telegraph" )
    {
        spork ~ Kit.strain(0.5, 3890., P, 1.3);   // 30 steps: the throat closes, the blade comes through.
        1.0 => pipe.noteOn; e.set( [0., .1, .46, .5, .53], [0., .5, 1., 1., 0.], 1. ); now => time t0;
        spork ~ Kit.air( [0., .42, .5, .53], [0., .45, .6, 0.], [0., .5], [700., 2400.], 6, 1, -2 );
        spork ~ Kit.chatter( [0., .3, .5, .53], [40., 120., 260., 260.], [0., .35, .7, 0.], P * 2. );
        while( now < t0 + 540::ms ) { ( now - t0 ) / second => float t; ( 40 + 440 * t * t ) * P => blade.freq; ( 130 + 360 * t ) * P => pipe.freq; 1::ms => now; }
    }
    else if( ROLE == "hurt" )
    {
        150 * P => pipe.freq; 1 => pipe.noteOn; e.set( [0., .004, .12], [0., 1., 0.], 2. ); 74 * P => blade.freq;
        spork ~ Kit.relay( 3, 6, P * .9, 1. ); spork ~ Kit.strike( DUCT, DUCTT, DUCTA, P * 2.7, .35, .8, 1 );
        spork ~ Kit.grit( [0., .01, .08], [0., 900., 0.], 2600, 9000, .001, .004, .5, .5 ); 170::ms => now;
    }
    else
    {
        160 * P => pipe.freq; 1 => pipe.noteOn; e.set( [0., .003, .3, .52], [0., 1., .55, 0.], 1. ); now => time t0;
        spork ~ Kit.strike( DUCT, DUCTT, DUCTA, P * 1.9, .6, 1.2, 1.5 ); spork ~ Kit.relay( 10, 9, P * 1.1, 1. );
        spork ~ Kit.chatter( [0., .2, .5], [140., 60., 9.], [.7, .7, 0.], P * 1.3 );
        while( now < t0 + 470::ms ) { ( now - t0 ) / second => float t; ( 90 * Math.exp( -4 * t ) + 7 ) * P => blade.freq; ( 170 * Math.exp( -2.4 * t ) + 30 ) * P => pipe.freq; 1::ms => now; }
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P * .9, 1.4, 1.5, 4 ); spork ~ Kit.strike( DUCT, DUCTT, DUCTA, P * 1.3, .7, .8, 3 );
        spork ~ Kit.water( [0., .02, .26], [0., 1200., 0.], 400, 2400, .5 ); 340::ms => now;
    }
}
// Enforcer: a slab that walks. Duct steel under load, a contactor the size of a fist.
fun void enforcer()
{
    if( ROLE == "move" )
    {
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P * .62, 1.5, 1.3, 9 ); spork ~ Kit.push( [0., .004, .13], [0., .9, 0.], 92, 41, .03, 2. );
        spork ~ Kit.grit( [0., .02, .12], [0., 1300., 0.], 700, 3200, .002, .006, .6, .35 );
        W.r( 40, 65 )::ms => now; spork ~ Kit.strike( DUCT, DUCTT, DUCTA, P * 1.7, .4, .3, 3 ); 210::ms => now;
    }
    else if( ROLE == "aggro" )
    {
        spork ~ Kit.relay( 16, 5, P * .55, 1.3 ); spork ~ Kit.strike( DUCT, DUCTT, DUCTA, P, 1.3, 1., 4 );
        spork ~ Kit.drag( [0., .12, .4, .62], [16., 34., 62., 40.], [0., .8, 1., 0.], DUCT, DUCTT, DUCTA, P * 1.1, .3, 3. );
        spork ~ Kit.push( [0., .05, .4, .62], [0., .5, .6, 0.], 50, 50, 1, 3 ); 600::ms => now;
    }
    else if( ROLE == "telegraph" )
    {
        spork ~ Kit.strain(0.6, 2260., P, 1.3);   // 36 steps: the arm is winched up. Each tooth is heavier than the last.
        spork ~ Kit.drag( [0., .25, .58, .6, .635], [12., 26., 74., 80., 80.], [.3, .6, 1., 1.1, 0.], DUCT, DUCTT, DUCTA, P * 2.1, .1, 3.4 );
        spork ~ Kit.chatter( [0., .3, .6, .635], [12., 26., 80., 80.], [.2, .5, 1., 0.], P * 1.1 );
        spork ~ Kit.air( [0., .5, .6, .635], [0., .35, .5, 0.], [0., .6], [420., 1700.], 5, 1, -2 ); 660::ms => now;
    }
    else if( ROLE == "hurt" )
    {
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P * 1.05, .9, 1.3, 2 ); spork ~ Kit.strike( DUCT, DUCTT, DUCTA, P * 2.3, .45, .9, 1.2 );
        spork ~ Kit.grit( [0., .008, .14], [0., 1300., 0.], 900, 5200, .002, .007, .5, .5 ); spork ~ Kit.relay( 5, 3, P * .6, .6 ); 260::ms => now;
    }
    else
    {
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P, 1.2, 1.4, 2 ); spork ~ Kit.relay( 18, 7, P * .55, 1.1 );
        spork ~ Kit.drag( [0., .08, .34, .44], [90., 52., 20., 10.], [0., .9, .8, 0.], DUCT, DUCTT, DUCTA, P * 1.2, .35, 3. );
        W.r( 330, 380 )::ms => now; spork ~ Kit.strike( SLAB, SLABT, SLABA, P * .5, 2.4, 1.9, 12 ); spork ~ Kit.push( [0., .005, .34], [0., 1.1, 0.], 86, 34, .06, 2.4 );
        spork ~ Kit.strike( DUCT, DUCTT, DUCTA, P * .8, 1., .9, 5 );
        spork ~ Kit.grit( [0., .02, .5], [0., 1500., 0.], 500, 4200, .002, .01, .55, .5 );
        spork ~ Kit.water( [0., .03, .4], [0., 900., 0.], 260, 1700, .5 ); 640::ms => now;
    }
}
// Heretic: a live cable in standing water. The spectrum of the arc is pressed onto the water.
fun void cross( UGen a, UGen b, float level )
{
    a => FFT X => blackhole; b => FFT Y => blackhole; IFFT back => Gain g => Kit.out; level => g.gain;
    512 => X.size => Y.size => int N; Windowing.hann( N ) => X.window; Windowing.hann( N ) => Y.window; Windowing.hann( N ) => back.window;
    complex Z[N/2];
    while( true )
    {
        X.upchuck(); Y.upchuck();
        for( 0 => int i; i < N / 2; i++ ) Math.sqrt( ( X.cval( i ) $ polar ).mag ) * Y.cval( i ) => Z[i];
        back.transform( Z ); ( N / 4 )::samp => now;
    }
}
fun void heretic()
{
    Arc arc => HPF h => Env e; 160 => h.freq; Swarm wet => Env w; wet.tones( 420, 3200, .01, .02 ); 1 => wet.bubble; .04 => wet.rise; 1.2 => wet.power;
    e => Gain dry => Kit.out; w => Gain drops => Kit.out; 1.5 => dry.gain; .4 => drops.gain; spork ~ cross( e, w, 7 );
    if( ROLE == "move" )
    {
        .45 => arc.miss; .8 => dry.gain; e.set( [0., .06, .16, .28], [0., .7, .5, 0.], 1. ); wet.rate( [0., .08, .26], [40., 340., 0.], 1. ); w.set( [0., .05, .3], [.4, 1., 0.], 1. ); 330::ms => now;
    }
    else if( ROLE == "aggro" )
    {
        .3 => arc.miss; e.set( [0., .02, .09, .1, .19, .2, .42, .52], [0., 1., .4, .05, .05, 1., .8, 0.], 1. ); wet.rate( [0., .3, .5], [90., 700., 0.], 1. ); w.set( [0., .3, .54], [.4, 1., 0.], 1. );
        spork ~ Kit.push( [0., .2, .4, .52], [0., .5, .6, 0.], 50, 50, 1, 4 ); 560::ms => now;
    }
    else if( ROLE == "telegraph" )
    {
        spork ~ Kit.strain(0.6, 4600., P, 1.3);   // 36 steps: the arc finds its frequency and climbs.
        .5 => arc.miss; 1.6 => dry.gain; e.set( [0., .1, .56, .6, .63], [0., .4, 1., 1., 0.], 1. ); wet.rate( [0., .6], [60., 1300.], -2. ); w.set( [0., .6, .63], [.3, .9, 0.], 1. );
        spork ~ Kit.air( [0., .5, .6, .63], [0., .4, .6, 0.], [0., .6], [800., 2600.], 7, 1, -2 ); now => time t0;
        while( now < t0 + 650::ms ) { ( now - t0 ) / second => float t; 100 + 340 * t * t => arc.hz; Math.max( 0, .5 - t ) => arc.miss; 1::ms => now; }
    }
    else if( ROLE == "hurt" )
    {
        .1 => arc.miss; 200 => arc.hz; 2. => dry.gain; e.set( [0., .002, .1], [0., 1., 0.], 2. ); wet.rate( [0., .01, .14], [0., 1100., 0.], 1. ); w.set( [0., .15], [1., 0.], 1. );
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P * 1.7, .7, .9, 2 ); 200::ms => now;
    }
    else
    {
        .15 => arc.miss; 1.8 => dry.gain; e.set( [0., .002, .16, .3, .31, .4, .52, .7], [0., 1., .7, .1, .8, .1, .4, 0.], 1. ); wet.rate( [0., .02, .3, .8], [0., 1500., 500., 0.], 1. ); w.set( [0., .4, .85], [1., .8, 0.], 1. );
        spork ~ Kit.strike( SLAB, SLABT, SLABA, P * .9, 1.4, 1.3, 5 ); spork ~ Kit.push( [0., .01, .5], [0., .9, 0.], 100, 38, .14, 3 );
        now => time t0; while( now < t0 + 860::ms ) { ( now - t0 ) / second => float t; Math.max( 24, 130 - 190 * t ) => arc.hz; 1::ms => now; }
    }
}
if( WHO == "standin" ) standin(); else if( WHO == "runner" ) runner(); else if( WHO == "drone" ) drone();
else if( WHO == "enforcer" ) enforcer(); else if( WHO == "heretic" ) heretic();
40::ms => now; file.closeFile();
