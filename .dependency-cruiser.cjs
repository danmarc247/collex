const adapters = require('./engineering/policies/library-adapters.json');
const escapePath = (path) => path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Match resolved files, including package subpaths, type declarations and D3 subpackages.
function libraryPath(pkg) {
	if (pkg === 'd3') return '^node_modules/d3(?:/|-)';
	if (pkg === 'three/webgpu') return '^node_modules/three/build/three\\.webgpu(?:\\.|$)';
	return '^(?:node_modules/)?' + escapePath(pkg) + '(?:/|$)';
}

const adapterRules = Object.entries(adapters).map(([pkg, allowed]) => ({
	name: 'adapter-' + pkg.replace(/[^a-z0-9-]+/g, '-'),
	severity: 'error',
	from: {
		path: '^src/',
		...(allowed.length ? {
			pathNot: allowed.map(path => '^' + escapePath(path) + (path.endsWith('/') ? '' : '$')),
		} : {}),
	},
	to: { path: libraryPath(pkg) },
}));

// Dialog factories and the local map communicate through HUD callbacks.
const screenModule = '^src/game/hud/(menus/(title|pause|dead)|settings|inventory/panel|stations/index|worldMap|debugAtlas|minimap/overlay|conversation|skillLoadoutPanel|stashPanel/panel|hubBountyPanel/panel|telemetryWallPanel/panel|stations/calibrationBench/panel)\\.ts$';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
	forbidden: [
		...adapterRules,
		{
			name: 'game-uses-local-session',
			severity: 'error',
			from: { path: '^src/game/', pathNot: '^src/game/contracts/simTransport\\.ts$' },
			to: { path: '^src/sim/(step|commands|systems/operatorSignatures)\\.ts$' },
		},
		{
			name: 'presentation-uses-observations',
			severity: 'error',
			from: { path: '^src/game/', pathNot: '^src/game/(contracts/simTransport|game/reviewStart)\\.ts$' },
			to: { path: '^src/sim/world/traits(\\.ts|/)', dependencyTypesNot: ['type-only'] },
		},
		{
			name: 'sim-usage-write-only',
			severity: 'error',
			from: { path: '^src/sim/', pathNot: '^src/sim/core/usage\\.ts$' },
			to: { path: '^src/shared/usage\\.ts$' },
		},
		{
			name: 'hud-screens-no-cross-imports',
			severity: 'error',
			from: { path: screenModule },
			to: { path: screenModule },
		},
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
			name: 'hud-three-preview-only',
			severity: 'error',
			from: { path: '^src/game/hud/', pathNot: '^src/game/hud/character/rigViewport/' },
			to: { path: '^node_modules/three/' },
		},
		{
			name: 'hud-no-story',
			severity: 'error',
			comment: 'Story visits and isolated debug samples enter the HUD through the running game.',
			from: { path: '^src/game/hud/' },
			to: { path: '^src/game/story/' },
		},
		{
			name: 'view-no-hud',
			severity: 'error',
			comment: 'src/game/view renders ECS/world state and should not depend on src/game/hud.',
			from: { path: '^src/game/view/' },
			to: { path: '^src/game/hud/' },
		},
		{
			name: 'view-no-story',
			severity: 'error',
			comment: 'Views draw world state; story reaches the player through the running game.',
			from: { path: '^src/game/view/' },
			to: { path: '^src/game/story/' },
		},
		{
			name: 'story-no-projection',
			severity: 'error',
			comment: 'The story runtime knows neither the HUD nor the 3D view.',
			from: { path: '^src/game/story/' },
			to: { path: '^src/game/(hud|view)/' },
		},
		{
			name: 'hud-view-readers-only',
			severity: 'error',
			comment: 'Only the 3D figure, the boss name, the map art and the debug menu read view data in the HUD.',
			from: { path: '^src/game/hud/', pathNot: '^src/game/hud/(character/rigViewport/|debug/|bossName\\.ts$|worldMap\\.ts$)' },
			to: { path: '^src/game/view/' },
		},
		{
			name: 'no-webgl-legacy-three-root',
			severity: 'error',
			comment: 'AGENTS.md Rule 1: import from three/webgpu, three/tsl, or three/addons/* only.',
			from: { path: '^src/' },
			to: {
				path: '^node_modules/three/',
				pathNot: ['^node_modules/three/build/three\\.(webgpu|tsl)\\.js$', '^node_modules/three/examples/jsm/'],
			},
		},
		{
			name: 'no-dev-deps-in-src',
			severity: 'error',
			comment: 'Production src/ modules must not import devDependencies.',
			from: { path: '^src/' },
			to: { dependencyTypes: ['npm-dev'] },
		},
		{
			name: 'core-sim-no-direct-sector-hub-zone-imports',
			severity: 'error',
			comment: 'Core simulation modules must interact with concrete sectors, hubs, and prologue zones through src/sim/content contracts/registry rather than direct imports.',
			from: { path: '^src/sim/(create|step|save|world/sim)\\.ts$|^src/sim/systems/flow\\.ts$' },
			to: { path: '^src/sim/(systems/(sector|act)[0-9]|enemies/(sector|act)[0-9]|level/hubs/|level/prologueCorridor)' },
		},
		{
			name: 'core-game-no-direct-sector-imports',
			severity: 'error',
			comment: 'Core game loop and HUD sync must interact with sectors through src/sim/content registry rather than direct sector/hub/enemy imports.',
			from: { path: '^src/game/(game|hudSync)\\.ts$' },
			to: { path: '^src/sim/(systems/(sector|act)[0-9]|enemies/(sector|act)[0-9]|level/hubs/)' },
		},
	],
	options: {
		doNotFollow: {
			path: 'node_modules',
		},
		tsPreCompilationDeps: true,
		preserveSymlinks: true,
		tsConfig: {
			fileName: 'tsconfig.json',
		},
		enhancedResolveOptions: {
			exportsFields: ['exports'],
			conditionNames: ['import', 'require', 'node', 'default', 'types'],
		},
	},
};
