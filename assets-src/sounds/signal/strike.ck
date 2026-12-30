@import "kit.ck"
// One blow on a body, dry and mono. Arguments: seed, file, seconds, contact ms, tune, damp, body, grit per second, grit level.
Std.atoi( me.arg( 0 ) ) => int SEED; Math.srandom( SEED ); Kit.init();
Kit.out => PoleZero dc => WvOut file => blackhole; .999 => dc.blockZero;
me.arg( 1 ) => string PATH; file.wavFilename( PATH, IO.FLOAT32 );
Std.atof( me.arg( 2 ) ) => float len; Std.atof( me.arg( 3 ) ) => float contact;
Std.atof( me.arg( 4 ) ) => float tune; Std.atof( me.arg( 5 ) ) => float damp;
me.arg( 6 ) => string body; Std.atof( me.arg( 7 ) ) => float grit; Std.atof( me.arg( 8 ) ) => float hiss;
float hz[]; float t60[]; float amp[]; 900. => float lo;
if( body == "hull" ) {       // thick, dull shell over a hollow frame
    [68., 131., 214., 367., 702., 1190., 2050.] @=> hz; [.34, .29, .24, .17, .1, .07, .04] @=> t60; [1., .9, .8, .55, .4, .25, .14] @=> amp;
} else if( body == "ice" ) { // tube wall with a deep chest and thin frost on top
    [84., 192., 503., 1330., 2890., 5470., 8900.] @=> hz; [.3, .24, .15, .11, .13, .09, .05] @=> t60; [1., .8, .5, .6, .7, .5, .3] @=> amp; 2600. => lo;
} else if( body == "glass" ) { // stressed glass in a heavy frame
    [97., 246., 611., 1484., 2347., 3931., 6120.] @=> hz; [.42, .33, .4, .52, .38, .3, .18] @=> t60; [1., .7, .6, .8, .6, .5, .3] @=> amp; 1900. => lo;
} else {                     // wet meat over cable
    [59., 118., 187., 311., 540., 980.] @=> hz; [.2, .17, .12, .08, .05, .03] @=> t60; [1., .9, .8, .6, .35, .2] @=> amp; 420. => lo;
}
spork ~ Kit.strike( hz, t60, amp, tune * W.r( .96, 1.05 ), damp, 1., contact );
if( grit > 0 ) spork ~ Kit.grit( [0., .006, len * .4, len], [0., grit, grit * .4, 0.], lo, lo * 5, .003, .02, .7, hiss );
if( body == "flesh" ) spork ~ Kit.water( [0., .02, len * .5], [0., 160., 0.], 300., 1500., .5 );
len::second => now;
file.closeFile();
