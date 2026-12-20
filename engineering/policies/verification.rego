package collex.verification

import rego.v1

import data.collex.architecture
import data.collex.dependencies
import data.collex.semantic_impact

policy_version := "1.1.0"

# Candidate checks eligible for explicit exclusion explanations when not required.
candidate_checks := {
	"e2e_tests",
	"lint",
	"openspec_validate",
	"spec_trace",
	"engineering_consistency",
	"policy_test",
	"workflow_integration",
	"typecheck",
	"architecture_check",
	"unit_tests",
	"browser_tests",
	"visual_check",
	"story_build",
	"story_tests",
	"asset_validation",
	"dependency_audit",
	"build",
}

# 1. OpenSpec changes -> openspec_validate, spec_trace
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_openspec_file(file)
	some check in {"openspec_validate", "spec_trace"}
}

# 2. Agent instructions / skills -> engineering_consistency
required_checks contains "engineering_consistency" if {
	some file in dependencies.all_changed_files
	architecture.is_engineering_guidance_file(file)
}

# 3. OPA policies / schemas -> policy_test, workflow_integration
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_engineering_policy_file(file)
	some check in {"policy_test", "workflow_integration"}
}

# 4. Simulation -> typecheck, architecture_check, unit_tests
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_sim_file(file)
	some check in {"typecheck", "architecture_check", "unit_tests"}
}

# 5. HUD CSS -> browser_tests, visual_check
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_hud_css_file(file)
	some check in {"browser_tests", "visual_check"}
}

# 6. HUD TypeScript / markup -> typecheck, architecture_check, browser_tests, visual_check
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_hud_code_file(file)
	some check in {"typecheck", "architecture_check", "browser_tests", "visual_check"}
}

# 7. Renderer / View -> typecheck, architecture_check, browser_tests, visual_check
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_view_file(file)
	some check in {"typecheck", "architecture_check", "browser_tests", "visual_check"}
}

# 8. Story ink sources -> story_build, story_tests
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_story_source_file(file)
	some check in {"story_build", "story_tests"}
}

# 9. Story runtime -> typecheck, architecture_check, story_tests
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_story_runtime_file(file)
	some check in {"typecheck", "architecture_check", "story_tests"}
}

# 10. Asset manifest or asset sources -> asset_validation, typecheck
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_asset_manifest_or_src_file(file)
	some check in {"asset_validation", "typecheck"}
}

# 11. Built public assets -> asset_validation
required_checks contains "asset_validation" if {
	some file in dependencies.all_changed_files
	architecture.is_public_asset_file(file)
}

# 12. Engine (excluding assets manifest) -> typecheck, architecture_check, unit_tests, browser_tests
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_engine_file(file)
	some check in {"typecheck", "architecture_check", "unit_tests", "browser_tests"}
}

# 13. Other game modules -> typecheck, architecture_check, unit_tests, browser_tests
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_game_other_file(file)
	some check in {"typecheck", "architecture_check", "unit_tests", "browser_tests"}
}

# 13b. Semantic dependency escalation: changed producer -> consumer across layers
required_checks contains check if {
	some consumer in dependencies.semantic_impacted_files
	architecture.is_hud_code_file(consumer)
	some check in {"typecheck", "browser_tests", "visual_check"}
}

required_checks contains check if {
	some consumer in dependencies.semantic_impacted_files
	architecture.is_view_file(consumer)
	some check in {"typecheck", "browser_tests", "visual_check"}
}

required_checks contains check if {
	some consumer in dependencies.semantic_impacted_files
	architecture.is_sim_file(consumer)
	some check in {"typecheck", "unit_tests"}
}

required_checks contains "story_tests" if {
	some consumer in dependencies.semantic_impacted_files
	architecture.is_story_runtime_file(consumer)
}

# 14. Package manifest / lockfile -> dependency_audit, typecheck, architecture_check, unit_tests
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_package_manifest_file(file)
	some check in {"dependency_audit", "typecheck", "architecture_check", "unit_tests"}
}

# 15. TypeScript config -> typecheck, architecture_check, unit_tests, build
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_tsconfig_file(file)
	some check in {"typecheck", "architecture_check", "unit_tests", "build"}
}

# 16. Test files, scripts, support src, and tooling configs
required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_unit_test_file(file)
	some check in {"typecheck", "unit_tests"}
}

required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_browser_test_file(file)
	some check in {"typecheck", "browser_tests"}
}

required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_e2e_test_file(file)
	some check in {"typecheck", "browser_tests", "visual_check"}
}

required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_script_file(file)
	some check in {"typecheck", "workflow_integration"}
}

required_checks contains check if {
	some file in dependencies.all_changed_files
	architecture.is_support_src_file(file)
	some check in {"typecheck", "architecture_check", "unit_tests"}
}

required_checks contains "architecture_check" if {
	some file in dependencies.all_changed_files
	file == ".dependency-cruiser.cjs"
}

required_checks contains "unit_tests" if {
	some file in dependencies.all_changed_files
	file == "vitest.config.ts"
}

required_checks contains "browser_tests" if {
	some file in dependencies.all_changed_files
	file == "vitest.browser.config.ts"
}

required_checks contains check if {
	some file in dependencies.all_changed_files
	file == "playwright.config.ts"
	some check in {"browser_tests", "visual_check"}
}

required_checks contains check if {
	some file in dependencies.all_changed_files
	file in {"vite.config.ts", "index.html"}
	some check in {"typecheck", "build", "browser_tests"}
}

required_checks contains "workflow_integration" if {
	some file in dependencies.all_changed_files
	file == "nx.json"
}

# 17. Recorded Vitest runtime dependencies propagate directly to matching test suites
required_checks contains "unit_tests" if {
	some m in dependencies.matched_recorded_tests
	startswith(m.test_file, "tests/unit/")
}

required_checks contains "browser_tests" if {
	some m in dependencies.matched_recorded_tests
	startswith(m.test_file, "tests/browser/")
}

required_checks contains check if {
	some m in dependencies.matched_recorded_tests
	startswith(m.test_file, "tests/e2e/")
	some check in {"browser_tests", "visual_check"}
}

# 18. Static reverse importers ensure compilation and test safety on consumers
required_checks contains "typecheck" if {
	some edge in dependencies.reverse_static_importers
	startswith(edge.from, "src/")
}

required_checks contains "unit_tests" if {
	some edge in dependencies.reverse_static_importers
	startswith(edge.from, "tests/unit/")
}

required_checks contains "browser_tests" if {
	some edge in dependencies.reverse_static_importers
	startswith(edge.from, "tests/browser/")
}

required_checks contains "workflow_integration" if {
	some edge in dependencies.reverse_static_importers
	startswith(edge.from, "scripts/")
}

required_checks contains "spec_trace" if {
	some scenario in input.openspec_scenarios
	some target in scenario.verification_targets
	target in dependencies.reachable
}

required_checks contains "spec_trace" if {
	some scenario in input.openspec_scenarios
	some test in dependencies.matched_recorded_tests
	test.test_file in scenario.verification_targets
}

required_checks contains check if {
	some check in {"build", "e2e_tests"}
	some edge in dependencies.reverse_static_importers
	startswith(edge.from, "tests/e2e/")
}

# 19. Safe fallback when dependencies are unknown or evidence is stale/incomplete
required_checks contains check if {
	dependencies.needs_safe_fallback
	some check in {"typecheck", "architecture_check", "unit_tests"}
}

# Missing graph data may hide browser and integration consumers.
required_checks contains check if {
	some source in dependencies.missing_tools
	source in {"dependency_cruiser", "base_graph", "git_base"}
	some check in {"browser_tests", "build", "e2e_tests"}
}

required_checks contains check if {
	"git_base" in dependencies.missing_tools
	some check in {"lint", "openspec_validate", "spec_trace", "policy_test"}
}

# 20. Blocking architecture violations always require architecture_check and typecheck
required_checks contains check if {
	architecture.has_blocking_violations
	some check in {"architecture_check", "typecheck"}
}

# 21. Explicit owner/execution full-verify request
required_checks contains check if {
	force_full_requested
	some check in {
		"typecheck",
		"architecture_check",
		"unit_tests",
		"browser_tests",
		"visual_check",
		"build",
		"openspec_validate",
		"spec_trace",
	}
}

# 22. Dedicated semantic impact policy rules (persistence, formula influence, incomplete graph)
required_checks contains check if {
	some check in semantic_impact.required_checks
}

force_full_requested if {
	object.get(input, ["owner_instructions", "require_full_verify"], false) == true
}

force_full_requested if {
	object.get(input, ["execution_context", "force_full"], false) == true
}

force_full_requested if {
	object.get(input, ["execution_context", "requested_scope"], "") == "full"
}

# Execution permission
default permitted := true

permitted := false if {
	architecture.has_blocking_violations
}

permitted := false if {
	object.get(input, ["owner_instructions", "block_execution"], false) == true
}

# Impact classification
impact_classification := "incomplete_analysis" if {
	not dependencies.is_evidence_complete
} else := "incomplete_analysis" if {
	not dependencies.is_evidence_fresh
} else := "unknown_impact" if {
	dependencies.has_unresolved_dependencies
} else := "verified_no_impact" if {
	count(required_checks) == 0
} else := "scoped_impact"

# Excluded checks with deterministic reasons
excluded_checks contains item if {
	some check in candidate_checks
	not check in required_checks
	item := {
		"check": check,
		"reason": exclusion_reason(check),
	}
}

exclusion_reason(check) := "No changed files detected and dependency evidence is fresh and complete." if {
	impact_classification == "verified_no_impact"
	not dependencies.has_changes
	check != ""
} else := "Pure prose documentation (INTENTION.md / INSTALL-TOOLCHAIN.md / README.md) changed with no tooling, runtime, or spec consumers." if {
	impact_classification == "verified_no_impact"
	check != ""
} else := "Not required: no OpenSpec proposals, delta specs, or verification tables were modified." if {
	check in {"openspec_validate", "spec_trace"}
} else := "Not required: AGENTS.md and .agents/skills/** were not modified." if {
	check == "engineering_consistency"
} else := "Not required: engineering policies, schemas, and tooling scripts were not modified." if {
	check in {"policy_test", "workflow_integration"}
} else := "Not required: story ink sources and story runtime were not modified." if {
	check in {"story_build", "story_tests"}
} else := "Not required: asset manifest and asset sources were not modified." if {
	check == "asset_validation"
} else := "Not required: package manifests and lockfiles were not modified." if {
	check == "dependency_audit"
} else := "Not required: changed files do not impact browser HUD, WebGPU/WebGL2 view, or visual presentation." if {
	check in {"browser_tests", "visual_check"}
} else := "Not required: changed files do not require a full production Vite bundle build." if {
	check == "build"
} else := "Not required: changed files do not affect TypeScript modules or Vitest unit suites." if {
	check in {"typecheck", "architecture_check", "unit_tests"}
} else := "Not required by the impacted module boundaries for this change."

# Human-readable policy reasons
reasons contains msg if {
	impact_classification == "verified_no_impact"
	dependencies.has_changes
	msg := "All changed files are verified pure-prose documentation (INTENTION.md / INSTALL-TOOLCHAIN.md / README.md) with zero tooling or test consumers; game checks are excluded."
}

reasons contains msg if {
	impact_classification == "verified_no_impact"
	not dependencies.has_changes
	msg := "No changed files were provided and analysis evidence is fresh and complete."
}

reasons contains msg if {
	impact_classification == "scoped_impact"
	checks_str := concat(", ", sort(required_checks))
	msg := sprintf("Scoped impact matched repository rules and dependency evidence; selected checks: %s.", [checks_str])
}

reasons contains msg if {
	impact_classification == "unknown_impact"
	msg := "One or more changed files or static dependency edges could not be mapped cleanly; selected safe fallback checks."
}

reasons contains msg if {
	impact_classification == "incomplete_analysis"
	msg := "Dependency evidence is incomplete or stale; selected safe fallback checks instead of trusting a partial graph."
}

reasons contains msg if {
	architecture.has_blocking_violations
	msg := "Execution blocked: one or more error-severity architectural boundary violations were detected."
}

reasons contains msg if {
	some msg in semantic_impact.reasons
}

supporting_evidence contains ev if {
	some scenario in input.openspec_scenarios
	ev := {"kind": "openspec_scenario", "summary": scenario.scenario, "paths": scenario.verification_targets}
}

# Supporting evidence
supporting_evidence contains ev if {
	dependencies.has_changes
	sorted_files := sort(dependencies.all_changed_files)
	ev := {
		"kind": "changed_files",
		"summary": sprintf("Evaluated %d changed file(s).", [count(sorted_files)]),
		"paths": sorted_files,
	}
}

supporting_evidence contains ev if {
	projects := object.get(input, "affected_projects", [])
	count(projects) > 0
	ev := {
		"kind": "nx_affected_projects",
		"summary": sprintf("Nx affected projects reported: %s.", [concat(", ", sort({p | some p in projects}))]),
		"paths": sort({p | some p in projects}),
	}
}

supporting_evidence contains ev if {
	edges := object.get(input, "static_dependency_paths", [])
	count(edges) > 0
	paths := sort({edge.from | some edge in edges} | {edge.to | some edge in edges; edge.to != ""})
	ev := {
		"kind": "dependency_cruiser",
		"summary": sprintf("Inspected %d static dependency edge(s) from dependency-cruiser.", [count(edges)]),
		"paths": paths,
	}
}

supporting_evidence contains ev if {
	count(dependencies.semantic_impacted_edges) > 0
	paths := sort({edge.producer | some edge in dependencies.semantic_impacted_edges} | {edge.consumer | some edge in dependencies.semantic_impacted_edges})
	ev := {
		"kind": "semantic_dependencies",
		"summary": sprintf("Matched %d semantic dependency edge(s) across implicit data/event/story/asset channels.", [count(dependencies.semantic_impacted_edges)]),
		"paths": paths,
	}
}

supporting_evidence contains ev if {
	count(dependencies.matched_recorded_tests) > 0
	test_paths := sort({m.test_file | some m in dependencies.matched_recorded_tests})
	ev := {
		"kind": "vitest_recorded_dependencies",
		"summary": sprintf("Matched %d recorded Vitest test file(s) to changed modules.", [count(test_paths)]),
		"paths": test_paths,
	}
}

supporting_evidence contains ev if {
	some v in architecture.all_violations
	ev := {
		"kind": "architecture_violation",
		"summary": sprintf("[%s] %s (%s -> %s): %s", [v.severity, v.rule, v.from, v.to, v.comment]),
		"paths": [v.from, v.to],
	}
}

supporting_evidence contains ev if {
	some ev in semantic_impact.supporting_evidence
}

# Unresolved dependencies (propagated from collex.dependencies)
unresolved_dependencies := dependencies.unresolved_dependencies

# Required human decisions
approved_decision_ids := {id | some id in object.get(input, ["owner_instructions", "approved_decisions"], [])}

required_human_decisions contains decision if {
	"src/sim/tuning.ts" in dependencies.all_changed_files
	architecture.touches_rating_still_steps("src/sim/tuning.ts")
	not "rating-still-steps-balance" in approved_decision_ids
	decision := {
		"id": "rating-still-steps-balance",
		"reason": "RATING.stillSteps in src/sim/tuning.ts alters Run.friction (Entropy), elite promotion probability, and Tier 6 loot odds; owner gameplay balance sign-off is required.",
		"files": ["src/sim/tuning.ts"],
		"symbols": ["RATING.stillSteps"],
	}
}

required_human_decisions contains decision if {
	"src/sim/tuning.ts" in dependencies.all_changed_files
	not architecture.touches_rating_still_steps("src/sim/tuning.ts")
	architecture.touches_gameplay_balance("src/sim/tuning.ts")
	not "sim-tuning-balance-review" in approved_decision_ids
	syms := sort(architecture.touched_symbols_for_file("src/sim/tuning.ts"))
	decision := {
		"id": "sim-tuning-balance-review",
		"reason": "Changes to src/sim/tuning.ts modify gameplay balance parameters and require owner review.",
		"files": ["src/sim/tuning.ts"],
		"symbols": syms,
	}
}

required_human_decisions contains decision if {
	object.get(input, ["owner_instructions", "require_human_signoff"], false) == true
	not "owner-signoff-requested" in approved_decision_ids
	decision := {
		"id": "owner-signoff-requested",
		"reason": "Owner instructions require explicit human sign-off before accepting this change.",
		"files": sort(dependencies.all_changed_files),
		"symbols": [],
	}
}

# Evidence freshness summary
evidence_freshness := {
	"fresh": dependencies.is_evidence_fresh,
	"complete": dependencies.is_evidence_complete,
	"stale_sources": sort(dependencies.stale_sources),
	"missing_tools": sort(dependencies.missing_tools),
}

# Unified schema-aligned verification plan object
base_plan := {
	"policy_version": policy_version,
	"permitted": permitted,
	"impact_classification": impact_classification,
	"required_checks": sort(required_checks),
	"excluded_checks": sort_excluded_checks,
	"reasons": sort(reasons),
	"supporting_evidence": sort_supporting_evidence,
	"unresolved_dependencies": sort_unresolved_dependencies,
	"required_human_decisions": sort_required_human_decisions,
	"evidence_freshness": evidence_freshness,
}

optional_semantic_impact := {"semantic_impact": input.semantic_impact} if {
	input.semantic_impact
} else := {}

optional_evidence_impact := {"evidence_impact": input.evidence_impact} if {
	input.evidence_impact
} else := {}

optional_work_impact := {"work_impact": input.work_impact} if {
	input.work_impact
} else := {}

plan := object.union(
	object.union(base_plan, optional_semantic_impact),
	object.union(optional_evidence_impact, optional_work_impact),
)

sort_excluded_checks := [item | some item in excluded_checks]

sort_supporting_evidence := [ev | some ev in supporting_evidence]

sort_unresolved_dependencies := [u | some u in unresolved_dependencies]

sort_required_human_decisions := [d | some d in required_human_decisions]
