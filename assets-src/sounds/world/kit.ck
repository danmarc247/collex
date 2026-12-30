@import "world.ck"
// Layers shared by the Sector scores. Each is a function to spork; it lives until its sound has gone.
public class Kit
{
    static Gain @ out; static dur END;
    fun static void init() { new Gain @=> out; 2::second => END; }

    // A blow on a body: one impulse, shaped by how hard the striker is (ms of contact).
    fun static void strike( float hz[], float t60[], float amp[], float tune, float damp, float level, float contact )
    {
        Hit h => Body b => out; b.set( hz, t60, amp, tune, damp ); h.go( contact, level ); END => now;
    }
    // A stressed part beds in at an increasing rate. Two close, irregular partials keep it
    // audible through the wideband impact sounds without a separate increase in file loudness.
    fun static void strain(float t, float hz, float tune, float level)
    {
        SinOsc edgeA => Gain bank => Env e => out;
        SinOsc edgeB => bank;
        Noise n => Sweep band => bank;
        .66 => edgeA.gain; .25 => edgeB.gain; .40 => n.gain;
        band.set([0., t], [hz * .90, hz * 1.10], 1., 9., 1);
        e.set([0., .012, t * .3, t * .82, t], [0., level * .78, level * .65, level, 0.], 1.);
        W.r(.985, 1.015) * tune => float p;
        now => time start;
        while (now < start + t::second) {
            (now - start) / (t::second) => float u;
            hz * p * (.92 + .16 * u * u + .009 * Math.sin(u * 39)) => edgeA.freq;
            edgeA.freq() * (1.045 + .012 * Math.sin(u * 27)) => edgeB.freq;
            1::ms => now;
        }
    }

    // Air: noise through a moving filter under a curve.
    fun static void air( float T[], float V[], float fT[], float hz[], float q, int mode, float c )
    {
        Noise n => Sweep s => Env e => out; s.set( fT, hz, 1.5, q, mode ); e.set( T, V, c ); END => now;
    }
    // Low push: a sine that sinks, slightly driven.
    fun static void push( float T[], float V[], float hz0, float hz1, float over, float drive )
    {
        SinOsc s => Drive d => Env e => Gain g => out; drive => d.d; .42 => g.gain; e.set( T, V, 2. );
        now => time t0;
        while( now < t0 + END ) { hz1 + ( hz0 - hz1 ) * Math.exp( ( t0 - now ) / second / over ) => s.freq; 0.5::ms => now; }
    }
    // Relay: contacts bounce on a small steel can, the coil knocks below.
    fun static void relay( float gapMs, int times, float tune, float level )
    {
        Contact c => Body b => Gain g => out; level * 0.5 => g.gain;
        b.set( [410., 1320., 2210., 3480., 5120., 7350.], [.03, .035, .03, .022, .014, .008], [.9, .8, .7, .6, .4, .25], tune, 1. );
        c.bounce( gapMs, 1.0, times ); 400::ms => now;
    }
    // Contactor chatter: the coil pulls in and drops out with the mains, faster and faster or dying.
    fun static void chatter( float T[], float hz[], float level[], float tune )
    {
        Slip s => Body b => Drive d => Env e => out; 2.2 => d.d; s.rate( T, hz, 1., .22 );
        b.set( [180., 640., 1490., 2530., 4100.], [.03, .02, .018, .012, .008], [.8, .8, .7, .55, .3], tune, 1. );
        e.set( T, level, 1. ); END => now;
    }
    // Bubbles under a skin of water.
    fun static void water( float T[], float perSecond[], float lo, float hi, float level )
    {
        Swarm s => out; s.rate( T, perSecond, 1. ); s.tones( lo, hi, .01, .02 );
        1 => s.bubble; .035 => s.rise; 1.6 => s.power; level * .8 => s.level; END => now;
    }
    // Grit, splinters, sparks: short partials without pitch of their own.
    fun static void grit( float T[], float perSecond[], float lo, float hi, float dLo, float dHi, float hiss, float level )
    {
        Swarm s => out; s.rate( T, perSecond, 1. ); s.tones( lo, hi, dLo, dHi );
        hiss => s.hiss; 2.6 => s.power; level => s.level; END => now;
    }
    // Something heavy drags: stick and slip through a body.
    fun static void drag( float T[], float hz[], float level[], float bodyHz[], float t60[], float amp[], float tune, float jitter, float drive )
    {
        Slip s => Body b => Drive d => Env e => out; s.rate( T, hz, 1., jitter ); drive => d.d;
        b.set( bodyHz, t60, amp, tune, 1. ); e.set( T, level, 1. ); END => now;
    }
}
