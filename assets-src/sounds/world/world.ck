// Building blocks for the enemy, machine and weather sounds. Every class is our own sample-exact
// chugen; stock classes (STK, FFT) are used in the scores. 48 kHz, mono, seeded by the caller.

// Shared numbers and random helpers.
public class W
{
    48000.0 => static float SR;
    fun static float r( float lo, float hi ) { return Math.random2f( lo, hi ); }
    // Random on a logarithmic scale, for frequencies and rates.
    fun static float lr( float lo, float hi ) { return lo * Math.pow( hi / lo, Math.randomf() ); }
    // Breakpoint value at time t. Curve c > 1 leaves the segment fast and lands softly, c < -1 the reverse.
    fun static float at( float T[], float V[], float c, float t )
    {
        if( t <= T[0] ) return V[0];
        T.size() - 1 => int last;
        if( t >= T[last] ) return V[last];
        0 => int i;
        while( t >= T[i+1] ) i++;
        ( t - T[i] ) / ( T[i+1] - T[i] ) => float u;
        if( c > 1 ) 1 - Math.pow( 1 - u, c ) => u;
        else if( c < -1 ) Math.pow( u, -c ) => u;
        return V[i] + ( V[i+1] - V[i] ) * u;
    }
}

// Multiplies its input by a breakpoint curve.
public class Env extends Chugen
{
    float T[]; float V[]; 1.0 => float c; 0.0 => float t;
    fun void set( float times[], float values[], float curve ) { times @=> T; values @=> V; curve => c; }
    fun float tick( float x ) { t + 1.0 / W.SR => t; if( T == null ) return x; return x * W.at( T, V, c, t ); }
}

// State variable filter whose centre follows a curve. mode 0 low, 1 band, 2 high.
public class Sweep extends Chugen
{
    float T[]; float V[]; 1.0 => float c; 0.0 => float t; 1.0 => float q; 1 => int mode;
    0.0 => float a; 0.0 => float b; 0.0 => float g; 0 => int k;
    fun void set( float times[], float hz[], float curve, float res, int m )
    { times @=> T; hz @=> V; curve => c; res => q; m => mode; }
    fun float tick( float x )
    {
        if( T == null ) return x;
        if( k++ % 16 == 0 ) Math.tan( Math.PI * Math.min( W.at( T, V, c, t ), 21000 ) / W.SR ) => g;
        t + 1.0 / W.SR => t;
        1.0 / q => float d;
        ( x - ( d + g ) * a - b ) / ( 1 + g * ( g + d ) ) => float hi;
        g * hi + a => float ba; g * hi + ba => a;
        g * ba + b => float lo; g * ba + lo => b;
        if( mode == 0 ) return lo;
        if( mode == 1 ) return ba * d;
        return hi;
    }
}

// A struck body: a bank of decaying modes. An impulse of height 1 rings it at about height 1.
public class Body extends Chugen
{
    float c1[]; float c2[]; float y1[]; float y2[]; float g[]; 0 => int n;
    fun void set( float hz[], float t60[], float amp[], float tune, float damp )
    {
        hz.size() => n; 0.0 => float sum; for( 0 => int i; i < n; i++ ) sum + amp[i] => sum;
        new float[n] @=> c1; new float[n] @=> c2; new float[n] @=> y1; new float[n] @=> y2; new float[n] @=> g;
        for( 0 => int i; i < n; i++ )
        {
            hz[i] * tune => float f;
            if( f > 20000 ) { 0 => g[i]; continue; }
            2 * Math.PI * f / W.SR => float w;
            Math.pow( 10, -3.0 / ( t60[i] * damp * W.SR ) ) => float r;
            2 * r * Math.cos( w ) => c1[i]; r * r => c2[i]; amp[i] / sum * Math.sin( w ) => g[i];
        }
    }
    fun float tick( float x )
    {
        0.0 => float s;
        for( 0 => int i; i < n; i++ )
        {
            x * g[i] + c1[i] * y1[i] - c2[i] * y2[i] => float y;
            y1[i] => y2[i]; y => y1[i]; s + y => s;
        }
        return s;
    }
}

// Poisson cloud of short decaying partials: bubbles, sparks, grit, splinters, rain.
// The bubble law ties decay to size; skin < 1 damps it further, so that water gurgles and never sings.
public class Swarm extends Chugen
{
    64 => int N; float ph[N]; float w[N]; float am[N]; float de[N]; float up[N]; float ns[N];
    float T[]; float V[]; 1.0 => float c; 0.0 => float t; 0 => int next;
    400.0 => float lo; 4000.0 => float hi; 0.01 => float dLo; 0.03 => float dHi;
    2.0 => float power; 0.0 => float rise; 0.0 => float hiss; 0 => int bubble; 0.4 => float skin; 1.0 => float level;
    fun void rate( float times[], float perSecond[], float curve ) { times @=> T; perSecond @=> V; curve => c; }
    fun void tones( float a, float b, float d1, float d2 ) { a => lo; b => hi; d1 => dLo; d2 => dHi; }
    fun float tick( float x )
    {
        t + 1.0 / W.SR => t;
        if( T != null && Math.randomf() < W.at( T, V, c, t ) / W.SR )
        {
            next => int i; ( next + 1 ) % N => next;
            W.lr( lo, hi ) => float f;
            0 => ph[i]; 2 * Math.PI * f / W.SR => w[i];
            level * Math.pow( Math.randomf(), power ) * ( Math.randomf() < 0.5 ? -1 : 1 ) => am[i];
            W.lr( dLo, dHi ) => float d;
            if( bubble ) { 3.0 / f => float m; skin / ( 0.13 / m + 0.0072 * Math.pow( m, -1.5 ) ) => d; }
            Math.exp( -1.0 / ( d * W.SR ) ) => de[i];
            rise / ( d * W.SR ) * w[i] => up[i];
            hiss => ns[i];
        }
        0.0 => float s;
        for( 0 => int i; i < N; i++ )
        {
            if( Math.fabs( am[i] ) < 0.00003 ) continue;
            Math.sin( ph[i] ) => float v;
            if( ns[i] > 0 ) v * ( 1 - ns[i] ) + ns[i] * W.r( -1, 1 ) => v;
            s + v * am[i] => s;
            ph[i] + w[i] => ph[i]; w[i] + up[i] => w[i]; am[i] * de[i] => am[i];
        }
        return s;
    }
}

// Stick and slip: tension climbs until the contact lets go. Slow it creaks, fast it groans.
public class Slip extends Chugen
{
    float T[]; float V[]; 1.0 => float c; 0.0 => float t; 0.0 => float p; 1.0 => float limit;
    0.3 => float jitter; 0.0 => float leak;
    fun void rate( float times[], float hz[], float curve, float j ) { times @=> T; hz @=> V; curve => c; j => jitter; }
    fun float tick( float x )
    {
        t + 1.0 / W.SR => t;
        if( T == null ) return 0.0;
        W.at( T, V, c, t ) / W.SR + p => p;
        if( p < limit ) return -0.02 * p;
        limit => float hit; 0 => p; 1 + jitter * W.r( -1, 1 ) => limit;
        return hit;
    }
}

// An arc on the mains: it strikes again in every half wave, late or not at all.
public class Arc extends Chugen
{
    100.0 => float hz; 0.12 => float miss; 0.35 => float late; 9.0 => float fade; 0.0 => float p;
    1.0 => float strike; 0.0 => float e; 0.0 => float z; 0.31 => float chaos; 0 => int lit;
    fun float tick( float x )
    {
        p + hz / W.SR => p;
        if( p >= 1 ) { p - 1 => p; 0 => lit; late * W.r( 0.4, 1.3 ) => strike; if( Math.randomf() < miss ) 2 => strike; }
        if( !lit && p > strike ) { 1 => lit; W.r( 0.5, 1 ) => e; }
        3.99 * chaos * ( 1 - chaos ) => chaos;
        e * ( 1 - fade / W.SR * 60 ) => e;
        if( p > 0.93 ) e * 0.9 => e;
        return e * ( ( chaos - 0.5 ) * 1.6 + 0.35 * Math.sin( Math.PI * p ) );
    }
}

// Contacts that bounce: a click train whose gaps shrink. bounce() starts one closing.
public class Contact extends Chugen
{
    0.0 => float gap; 0.0 => float wait; 0.0 => float a; 0 => int left; 1.0 => float sign;
    fun void bounce( float firstGapMs, float level, int times ) { firstGapMs * W.SR / 1000 => gap; 0 => wait; level => a; times => left; }
    fun float tick( float x )
    {
        if( left <= 0 ) return 0.0;
        wait - 1 => wait;
        if( wait > 0 ) return 0.0;
        gap * W.r( 0.55, 0.8 ) => gap; gap => wait; left--; -sign => sign;
        a => float out; a * W.r( 0.45, 0.8 ) => a;
        return out * sign;
    }
}

// Soft or hard overload, slightly lopsided like iron.
public class Drive extends Chugen
{
    2.0 => float d; 0.15 => float skew;
    fun float tick( float x ) { return Math.tanh( d * x + skew ) - Math.tanh( skew ); }
}

// Wave folder: the harder it is pushed, the more edges the wave gets.
public class Fold extends Chugen
{
    2.0 => float d;
    fun float tick( float x ) { return Math.sin( d * x * Math.PI / 2 ); }
}

// Holds samples and drops bits, with a hold time that may wander.
public class Hold extends Chugen
{
    4000.0 => float hz; 0.0 => float wander; 64.0 => float steps; 0.0 => float p; 0.0 => float h;
    fun float tick( float x )
    {
        p + hz * ( 1 + wander * W.r( -1, 1 ) ) / W.SR => p;
        if( p >= 1 ) { p - 1 => p; Math.round( x * steps ) / steps => h; }
        return h;
    }
}

// A stretched wire: loop with loss, stiffness (all-pass chain) and a tension that follows a curve.
public class Wire extends Chugen
{
    float T[]; float V[]; 1.0 => float c; 0.0 => float t; float d[8192]; 0 => int wr;
    0.995 => float loss; 0.4 => float bright; 0.0 => float lp; 6 => int M; 0.0 => float stiff; float s[12];
    fun void tension( float times[], float hz[], float curve ) { times @=> T; hz @=> V; curve => c; }
    fun float tick( float x )
    {
        if( T == null ) return 0.0;
        W.at( T, V, c, t ) => float f; t + 1.0 / W.SR => t;
        W.SR / f - M * ( 1 - stiff ) / ( 1 + stiff ) - 1 => float len;
        if( len < 2 ) 2 => len; if( len > 8000 ) 8000 => len;
        wr - len + 8192 => float at; Math.floor( at ) $ int => int i; at - i => float u;
        d[i % 8192] * ( 1 - u ) + d[( i + 1 ) % 8192] * u => float y;
        lp + bright * ( y - lp ) => lp; lp => y;
        for( 0 => int k; k < M; k++ ) { s[k] + stiff * y => float o; y - stiff * o => s[k]; o => y; }
        x + loss * y => d[wr]; ( wr + 1 ) % 8192 => wr;
        return y;
    }
}

// The contact of a blow: a half sine of unit area, so a longer contact is a softer blow, not a louder one.
public class Hit extends Chugen
{
    0.0 => float n; 0.0 => float len; 0.0 => float area; 0.35 => float rough;
    fun void go( float millis, float level ) { Math.max( 2, millis * W.SR / 1000 ) => len; 0 => n; level * Math.PI / 2 / len => area; }
    fun float tick( float x )
    {
        if( n >= len ) return 0.0;
        n + 1 => n;
        return area * Math.sin( Math.PI * n / len ) * ( 1 + rough * W.r( -1, 1 ) * 3 );
    }
}
