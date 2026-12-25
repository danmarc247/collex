package collex.verification_test

import rego.v1

import data.collex.architecture
import data.collex.dependencies
import data.collex.verification

base_input(files) := {
	"changed_files": files,
	"added_files": [],
	"renamed_files": [],
	"deleted_files": [],
	"git_base": "HEAD~1",
	"git_head": "HEAD",
	"working_tree_dirty": false,
	"affected_projects": [],
	"static_dependency_paths": [],
	"recorded_test_dependencies": [],
	"openspec_scenarios": [],
	"architecture_constraints": {
		"dependency_cruiser_available": true,
		"nx_available": true,
		"vitest_deps_available": true,
		"violations": [],
	},
	"evidence_fresh": true,
	"evidence_complete": true,
	"execution_context": {
		"mode": "local",
		"requested_scope": "auto",
		"force_full": false,
		"available_tools": ["opa", "nx", "depcruise", "vitest"],
		"missing_tools": [],
		"stale_sources": [],
		"changed_symbols": {},
	},
	"owner_instructions": {
		"require_full_verify": false,
		"require_human_signoff": false,
		"block_execution": false,
		"approved_decisions": [],
		"notes": [],
	},
}

# Scenario 1a: Pure prose INTENTION.md requires zero game tests with explicit exclusions
test_pure_prose_intention_md_requires_zero_game_tests if {
	plan := verification.plan with input as base_input(["INTENTION.md"])
	plan.permitted == true
	plan.impact_classification == "verified_no_impact"
	plan.required_checks == []
	count(plan.unresolved_dependencies) == 0

	excluded := {item.check | some item in plan.excluded_checks}
	"unit_tests" in excluded
	"browser_tests" in excluded
	"visual_check" in excluded
	"typecheck" in excluded
	"architecture_check" in excluded
	"build" in excluded
	every item in plan.excluded_checks {
		contains(item.reason, "Pure prose")
	}
}

# Scenario 1b: Pure prose README.md with no tooling consumer requires zero game tests
test_pure_prose_readme_md_without_consumer_requires_zero_game_tests if {
	plan := verification.plan with input as base_input(["README.md"])
	plan.permitted == true
	plan.impact_classification == "verified_no_impact"
	plan.required_checks == []
	count(plan.excluded_checks) > 0
}

# Scenario 2: openspec/** triggers openspec_validate and spec_trace
test_openspec_markdown_triggers_openspec_validate_and_spec_trace if {
	plan := verification.plan with input as base_input([
		"openspec/changes/dependency-aware-engineering/specs/dependency-aware-engineering/spec.md",
	])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"openspec_validate", "spec_trace"}
}

# Scenario 3a: AGENTS.md triggers engineering_consistency
test_agents_md_triggers_engineering_consistency if {
	plan := verification.plan with input as base_input(["AGENTS.md"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"engineering_consistency"}
}

# Scenario 3b: .agents/skills/** triggers engineering_consistency
test_skills_markdown_triggers_engineering_consistency if {
	plan := verification.plan with input as base_input([".agents/skills/verify-game/SKILL.md"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"engineering_consistency"}
}

# Scenario 4: engineering/policies/** triggers policy_test and workflow_integration
test_policy_change_triggers_policy_test_and_workflow_integration if {
	plan := verification.plan with input as base_input(["engineering/policies/verification.rego"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"policy_test", "workflow_integration"}
}

# Scenario 5a: src/sim/** triggers typecheck, architecture_check, unit_tests
test_sim_change_triggers_typecheck_architecture_and_unit_tests if {
	plan := verification.plan with input as base_input(["src/sim/step.ts"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"typecheck", "architecture_check", "unit_tests"}
	count(plan.required_human_decisions) == 0
}

# Scenario 5b: src/sim/tuning/index.ts touching RATING.stillSteps requires human balance decision
test_sim_tuning_rating_still_steps_requires_human_decision if {
	raw := base_input(["src/sim/tuning/index.ts"])
	inp := object.union(raw, {
		"execution_context": object.union(raw.execution_context, {
			"changed_symbols": {"src/sim/tuning/index.ts": ["RATING.stillSteps"]},
		}),
	})
	plan := verification.plan with input as inp
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"typecheck", "architecture_check", "unit_tests"}
	decision_ids := {d.id | some d in plan.required_human_decisions}
	"rating-still-steps-balance" in decision_ids
}

# Scenario 5c: Pre-approved RATING.stillSteps decision clears required_human_decisions
test_sim_tuning_preapproved_decision_clears_human_gate if {
	raw := base_input(["src/sim/tuning/index.ts"])
	inp := object.union(raw, {
		"execution_context": object.union(raw.execution_context, {
			"changed_symbols": {"src/sim/tuning/index.ts": ["RATING.stillSteps"]},
		}),
		"owner_instructions": object.union(raw.owner_instructions, {
			"approved_decisions": ["rating-still-steps-balance"],
		}),
	})
	plan := verification.plan with input as inp
	count(plan.required_human_decisions) == 0
}

# Scenario 6: src/game/hud/**/*.css triggers browser_tests and visual_check
test_hud_css_triggers_browser_tests_and_visual_check if {
	plan := verification.plan with input as base_input(["src/game/hud/character/panel.css"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"browser_tests", "visual_check"}
}

# Scenario 7: src/game/view/** triggers typecheck, architecture_check, browser_tests, visual_check
test_game_view_triggers_typecheck_architecture_browser_and_visual if {
	plan := verification.plan with input as base_input(["src/game/view/actors/hero.ts"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"typecheck", "architecture_check", "browser_tests", "visual_check"}
}

# Scenario 8: story/**/*.ink triggers story_build and story_tests
test_story_ink_triggers_story_build_and_story_tests if {
	plan := verification.plan with input as base_input(["story/act1/intro.ink"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"story_build", "story_tests"}
}

# Scenario 9a: src/engine/assets/manifest.ts triggers asset_validation and typecheck
test_asset_manifest_triggers_asset_validation_and_typecheck if {
	plan := verification.plan with input as base_input(["src/engine/assets/manifest.ts"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"asset_validation", "typecheck"}
}

# Scenario 9b: assets-src/** triggers asset_validation and typecheck
test_assets_src_triggers_asset_validation_and_typecheck if {
	plan := verification.plan with input as base_input(["assets-src/manifest.json"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"asset_validation", "typecheck"}
}

# Scenario 10a: package-lock.json triggers dependency_audit, typecheck, architecture_check, unit_tests
test_package_lock_triggers_dependency_audit_and_core_checks if {
	plan := verification.plan with input as base_input(["package-lock.json"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"dependency_audit", "typecheck", "architecture_check", "unit_tests"}
}

# Scenario 10b: package.json triggers dependency_audit, typecheck, architecture_check, unit_tests
test_package_json_triggers_dependency_audit_and_core_checks if {
	plan := verification.plan with input as base_input(["package.json"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"dependency_audit", "typecheck", "architecture_check", "unit_tests"}
}

# Scenario 11: tsconfig.json, tsconfig.src.json, and tsconfig.sim.json trigger typecheck, architecture_check, unit_tests, build
test_tsconfig_triggers_typecheck_architecture_unit_tests_and_build if {
	plan := verification.plan with input as base_input(["tsconfig.json"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	count(plan.unresolved_dependencies) == 0
	checks := {c | some c in plan.required_checks}
	checks == {"typecheck", "architecture_check", "unit_tests", "build"}
}

test_tsconfig_src_triggers_typecheck_architecture_unit_tests_and_build if {
	plan := verification.plan with input as base_input(["tsconfig.src.json"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	count(plan.unresolved_dependencies) == 0
	checks := {c | some c in plan.required_checks}
	checks == {"typecheck", "architecture_check", "unit_tests", "build"}
}

test_tsconfig_sim_triggers_typecheck_architecture_unit_tests_and_build if {
	plan := verification.plan with input as base_input(["tsconfig.sim.json"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	count(plan.unresolved_dependencies) == 0
	checks := {c | some c in plan.required_checks}
	checks == {"typecheck", "architecture_check", "unit_tests", "build"}
}

test_sim_globals_dts_triggers_typecheck_architecture_and_unit_tests if {
	plan := verification.plan with input as base_input(["engineering/sim-globals.d.ts"])
	plan.permitted == true
	plan.impact_classification == "scoped_impact"
	count(plan.unresolved_dependencies) == 0
	checks := {c | some c in plan.required_checks}
	checks == {"typecheck", "architecture_check", "unit_tests"}
}

# Scenario 12a: Unknown static dependency records uncertainty and falls back safely
test_unknown_static_dependency_falls_back_safely if {
	raw := base_input(["src/sim/step.ts"])
	inp := object.union(raw, {
		"static_dependency_paths": [
			{
				"from": "src/sim/step.ts",
				"to": "unresolved:dynamic-plugin",
				"unresolved": true,
				"dependency_types": ["unknown"],
			},
		],
	})
	plan := verification.plan with input as inp
	plan.permitted == true
	plan.impact_classification == "unknown_impact"
	count(plan.unresolved_dependencies) > 0
	checks := {c | some c in plan.required_checks}
	{"typecheck", "architecture_check", "unit_tests"} <= checks
}

# Scenario 12b: Incomplete analysis (evidence_complete == false) falls back safely
test_incomplete_evidence_falls_back_safely if {
	raw := base_input(["INTENTION.md"])
	inp := object.union(raw, {
		"evidence_complete": false,
		"execution_context": object.union(raw.execution_context, {
			"missing_tools": ["depcruise"],
		}),
	})
	plan := verification.plan with input as inp
	plan.permitted == true
	plan.impact_classification == "incomplete_analysis"
	plan.evidence_freshness.complete == false
	count(plan.unresolved_dependencies) > 0
	checks := {c | some c in plan.required_checks}
	{"typecheck", "architecture_check", "unit_tests"} <= checks
}

# Scenario 12c: Stale analysis (evidence_fresh == false) falls back safely
test_stale_evidence_falls_back_safely if {
	raw := base_input(["INTENTION.md"])
	inp := object.union(raw, {
		"evidence_fresh": false,
		"execution_context": object.union(raw.execution_context, {
			"stale_sources": ["vitest_recorded_deps"],
		}),
	})
	plan := verification.plan with input as inp
	plan.permitted == true
	plan.impact_classification == "incomplete_analysis"
	plan.evidence_freshness.fresh == false
	count(plan.unresolved_dependencies) > 0
	checks := {c | some c in plan.required_checks}
	{"typecheck", "architecture_check", "unit_tests"} <= checks
}

# Scenario 13a: Never treat .md alone as inert - README.md with tooling consumer triggers checks
test_readme_with_tooling_consumer_is_not_inert if {
	raw := base_input(["README.md"])
	inp := object.union(raw, {
		"recorded_test_dependencies": [
			{
				"test_file": "tests/unit/docs/readme.test.ts",
				"modules": ["README.md"],
				"stale": false,
			},
		],
	})
	plan := verification.plan with input as inp
	plan.impact_classification != "verified_no_impact"
	checks := {c | some c in plan.required_checks}
	"unit_tests" in checks
}

# Scenario 13b: Never treat .md alone as inert - unclassified .md triggers unknown_impact fallback
test_unclassified_markdown_is_never_treated_as_inert if {
	plan := verification.plan with input as base_input(["docs/unclassified-guide.md"])
	plan.impact_classification == "unknown_impact"
	count(plan.unresolved_dependencies) > 0
	checks := {c | some c in plan.required_checks}
	{"typecheck", "architecture_check", "unit_tests"} <= checks
}

# Architecture boundary helpers: sim importing three or engine blocks permission
test_sim_importing_three_blocks_permission if {
	raw := base_input(["src/sim/bad.ts"])
	inp := object.union(raw, {
		"static_dependency_paths": [
			{
				"from": "src/sim/bad.ts",
				"to": "three/webgpu",
				"dependency_types": ["npm"],
			},
		],
	})
	plan := verification.plan with input as inp
	plan.permitted == false
	checks := {c | some c in plan.required_checks}
	"architecture_check" in checks
	architecture.has_blocking_violations with input as inp
}

test_engine_importing_game_blocks_permission if {
	raw := base_input(["src/engine/bad.ts"])
	inp := object.union(raw, {
		"static_dependency_paths": [
			{
				"from": "src/engine/bad.ts",
				"to": "src/game/flow.ts",
				"dependency_types": ["local"],
			},
		],
	})
	plan := verification.plan with input as inp
	plan.permitted == false
	architecture.has_blocking_violations with input as inp
}

# Controlled check IDs invariant: never emit shell commands or spaces
test_required_checks_contain_only_controlled_ids if {
	raw := base_input([
		"src/sim/tuning/index.ts",
		"openspec/specs/story/spec.md",
		"AGENTS.md",
		"engineering/policies/verification.rego",
		"src/game/view/actors/hero.ts",
		"story/collex.ink",
		"src/engine/assets/manifest.ts",
		"package.json",
		"tsconfig.json",
	])
	plan := verification.plan with input as raw
	every check in plan.required_checks {
		regex.match(`^[a-z][a-z0-9_]*$`, check)
		not contains(check, " ")
		not contains(check, "npm ")
	}
}

# Multi-source git delta via added_files / renamed_files / deleted_files works identically
test_added_and_renamed_files_are_included_in_dependency_scope if {
	raw := base_input([])
	inp := object.union(raw, {
		"added_files": ["story/act2/bridge.ink"],
		"renamed_files": [{"from": "src/game/hud/old.css", "to": "src/game/hud/new.css"}],
	})
	plan := verification.plan with input as inp
	plan.impact_classification == "scoped_impact"
	checks := {c | some c in plan.required_checks}
	checks == {"story_build", "story_tests", "browser_tests", "visual_check"}
	count(dependencies.all_changed_files) == 3 with input as inp
}

# Semantic dependency escalation: sim producer -> HUD/view consumer triggers browser_tests & visual_check
test_semantic_sim_producer_escalates_hud_consumer_to_browser_and_visual if {
	raw := base_input(["src/sim/systems/combat.ts"])
	inp := object.union(raw, {
		"semantic_dependency_paths": [
			{
				"channel_kind": "ecs_trait",
				"symbol": "Health",
				"producer": "src/sim/systems/combat.ts",
				"consumer": "src/game/hud/bars.ts",
				"confidence": "high",
			},
		],
	})
	plan := verification.plan with input as inp
	checks := {c | some c in plan.required_checks}
	count({"typecheck", "unit_tests", "browser_tests", "visual_check"} - checks) == 0
	some ev in plan.supporting_evidence
	ev.kind == "semantic_dependencies"
}

# Semantic dependency guard: prose/data file with semantic consumer is never verified_no_impact
test_prose_file_with_semantic_consumer_is_not_verified_no_impact if {
	raw := base_input(["README.md"])
	inp := object.union(raw, {
		"semantic_dependency_paths": [
			{
				"channel_kind": "asset_key",
				"symbol": "assets/manifest",
				"producer": "README.md",
				"consumer": "src/game/hud/menus.ts",
				"confidence": "medium",
			},
		],
	})
	plan := verification.plan with input as inp
	plan.impact_classification != "verified_no_impact"
	checks := {c | some c in plan.required_checks}
	"browser_tests" in checks
}

# Semantic impact policy: persists/restores edge requires unit_tests + save-compatibility reason
test_semantic_impact_persistence_requires_save_compatibility_verification if {
	raw := base_input(["src/sim/save/state.ts"])
	inp := object.union(raw, {
		"semantic_impact": {
			"changedConcepts": ["rating.friction"],
			"affectedConcepts": ["rating.friction"],
			"directImpact": [],
			"indirectImpact": [],
			"causalPaths": [],
			"expectedUnaffected": [],
			"unresolvedRelationships": [],
			"touchedVerbs": ["persists"],
			"graphComplete": true,
		},
	})
	plan := verification.plan with input as inp
	checks := {c | some c in plan.required_checks}
	"unit_tests" in checks
	some r in plan.reasons
	contains(r, "save-compatibility")
	plan.semantic_impact.touchedVerbs == ["persists"]
}

# Semantic impact policy: restores edge also triggers save-compatibility verification
test_semantic_impact_restores_requires_save_compatibility_verification if {
	raw := base_input([])
	inp := object.union(raw, {
		"semantic_impact": {
			"changedConcepts": ["rating.friction"],
			"affectedConcepts": [],
			"touchedVerbs": ["restores"],
			"graphComplete": true,
		},
	})
	plan := verification.plan with input as inp
	checks := {c | some c in plan.required_checks}
	"unit_tests" in checks
	some r in plan.reasons
	contains(r, "save-compatibility")
}

# Semantic impact policy: influences probability/formula change requires unit_tests + quantitative reason
test_semantic_impact_influences_requires_quantitative_verification if {
	raw := base_input(["src/sim/tuning/index.ts"])
	inp := object.union(raw, {
		"execution_context": object.union(raw.execution_context, {
			"changed_symbols": {"src/sim/tuning/index.ts": ["RATING.stillSteps"]},
		}),
		"semantic_impact": {
			"changedConcepts": ["rating.stillness-threshold"],
			"affectedConcepts": ["player.stillness", "rating.friction", "combat.elite-promotion", "economy.tier6-weight"],
			"directImpact": ["player.stillness", "rating.friction"],
			"indirectImpact": ["combat.elite-promotion", "economy.tier6-weight"],
			"causalPaths": [
				"rating.stillness-threshold -> player.stillness -> rating.friction -> economy.tier6-weight",
			],
			"expectedUnaffected": ["economy.tier6-minimum-level", "rating.friction.maximum"],
			"unresolvedRelationships": [],
			"touchedVerbs": ["influences", "writes"],
			"graphComplete": true,
		},
	})
	plan := verification.plan with input as inp
	checks := {c | some c in plan.required_checks}
	"unit_tests" in checks
	some r in plan.reasons
	contains(r, "quantitative verification")
	decision_ids := {d.id | some d in plan.required_human_decisions}
	"rating-still-steps-balance" in decision_ids
}

# Semantic impact policy: incomplete semantic graph broadens verification conservatively
test_semantic_impact_incomplete_graph_broadens_conservatively if {
	raw := base_input(["README.md"])
	inp := object.union(raw, {
		"semantic_impact": {
			"changedConcepts": ["rating.stillness-threshold"],
			"affectedConcepts": [],
			"touchedVerbs": [],
			"graphComplete": false,
		},
	})
	plan := verification.plan with input as inp
	checks := {c | some c in plan.required_checks}
	{"typecheck", "architecture_check", "unit_tests"} <= checks
	some r in plan.reasons
	contains(r, "graphComplete == false")
}

test_split_tuning_files_keep_balance_gates if {
	raw := base_input(["src/sim/tuning/progression.ts", "src/sim/tuning/weapons.ts"])
	inp := object.union(raw, {
		"execution_context": object.union(raw.execution_context, {
			"changed_symbols": {"src/sim/tuning/progression.ts": ["RATING.stillSteps"]},
		}),
	})
	plan := verification.plan with input as inp
	some rating in plan.required_human_decisions
	rating.id == "rating-still-steps-balance"
	rating.files == ["src/sim/tuning/progression.ts"]
	some weapons in plan.required_human_decisions
	weapons.id == "sim-tuning-balance-review"
	weapons.files == ["src/sim/tuning/weapons.ts"]
}
