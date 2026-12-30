const fs = require('node:fs');
const path = require('node:path');
const adapters = require('./engineering/policies/library-adapters.json');
const escapePath = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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
			pathNot: allowed.map((entry) => '^' + escapePath(entry) + (entry.endsWith('/') ? '' : '$')),
		} : {}),
	},
	to: { path: libraryPath(pkg) },
}));

function walkTsFiles(dir) {
	return fs
		.readdirSync(dir, { withFileTypes: true })
		.flatMap((entry) => {
			const full = path.join(dir, entry.name);
			return entry.isDirectory() ? walkTsFiles(full) : entry.name.endsWith('.ts') ? [full] : [];
		})
		.sort();
}

function stripComments(text) {
	return text
		.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
		.replace(/(^|[^:'"`\\])\/\/.*$/gm, (_m, pre) => pre);
}

// Keep HUD screen discovery in sync with tests/unit/architecture/boundaries.test.ts.
const HUD_SCREEN_MARKER = /\bcreateDialog\(\s*\{|\brole:\s*['"]dialog['"]|class:\s*['"]minimap-overlay['"]/;

function discoverHudScreenPattern(rootDir) {
	const hudDir = path.join(rootDir, 'src', 'game', 'hud');
	if (!fs.existsSync(hudDir)) return '(?!)';
	const dialogShell = path.join(hudDir, 'dialog.ts');
	const screens = walkTsFiles(hudDir)
		.filter((file) => {
			if (file === dialogShell) return false;
			const code = stripComments(fs.readFileSync(file, 'utf8'));
			return HUD_SCREEN_MARKER.test(code);
		})
		.map((file) => path.relative(hudDir, file).split(path.sep).join('/'));
	if (screens.length === 0) return '(?!)';
	return `^src/game/hud/(?:${screens.map(escapePath).join('|')})$`;
}

// Dialog factories and the local map communicate through HUD callbacks.
const screenModule = discoverHudScreenPattern(__dirname);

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
			from: { path: '^src/game/', pathNot: '^src/game/(contracts/simTransport|game/reviewStart|game/reviewCrossfade)\\.ts$' },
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
			comment: 'Only the 3D figure and the debug menu read view data in the HUD.',
			from: { path: '^src/game/hud/', pathNot: '^src/game/hud/(character/rigViewport/|debug/)' },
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
			from: { path: '^src/sim/(create\\.ts|step\\.ts|save(?:/|\\.ts$)|world/sim\\.ts|systems/flow(?:/|\\.ts$))' },
			to: { path: '^src/sim/(?:sectors/sector[0-9]|systems/(?:sector|act)[0-9]|enemies/(?:sector|act)[0-9]|level/(?:hubs/|prologueCorridor))' },
		},
		{
			name: 'core-game-no-direct-sector-imports',
			severity: 'error',
			comment: 'Core game loop and HUD sync must interact with sectors through src/sim/content or src/game/sectors/registry rather than direct sector/hub/enemy imports.',
			from: { path: '^src/game/(?:game|hudSync)(?:/|\\.ts$)' },
			to: { path: '^src/(?:(?:sim|game)/sectors/sector[0-9]|sim/(?:systems/(?:sector|act)[0-9]|enemies/(?:sector|act)[0-9]|level/hubs/))' },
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
