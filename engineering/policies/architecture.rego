package collex.architecture

import rego.v1

# Explicit allowlist of pure-prose documentation files.
# Never treat the `.md` extension alone as inert.
pure_prose_candidates := {
	"INTENTION.md",
	"INSTALL-TOOLCHAIN.md",
	"README.md",
}

is_pure_prose_candidate(file) if {
	file in pure_prose_candidates
}

is_openspec_file(file) if {
	startswith(file, "openspec/")
}

is_engineering_guidance_file(file) if {
	file == "AGENTS.md"
}

is_engineering_guidance_file(file) if {
	startswith(file, ".agents/skills/")
}

is_engineering_policy_file(file) if {
	startswith(file, "engineering/policies/")
}

is_engineering_policy_file(file) if {
	startswith(file, "engineering/schemas/")
}

is_engineering_policy_file(file) if {
	startswith(file, "engineering/fixtures/")
}

is_sim_file(file) if {
	startswith(file, "src/sim/")
}

is_shared_file(file) if {
	startswith(file, "src/shared/")
}

is_sim_tuning_file(file) if {
	file == "src/sim/tuning/index.ts"
}

is_sim_tuning_file(file) if {
	startswith(file, "src/sim/tuning/")
	endswith(file, ".ts")
}

is_hud_css_file(file) if {
	startswith(file, "src/game/hud/")
	endswith(file, ".css")
}

is_hud_code_file(file) if {
	startswith(file, "src/game/hud/")
	not endswith(file, ".css")
}

is_view_file(file) if {
	startswith(file, "src/game/view/")
}

is_story_source_file(file) if {
	startswith(file, "story/")
	endswith(file, ".ink")
}

is_story_runtime_file(file) if {
	startswith(file, "src/game/story/")
}

is_asset_manifest_or_src_file(file) if {
	file == "src/engine/assets/manifest.ts"
}

is_asset_manifest_or_src_file(file) if {
	startswith(file, "assets-src/")
}

is_public_asset_file(file) if {
	startswith(file, "public/assets/")
}

is_engine_file(file) if {
	startswith(file, "src/engine/")
	file != "src/engine/assets/manifest.ts"
}

is_game_other_file(file) if {
	startswith(file, "src/game/")
	not is_hud_css_file(file)
	not is_hud_code_file(file)
	not is_view_file(file)
	not is_story_runtime_file(file)
}

is_package_manifest_file(file) if {
	file in {"package.json", "package-lock.json"}
}

is_tsconfig_file(file) if {
	file in {"tsconfig.json", "tsconfig.src.json", "tsconfig.sim.json"}
}

is_unit_test_file(file) if {
	startswith(file, "tests/unit/")
}

is_browser_test_file(file) if {
	startswith(file, "tests/browser/")
}

is_e2e_test_file(file) if {
	startswith(file, "tests/e2e/")
}

is_script_file(file) if {
	startswith(file, "scripts/")
}

is_support_src_file(file) if {
	file == "src/build.ts"
}

is_support_src_file(file) if {
	startswith(file, "src/types/")
}

is_support_src_file(file) if {
	file == "engineering/sim-globals.d.ts"
}

is_tooling_config_file(file) if {
	file in {
		".dependency-cruiser.cjs",
		"vitest.config.ts",
		"vitest.browser.config.ts",
		"playwright.config.ts",
		"vite.config.ts",
		"index.html",
		"nx.json",
	}
}

is_known_file(file) if {
	is_openspec_file(file)
} else if {
	is_engineering_guidance_file(file)
} else if {
	is_engineering_policy_file(file)
} else if {
	is_sim_file(file)
} else if {
	is_shared_file(file)
} else if {
	is_hud_css_file(file)
} else if {
	is_hud_code_file(file)
} else if {
	is_view_file(file)
} else if {
	is_story_source_file(file)
} else if {
	is_story_runtime_file(file)
} else if {
	is_asset_manifest_or_src_file(file)
} else if {
	is_public_asset_file(file)
} else if {
	is_engine_file(file)
} else if {
	is_game_other_file(file)
} else if {
	is_package_manifest_file(file)
} else if {
	is_tsconfig_file(file)
} else if {
	is_unit_test_file(file)
} else if {
	is_browser_test_file(file)
} else if {
	is_e2e_test_file(file)
} else if {
	is_script_file(file)
} else if {
	is_support_src_file(file)
} else if {
	is_tooling_config_file(file)
}

layer_for_file(file) := "sim" if {
	is_sim_file(file)
} else := "shared" if {
	is_shared_file(file)
} else := "assets" if {
	is_asset_manifest_or_src_file(file)
} else := "assets" if {
	is_public_asset_file(file)
} else := "engine" if {
	is_engine_file(file)
} else := "hud" if {
	startswith(file, "src/game/hud/")
} else := "view" if {
	is_view_file(file)
} else := "story" if {
	is_story_source_file(file)
} else := "story" if {
	is_story_runtime_file(file)
} else := "game" if {
	is_game_other_file(file)
} else := "openspec" if {
	is_openspec_file(file)
} else := "engineering" if {
	is_engineering_guidance_file(file)
} else := "engineering" if {
	is_engineering_policy_file(file)
} else := "tests" if {
	is_unit_test_file(file)
} else := "tests" if {
	is_browser_test_file(file)
} else := "tests" if {
	is_e2e_test_file(file)
} else := "scripts" if {
	is_script_file(file)
} else := "config" if {
	is_package_manifest_file(file)
} else := "config" if {
	is_tsconfig_file(file)
} else := "config" if {
	is_tooling_config_file(file)
} else := "prose" if {
	is_pure_prose_candidate(file)
} else := "unknown"

# Architectural boundary violations from dependency-cruiser reports + static edges
reported_violations contains violation if {
	some raw in object.get(input, ["architecture_constraints", "violations"], [])
	not object.get(raw, "allowlisted", false)
	violation := {
		"rule": raw.rule,
		"severity": raw.severity,
		"from": raw.from,
		"to": raw.to,
		"comment": object.get(raw, "comment", "Architecture boundary violation reported by analyzer."),
	}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	is_sim_file(edge.from)
	startswith(edge.to, "src/engine/")
	violation := {
		"rule": "sim-no-engine-or-game",
		"severity": "error",
		"from": edge.from,
		"to": edge.to,
		"comment": "src/sim is pure deterministic simulation and must not import src/engine.",
	}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	is_sim_file(edge.from)
	startswith(edge.to, "src/game/")
	violation := {
		"rule": "sim-no-engine-or-game",
		"severity": "error",
		"from": edge.from,
		"to": edge.to,
		"comment": "src/sim is pure deterministic simulation and must not import src/game.",
	}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	is_sim_file(edge.from)
	three_import(edge.to)
	violation := {
		"rule": "sim-no-three",
		"severity": "error",
		"from": edge.from,
		"to": edge.to,
		"comment": "AGENTS.md Rule 5: src/sim must never import three.",
	}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	startswith(edge.from, "src/engine/")
	startswith(edge.to, "src/game/")
	violation := {
		"rule": "engine-no-game",
		"severity": "error",
		"from": edge.from,
		"to": edge.to,
		"comment": "src/engine is reusable infrastructure and must not depend on src/game.",
	}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	startswith(edge.from, "src/")
	legacy_three_import(edge.to)
	violation := {
		"rule": "no-webgl-legacy-three-root",
		"severity": "error",
		"from": edge.from,
		"to": edge.to,
		"comment": "AGENTS.md Rule 1: import from three/webgpu, three/tsl, or three/addons/* only.",
	}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	startswith(edge.from, "src/")
	"npm-dev" in object.get(edge, "dependency_types", [])
	violation := {
		"rule": "no-dev-deps-in-src",
		"severity": "error",
		"from": edge.from,
		"to": edge.to,
		"comment": "Production src/ modules must not import devDependencies.",
	}
}

three_import(target) if {
	target == "three"
}

three_import(target) if {
	startswith(target, "three/")
}

three_import(target) if {
	startswith(target, "node_modules/three")
}

legacy_three_import(target) if {
	target == "three"
}

legacy_three_import(target) if {
	startswith(target, "three/")
	not target in {"three/tsl", "three/webgpu"}
	not startswith(target, "three/addons/")
}

legacy_three_import(target) if {
	startswith(target, "node_modules/three/")
	not target in {"node_modules/three/build/three.webgpu.js", "node_modules/three/build/three.tsl.js"}
	not startswith(target, "node_modules/three/examples/jsm/")
}

all_violations := reported_violations | derived_violations

default has_blocking_violations := false

has_blocking_violations if {
	some v in all_violations
	v.severity == "error"
}

# Symbol inspection helpers for gameplay balance & human decision gates
touched_symbols_for_file(file) := direct | hinted if {
	direct := {sym | some sym in object.get(input, ["execution_context", "changed_symbols", file], [])}
	hinted := {sym |
		some hint in object.get(input, ["architecture_constraints", "changed_symbol_hints"], [])
		hint.file == file
		some sym in hint.symbols
	}
}

balance_symbol_names := {
	"RATING",
	"RATING.stillSteps",
	"stillSteps",
	"stillFriction",
	"eliteDiv",
	"XP",
	"TRAVEL",
	"COMBAT",
	"LOOT",
	"gameplay_balance",
}

touches_rating_still_steps(file) if {
	is_sim_tuning_file(file)
	some sym in touched_symbols_for_file(file)
	sym in {"RATING.stillSteps", "stillSteps", "RATING"}
}

touches_rating_still_steps(file) if {
	is_sim_tuning_file(file)
	some note in object.get(input, ["owner_instructions", "notes"], [])
	contains(note, "stillSteps")
}

touches_gameplay_balance(file) if {
	is_sim_tuning_file(file)
	some sym in touched_symbols_for_file(file)
	sym in balance_symbol_names
}

touches_gameplay_balance(file) if {
	is_sim_tuning_file(file)
	count(touched_symbols_for_file(file)) == 0
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	startswith(edge.from, "src/engine/")
	startswith(edge.to, "src/sim/")
	violation := {"rule": "engine-no-sim", "severity": "error", "from": edge.from, "to": edge.to, "comment": "Forbidden dependency across layer boundaries."}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	startswith(edge.from, "src/game/view/")
	startswith(edge.to, "src/game/hud/")
	violation := {"rule": "view-no-hud", "severity": "error", "from": edge.from, "to": edge.to, "comment": "Forbidden dependency across layer boundaries."}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	startswith(edge.from, "src/game/hud/")
	not startswith(edge.from, "src/game/hud/character/rigViewport/")
	three_import(edge.to)
	violation := {"rule": "hud-three-preview-only", "severity": "error", "from": edge.from, "to": edge.to, "comment": "Forbidden dependency across layer boundaries."}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	startswith(edge.from, "src/game/hud/")
	startswith(edge.to, "src/game/story/")
	violation := {"rule": "hud-no-story", "severity": "error", "from": edge.from, "to": edge.to, "comment": "HUD must use the story contract."}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	startswith(edge.from, "src/game/view/")
	startswith(edge.to, "src/game/story/")
	violation := {"rule": "view-no-story", "severity": "error", "from": edge.from, "to": edge.to, "comment": "Views must not know the story runtime."}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	startswith(edge.from, "src/game/story/")
	regex.match(`^src/game/(hud|view)/`, edge.to)
	violation := {"rule": "story-no-projection", "severity": "error", "from": edge.from, "to": edge.to, "comment": "The story runtime must not know the HUD or the view."}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	startswith(edge.from, "src/game/hud/")
	not regex.match(`^src/game/hud/(character/rigViewport/|debug/)`, edge.from)
	startswith(edge.to, "src/game/view/")
	violation := {"rule": "hud-view-readers-only", "severity": "error", "from": edge.from, "to": edge.to, "comment": "Only the listed HUD files may read view data."}
}

derived_violations contains violation if {
	some edge in object.get(input, "static_dependency_paths", [])
	is_shared_file(edge.from)
	regex.match(`^(src/(sim|engine|game)/|node_modules/)`, edge.to)
	violation := {"rule": "shared-no-outer", "severity": "error", "from": edge.from, "to": edge.to, "comment": "src/shared holds zero-dependency shared types and vocabularies and must not import src/sim, src/engine, src/game, or external packages."}
}
