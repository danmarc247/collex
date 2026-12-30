/**
 * ComfyUI graphs for the pictures and films of the game.
 * Models: Ming Image 0.2 Design (MIT) for stills and edits, LTX-2.5 and MiniMax H3 for closed-loop silent films.
 * Nothing here is a packaged template: every graph uses multi-keyframe / two-stage / edit nodes directly.
 */
class Graph {
  nodes = {};
  add(class_type, inputs) {
    const id = String(Object.keys(this.nodes).length + 1);
    this.nodes[id] = { class_type, inputs };
    return [id, 0];
  }
}
const slot = ([id], n) => [id, n];

const ming = (g, width, height) => ({
  model: g.add('ModelSamplingFlux', {
    model: g.add('ModelAttentionBackend', {
      model: g.add('UNETLoader', {
        unet_name: 'ming_image_0.2_design_int8_convrot.safetensors',
        weight_dtype: 'default',
      }),
      attention: 'comfy kitchen attention',
    }),
    max_shift: 1.15,
    base_shift: 0.5,
    width,
    height,
  }),
  clip: g.add('CLIPLoader', {
    clip_name: 'ming_image_0.2_ling_mini_2.0_int8_convrot.safetensors',
    type: 'qwen_image',
    device: 'default',
  }),
  vae: g.add('VAELoader', { vae_name: 'ming_image_vae_bf16.safetensors' }),
});

/** A still in the 2:1 shape of a light wall; `count` candidates at once so the model loads only once. */
export function still({ prompt, seed, width = 1536, height = 768, count = 2, steps = 14 }) {
  const g = new Graph();
  const { model, clip, vae } = ming(g, width, height);
  const samples = g.add('SamplerCustomAdvanced', {
    guider: g.add('BasicGuider', { model, conditioning: g.add('CLIPTextEncode', { clip, text: prompt }) }),
    noise: g.add('RandomNoise', { noise_seed: seed }),
    sampler: g.add('KSamplerSelect', { sampler_name: 'euler' }),
    sigmas: g.add('BasicScheduler', { model, scheduler: 'simple', steps, denoise: 1 }),
    latent_image: g.add('EmptyLatentImage', { width, height, batch_size: count }),
  });
  g.add('SaveImage', { images: g.add('VAEDecode', { samples, vae }), filename_prefix: 'still' });
  return g.nodes;
}

/** Several places in one Ming load, chained via `ImageBatch` into one `SaveImage` so output order matches `items`. */
export function stillBatch(items, { width = 1536, height = 768, count = 2, steps = 14 } = {}) {
  const g = new Graph();
  const { model, clip, vae } = ming(g, width, height);
  const sampler = g.add('KSamplerSelect', { sampler_name: 'euler' });
  const sigmas = g.add('BasicScheduler', { model, scheduler: 'simple', steps, denoise: 1 });
  const latent = g.add('EmptyLatentImage', { width, height, batch_size: count });
  let combined = null;
  for (const { prompt, seed } of items) {
    const samples = g.add('SamplerCustomAdvanced', {
      guider: g.add('BasicGuider', { model, conditioning: g.add('CLIPTextEncode', { clip, text: prompt }) }),
      noise: g.add('RandomNoise', { noise_seed: seed }),
      sampler,
      sigmas,
      latent_image: latent,
    });
    const decoded = g.add('VAEDecode', { samples, vae });
    combined = combined ? g.add('ImageBatch', { image1: combined, image2: decoded }) : decoded;
  }
  g.add('SaveImage', { images: combined, filename_prefix: 'still' });
  return g.nodes;
}

/** Ming Image Edit (`TextEncodeMingImageEdit` + `SamplerLCM`): refines an existing still without re-rolling everything. */
export function edit({ prompt, seed, image, width = 1536, height = 768, steps = 12 }) {
  const g = new Graph();
  const { model, clip, vae } = ming(g, width, height);
  const source = g.add('LoadImage', { image });
  const samples = g.add('SamplerCustomAdvanced', {
    guider: g.add('BasicGuider', {
      model,
      conditioning: g.add('TextEncodeMingImageEdit', { clip, vae, prompt, 'images.image_1': source }),
    }),
    noise: g.add('RandomNoise', { noise_seed: seed }),
    sampler: g.add('SamplerLCM', { s_noise: 1.02, s_noise_end: 1, noise_clip_std: 0 }),
    sigmas: g.add('BasicScheduler', { model, scheduler: 'simple', steps, denoise: 1 }),
    latent_image: g.add('EmptyLatentImage', { width, height, batch_size: 1 }),
  });
  g.add('SaveImage', { images: g.add('VAEDecode', { samples, vae }), filename_prefix: 'edit' });
  return g.nodes;
}

/**
 * LTX-2.5 closed loop: `LTXVAddGuide` pins the same still at frame 0 and frame -1 (last frame), sampled in
 * two stages with `LTXVLatentUpsampler` x2 and decoded via `VAEDecodeTiled` to lossless PNG frames (no audio).
 */
export function ltxLoop({
  prompt,
  seed,
  image,
  width = 960,
  height = 480,
  frames = 65,
  hold = 0.85,
  middle,
}) {
  if ((frames - 1) % 8) throw new Error('LTX wants 8 n + 1 frames');
  const g = new Graph();
  const model = g.add('UNETLoader', {
    unet_name: 'ltx-2.5-22b-distilled-transformer-comfy-int8-convrot.safetensors',
    weight_dtype: 'default',
  });
  const clip = g.add('CLIPLoader', {
    clip_name: 'gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors',
    type: 'ltxv',
    device: 'default',
  });
  const vae = g.add('VAELoader', { vae_name: 'ltx-2.5-video-vae-bf16.safetensors' });
  const audioVae = g.add('VAELoader', { vae_name: 'ltx-2.5-audio-vae-bf16.safetensors' });
  const text = g.add('LTXVConditioning', {
    positive: g.add('CLIPTextEncode', { clip, text: prompt }),
    negative: g.add('CLIPTextEncode', { clip, text: '' }),
    frame_rate: 24,
  });
  const guide = (file) =>
    g.add('LTXVPreprocess', { image: g.add('LoadImage', { image: file }), img_compression: 12 });
  const ends = guide(image);
  const pins = [[ends, 0], ...(middle ? [[guide(middle), (frames - 1) / 2]] : []), [ends, -1]];
  const sampler = g.add('SamplerEulerAncestral', { eta: 0, s_noise: 1 });

  function stage(video, audio, sigmas, noise, strength) {
    let last = { positive: text, negative: slot(text, 1), latent: video };
    for (const [picture, frame_idx] of pins) {
      const pinned = g.add('LTXVAddGuide', { ...last, vae, image: picture, frame_idx, strength });
      last = { positive: pinned, negative: slot(pinned, 1), latent: slot(pinned, 2) };
    }
    const done = g.add('SamplerCustomAdvanced', {
      guider: g.add('LTXVDualCFGGuider', {
        model,
        positive: last.positive,
        negative: last.negative,
        video_cfg: 1,
        audio_cfg: 1,
      }),
      sampler,
      latent_image: g.add('LTXVConcatAVLatent', { video_latent: last.latent, audio_latent: audio }),
      sigmas: g.add('ManualSigmas', { sigmas }),
      noise: g.add('RandomNoise', { noise_seed: noise }),
    });
    const pair = g.add('LTXVSeparateAVLatent', { av_latent: done });
    const cropped = g.add('LTXVCropGuides', {
      positive: last.positive,
      negative: last.negative,
      latent: pair,
    });
    return [slot(cropped, 2), slot(pair, 1)];
  }

  const empty = g.add('EmptyLTXVLatentVideo', {
    width: width / 2,
    height: height / 2,
    length: frames,
    batch_size: 1,
  });
  const quiet = g.add('LTXVEmptyLatentAudio', {
    audio_vae: audioVae,
    frame_rate: 24,
    frames_number: frames,
    batch_size: 1,
  });
  const [small, audio] = stage(
    empty,
    quiet,
    '1.0, 0.99375, 0.9875, 0.98125, 0.975, 0.909375, 0.725, 0.421875, 0.0',
    seed,
    hold,
  );
  const large = g.add('LTXVLatentUpsampler', {
    samples: small,
    vae,
    upscale_model: g.add('LatentUpscaleModelLoader', {
      model_name: 'ltx-2.5-latent-spatial-upscaler-x2-bf16-1.0.safetensors',
    }),
  });
  const [film] = stage(large, audio, '0.85, 0.7250, 0.4219, 0.0', seed + 1, 1);
  const images = g.add('VAEDecodeTiled', {
    samples: film,
    vae,
    tile_size: 512,
    overlap: 64,
    temporal_size: 64,
    temporal_overlap: 16,
  });
  const movie = g.add('CreateVideo', { images, fps: 24.0, bit_depth: 8 });
  g.add('SaveVideo', {
    video: movie,
    filename_prefix: 'loop',
    format: 'auto',
    'format.codec': 'auto',
  });
  return g.nodes;
}

/**
 * MiniMax H3 closed loop: `MiniMaxH3ImageToVideo` pins the same still as BOTH `first_frame` and `last_frame`
 * (FL2V mode) with the 8-step turbo LoRA and `res_multistep`, saving lossless PNG frames directly (no audio).
 */
export function minimaxLoop({ prompt, seed, image, width = 960, height = 480, frames = 73, steps = 8 }) {
  if ((frames - 5) % 17) throw new Error('MiniMax H3 wants 17 n + 5 frames (e.g. 73, 90, 107, 124)');
  const g = new Graph();
  const unet = g.add('UNETLoader', {
    unet_name: 'minimax_h3_fl2va_pruned_int8_convrot.safetensors',
    weight_dtype: 'default',
  });
  const model = g.add('LoraLoaderModelOnly', {
    model: unet,
    lora_name: 'minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors',
    strength_model: 1.0,
  });
  const clip = g.add('CLIPLoader', {
    clip_name: 'qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors',
    type: 'minimax',
    device: 'default',
  });
  const vae = g.add('VAELoader', { vae_name: 'minimax_h3_video_vae_int8_convrot.safetensors' });
  const stillImg = g.add('LoadImage', { image });
  const scene = g.add('MiniMaxH3ImageToVideo', {
    clip,
    vae,
    prompt,
    width,
    height,
    length: frames,
    first_frame: stillImg,
    last_frame: stillImg,
  });
  const samples = g.add('SamplerCustomAdvanced', {
    noise: g.add('RandomNoise', { noise_seed: seed }),
    guider: g.add('BasicGuider', { model, conditioning: scene }),
    sampler: g.add('KSamplerSelect', { sampler_name: 'res_multistep' }),
    sigmas: g.add('BasicScheduler', { model, scheduler: 'simple', steps, denoise: 1.0 }),
    latent_image: slot(scene, 1),
  });
  const images = g.add('VAEDecode', { samples, vae });
  const movie = g.add('CreateVideo', { images, fps: 24.0, bit_depth: 8 });
  g.add('SaveVideo', {
    video: movie,
    filename_prefix: 'loop',
    format: 'auto',
    'format.codec': 'auto',
  });
  return g.nodes;
}

export const loop = ltxLoop;
