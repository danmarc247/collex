/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
	forbidden: [
		{
			name: 'no-circular',
			severity: 'error',
			comment: 'Avoid circular dependencies across source modules.',
			from: { path: '^src/' },
			to: { circular: true },
		},
		{
			name: 'sim-no-three',
			severity: 'error',
			comment: 'AGENTS.md Rule 5: src/sim must never import three.',
			from: { path: '^src/sim/' },
			to: { path: '^node_modules/three' },
		},
		{
			name: 'sim-no-engine-or-game',
			severity: 'error',
			comment: 'src/sim is pure simulation and must not import src/engine or src/game.',
			from: { path: '^src/sim/' },
			to: { path: '^src/(engine|game)/' },
		},
		{
			name: 'engine-no-game',
			severity: 'error',
			comment: 'src/engine is reusable infrastructure and must not depend on src/game.',
			from: { path: '^src/engine/' },
			to: { path: '^src/game/' },
		},
		{
			name: 'engine-no-sim',
			severity: 'error',
			comment: 'src/engine is reusable infrastructure and must not depend on src/sim (shared vocabulary and protocol contracts live in src/shared).',
			from: { path: '^src/engine/' },
			to: { path: '^src/sim/' },
		},
		{
			name: 'shared-no-outer',
			severity: 'error',
			comment: 'src/shared holds zero-dependency shared types and vocabularies and must not import src/sim, src/engine, src/game, three, or external packages.',
			from: { path: '^src/shared/' },
			to: { path: '^(src/(sim|engine|game)/|node_modules/)' },
		},
		{
			name: 'view-no-hud',
			severity: 'error',
			comment: 'src/game/view renders ECS/world state and should not depend on src/game/hud.',
			from: { path: '^src/game/view/' },
			to: { path: '^src/game/hud/' },
		},
		{
			name: 'no-webgl-legacy-three-root',
			severity: 'error',
			comment: 'AGENTS.md Rule 1: import from three/webgpu, three/tsl, or three/addons/* only.',
			from: { path: '^src/' },
			to: { path: '^node_modules/three/build/three\\.(module|cjs|core)\\.js$' },
		},
		{
			name: 'no-dev-deps-in-src',
			severity: 'error',
			comment: 'Production src/ modules must not import devDependencies.',
			from: { path: '^src/' },
			to: { dependencyTypes: ['npm-dev'] },
		},
	],
	options: {
		doNotFollow: {
			path: 'node_modules',
		},
		tsPreCompilationDeps: true,
		tsConfig: {
			fileName: 'tsconfig.json',
		},
		enhancedResolveOptions: {
			exportsFields: ['exports'],
			conditionNames: ['import', 'require', 'node', 'default', 'types'],
		},
	},
};
