package collex.architecture_test

import data.collex.architecture
import rego.v1

test_layer_boundaries if {
	edges := [
		{"from": "src/game/hud/debug/inkTab.ts", "to": "src/game/story/narrator.ts"},
		{"from": "src/game/hud/debug/inkTab.ts", "to": "src/game/contracts/narrator.ts"},
		{"from": "src/engine/x.ts", "to": "src/sim/step.ts"},
		{"from": "src/engine/x.ts", "to": "src/game/game/index.ts"},
		{"from": "src/game/view/x.ts", "to": "src/game/hud/x.ts"},
		{"from": "src/game/hud/x.ts", "to": "node_modules/three/build/three.webgpu.js"},
		{"from": "src/sim/x.ts", "to": "three/tsl"},
		{"from": "src/sim/x.ts", "to": "src/engine/x.ts"},
		{"from": "src/sim/x.ts", "to": "src/game/game/index.ts"},
		{"from": "src/engine/x.ts", "to": "src/shared/x.ts"},
		{"from": "src/game/hud/character/rigViewport/x.ts", "to": "three/webgpu"},
		{"from": "src/game/view/x.ts", "to": "src/game/story/x.ts"},
		{"from": "src/game/story/x.ts", "to": "src/game/view/x.ts"},
		{"from": "src/game/hud/x.ts", "to": "src/game/view/x.ts"},
		{"from": "src/game/hud/worldMap.ts", "to": "src/game/view/x.ts"},
		{"from": "src/game/hud/character/rigViewport/x.ts", "to": "src/game/view/x.ts"},
		{"from": "src/game/hud/debug/x.ts", "to": "src/game/view/x.ts"},
	]
	violations := architecture.derived_violations with input as {"static_dependency_paths": edges}
	count(violations) == 12
	{v.rule | some v in violations} == {"sim-no-three", "sim-no-engine-or-game", "engine-no-game", "engine-no-sim", "view-no-hud", "hud-no-story", "hud-three-preview-only", "view-no-story", "story-no-projection", "hud-view-readers-only"}
}

test_three_entry_points if {
	architecture.legacy_three_import("three/src/Three.WebGPU.js")
	architecture.legacy_three_import("node_modules/three/src/renderers/webgpu/WebGPURenderer.js")
	architecture.legacy_three_import("node_modules/three/build/three.module.js")
	not architecture.legacy_three_import("node_modules/three/build/three.webgpu.js")
	not architecture.legacy_three_import("node_modules/three/build/three.tsl.js")
	not architecture.legacy_three_import("node_modules/three/examples/jsm/loaders/GLTFLoader.js")
	not architecture.legacy_three_import("three/addons/loaders/GLTFLoader.js")
	not architecture.legacy_three_import("three/webgpu")
	not architecture.legacy_three_import("three/tsl")
}

test_shared_classification if {
	architecture.is_known_file("src/shared/tilesets.ts")
	architecture.layer_for_file("src/shared/tilesets.ts") == "shared"
}

test_shared_no_outer if {
	edges := [
		{"from": "src/shared/x.ts", "to": "src/sim/step.ts"},
		{"from": "src/shared/x.ts", "to": "src/engine/x.ts"},
		{"from": "src/shared/x.ts", "to": "src/game/flow.ts"},
		{"from": "src/shared/x.ts", "to": "node_modules/three/build/three.webgpu.js"},
		{"from": "src/shared/x.ts", "to": "src/shared/y.ts"},
	]
	violations := architecture.derived_violations with input as {"static_dependency_paths": edges}
	count(violations) == 4
	{v.rule | some v in violations} == {"shared-no-outer"}
}
