// Arguments: sound, seed, file.
me.arg( 0 ) => string NAME; Std.atoi( me.arg( 1 ) ) => int SEED;
Math.srandom( SEED ); Kit.init();
Kit.out => PoleZero dc => WvOut file => blackhole; .999 => dc.blockZero;
me.arg( 2 ) => string PATH; file.wavFilename( PATH, IO.FLOAT32 );
Math.max(0, NAME.find( "_" )) $ int => int CUT; NAME.substring( 0, CUT ) => string ROLE; NAME.substring( CUT + 1 ) => string WHO;
W.r( .94, 1.07 ) => float P;
