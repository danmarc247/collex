// Fixed-seed, mono SuperCollider non-realtime score. The driver folds the tail over the start.
(
var options = ServerOptions.new.numOutputBusChannels_(1).numInputBusChannels_(0).sampleRate_(48000);
var kind = "WORLD_TEXTURE".getenv.asInteger;
var output = "WORLD_WAV".getenv;
var fixedSeed = 11971 + (kind * 3289);
var rain = SynthDef(\surfaceRain, { |surface=0|
    var tick, fine, room, drops, sig, freqs, decay, density;
    RandID.ir(0);
    RandSeed.ir(1, fixedSeed);
    density = Select.kr(surface, [83, 163, 57, 2.8]) * LFNoise2.kr(0.65).range(0.72, 1.24);
    freqs = Select.kr(surface, [1.0, 0.48, 1.7, 0.76]);
    decay = Select.kr(surface, [1.0, 0.33, 1.55, 1.31]);
    tick = Dust2.ar(density);
    fine = Decay2.ar(Dust2.ar(density * 4.7), 0.00055, 0.009) * WhiteNoise.ar(0.46);
    drops = DynKlank.ar(`[[582, 1379, 2413, 3991, 5797], [0.7, 0.54, 0.42, 0.33, 0.19],
        [0.054, 0.038, 0.031, 0.022, 0.015]], tick * 0.2, freqs, 0, decay);
    room = CombC.ar(drops, 0.08, 0.0257, 0.24) * Select.kr(surface, [0.1, 0.06, 0.11, 0.29]);
    sig = drops + room + BPF.ar(fine, 1260 * freqs, 0.92);
    Out.ar(0, LeakDC.ar(LPF.ar(sig, 7900)));
});
var atmosphere = SynthDef(\shaftWeather, { |thunder=0|
    var pulse, air, tube, rumble, roll, sig;
    RandID.ir(0);
    RandSeed.ir(1, fixedSeed);
    pulse = LFNoise2.kr(0.61).range(0.1, 0.92);
    air = HPF.ar(PinkNoise.ar, 48) * pulse;
    tube = BPF.ar(air, LFNoise2.kr(0.48).range(177, 386), 0.29)
        + BPF.ar(air, LFNoise2.kr(0.24).range(360, 613), 0.52) * 0.39;
    tube = tube + (CombC.ar(tube, 0.19, 0.107, 0.51) * 0.21);
    roll = EnvGen.kr(Env([0, 0, 0.94, 0.37, 0.45, 0],
        [0.84, 0.41, 0.67, 0.44, 2.47], [0, -2, -3, 0, -3]));
    rumble = LPF.ar(HPF.ar(BrownNoise.ar, 25), 106 * LFNoise2.kr(0.83).range(0.53, 1.89)) * roll;
    rumble = rumble + BPF.ar(PinkNoise.ar, 195, 0.62) * roll.squared * 0.35;
    sig = Select.ar(thunder, [tube + (air * 0.08), (tube * 0.12) + (rumble * 1.4)]);
    Out.ar(0, LeakDC.ar(sig));
});
var synth = if(kind < 4, { rain }, { atmosphere });
var setting = if(kind < 4, { [\surface, kind] }, { [\thunder, kind - 4] });
Score([
    [0, ['/d_recv', synth.asBytes]],
    [0, ['/s_new', synth.name, 1000, 0, 0] ++ setting],
    [6.45, ['/c_set', 0, 0]]
]).recordNRT(outputFilePath: output, sampleRate: 48000, headerFormat: "WAV",
    sampleFormat: "float", options: options, duration: 6.45, action: { 0.exit });
)
