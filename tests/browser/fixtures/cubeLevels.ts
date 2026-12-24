/**
 * Watches one WebGL 2 context for cube maps that are sampled before all their mip levels were written.
 * Chromium fills such levels with black and says nothing. Firefox warns on every one of them.
 */

const FACES = 6;

interface Cube {
  levels: number;
  /** One entry per face and level that a pass, a clear or `generateMipmap` has filled. */
  written: Set<string>;
}

export function watchCubeLevels(gl: WebGL2RenderingContext): { unwritten: string[]; sampled: number } {
  const cubes = new Map<WebGLTexture, Cube>();
  const attached = new Map<WebGLFramebuffer, { cube: Cube; face: number; level: number }>();
  const report = { unwritten: [] as string[], sampled: 0 };
  const bound = () => cubes.get(gl.getParameter(gl.TEXTURE_BINDING_CUBE_MAP));

  const after = <K extends keyof WebGL2RenderingContext>(name: K, run: (args: never[]) => void) => {
    const original = gl[name] as (...args: unknown[]) => unknown;
    (gl as unknown as Record<string, unknown>)[name as string] = (...args: unknown[]) => {
      const result = original.apply(gl, args);
      run(args as never[]);
      return result;
    };
  };
  const fill = () => {
    const target = attached.get(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING));
    if (target) target.cube.written.add(`${target.face}/${target.level}`);
  };
  const checkSamplers = () => {
    const program = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram;
    const unit = gl.getParameter(gl.ACTIVE_TEXTURE) as number;
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const info = gl.getActiveUniform(program, i);
      if (info?.type !== gl.SAMPLER_CUBE) continue;
      const location = gl.getUniformLocation(program, info.name);
      if (!location) continue;
      gl.activeTexture(gl.TEXTURE0 + gl.getUniform(program, location));
      const cube = bound();
      if (!cube) continue;
      report.sampled++;
      const missing = cube.levels * FACES - cube.written.size;
      if (missing > 0) report.unwritten.push(`${info.name}: ${missing} of ${cube.levels * FACES} faces`);
    }
    gl.activeTexture(unit);
  };

  after('texStorage2D', ([target, levels]: number[]) => {
    const texture = gl.getParameter(gl.TEXTURE_BINDING_CUBE_MAP) as WebGLTexture | null;
    if (target === gl.TEXTURE_CUBE_MAP && texture)
      cubes.set(texture, { levels: levels ?? 1, written: new Set() });
  });
  after('generateMipmap', ([target]: number[]) => {
    const cube = target === gl.TEXTURE_CUBE_MAP ? bound() : undefined;
    if (!cube) return;
    for (let face = 0; face < FACES; face++)
      for (let level = 1; level < cube.levels; level++) cube.written.add(`${face}/${level}`);
  });
  after('framebufferTexture2D', (args: unknown[]) => {
    const [, attachment, target, texture, level] = args as [number, number, number, WebGLTexture, number];
    const cube = cubes.get(texture);
    if (attachment !== gl.COLOR_ATTACHMENT0 || !cube) return;
    const buffer = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer;
    attached.set(buffer, { cube, face: target - gl.TEXTURE_CUBE_MAP_POSITIVE_X, level });
  });
  after('clear', fill);
  after('clearBufferfv', fill);
  for (const draw of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'] as const)
    after(draw, () => {
      checkSamplers();
      fill();
    });
  return report;
}
