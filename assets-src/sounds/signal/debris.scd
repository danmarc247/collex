// Non-realtime SuperCollider score: scattering fragments, or a spectral smear of a recording. Seed and settings by environment.
(
var e = { |key, other| (key.getenv ? other.asString).asFloat };
var out = "SIG_OUT".getenv, input = "SIG_IN".getenv;
var dur = e.("SIG_DUR", 1), seed = e.("SIG_SEED", 1).asInteger;
var options = ServerOptions.new.numOutputBusChannels_(2).numInputBusChannels_(0).sampleRate_(48000).memSize_(65536);
var setup = { RandID.ir(0); RandSeed.ir(1, seed) };
// Chips: each impulse rings one of six small bodies at its own place in the stereo field, then a broken comb.
var debris = SynthDef(\debris, { |rate0=300, rate1=8, tune=1, hold=9000, decay=1, comb=0.013|
    var rate, sig;
    setup.value;
    rate = XLine.kr(rate0, rate1, dur);
    sig = Mix.fill(6, { |i|
        var tick = Dust2.ar(rate / 6) * LFNoise1.kr(9).range(0.3, 1);
        var hz = tune * [610, 1170, 1930, 2870, 4310, 6350].at(i) * Rand(0.93, 1.07);
        var chip = DynKlank.ar(`[[1, 1.59, 2.83], [1, 0.6, 0.4], decay * [0.045, 0.028, 0.012]], tick, hz);
        Pan2.ar(chip + (tick * 0.4), LFNoise0.kr(23).range(-0.95, 0.95))
    });
    sig = sig + (Latch.ar(sig, Impulse.ar(hold * LFNoise0.kr(31).range(0.35, 1))) * 0.8);
    sig = sig + CombC.ar(sig, 0.05, comb * [1, 1.09], 0.19, 0.4);
    Out.ar(0, LeakDC.ar((sig * 1.6).tanh) * Line.kr(1, 0, dur, doneAction: 0).squared);
});
// Smear: bins swap places and freeze in turns, then two chirped phasers.
var smear = SynthDef(\smear, { |buf=0, wipe=0.3, width=0.2, stick=3|
    var in, chain, sig;
    setup.value;
    in = PlayBuf.ar(2, buf, 1);
    sig = in.collect({ |ch, i|
        chain = FFT(LocalBuf(1024), ch);
        chain = PV_BinScramble(chain, wipe, width, Dust.kr(12));
        chain = PV_MagFreeze(chain, LFPulse.kr(stick, i * 0.31, 0.45));
        IFFT(chain)
    });
    sig = AllpassC.ar(sig, 0.02, LFTri.kr([0.7, 0.9], 0, 0.004, 0.006), 0.06) + (sig * 0.8);
    Out.ar(0, LeakDC.ar(sig));
});
var def = if(input.notNil, { smear }, { debris });
var args = if(input.notNil,
    { [\buf, 0, \wipe, e.("SIG_WIPE", 0.3), \width, e.("SIG_WIDTH", 0.2), \stick, e.("SIG_STICK", 3)] },
    { [\rate0, e.("SIG_R0", 300), \rate1, e.("SIG_R1", 8), \tune, e.("SIG_TUNE", 1), \hold, e.("SIG_HOLD", 9000),
       \decay, e.("SIG_DECAY", 1), \comb, e.("SIG_COMB", 0.013)] });
Score([[0, ['/d_recv', def.asBytes]]]
    ++ if(input.notNil, { [[0, ['/b_allocRead', 0, input]]] }, { [] })
    ++ [[0.001, ['/s_new', def.name, 1000, 0, 0] ++ args], [dur, ['/c_set', 0, 0]]]
).recordNRT(oscFilePath: out ++ ".osc", outputFilePath: out, sampleRate: 48000, headerFormat: "WAV", sampleFormat: "float",
    options: options, duration: dur, action: { 0.exit });
)
