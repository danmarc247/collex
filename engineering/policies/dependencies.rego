package collex.dependencies

import rego.v1

import data.collex.architecture

all_changed_files contains file if {
	some file in object.get(input, "changed_files", [])
}

all_changed_files contains file if {
	some file in object.get(input, "added_files", [])
}

all_changed_files contains file if {
	some file in object.get(input, "deleted_files", [])
}

all_changed_files contains pair.from if {
	some pair in object.get(input, "renamed_files", [])
}

all_changed_files contains pair.to if {
	some pair in object.get(input, "renamed_files", [])
}

default has_changes := false

has_changes if {
	count(all_changed_files) > 0
}

has_tooling_consumer(file) if {
	some edge in object.get(input, "static_dependency_paths", [])
	edge.to == file
}

has_tooling_consumer(file) if {
	some edge in object.get(input, "static_dependency_paths", [])
	edge.from == file
}

has_tooling_consumer(file) if {
	some rec in object.get(input, "recorded_test_dependencies", [])
	file in rec.modules
}

has_tooling_consumer(file) if {
	some rec in object.get(input, "recorded_test_dependencies", [])
	rec.test_file == file
}

has_tooling_consumer(file) if {
	some scenario in object.get(input, "openspec_scenarios", [])
	file in object.get(scenario, "verification_targets", [])
}

has_tooling_consumer(file) if {
	some edge in object.get(input, "semantic_dependency_paths", [])
	edge.producer == file
}

has_tooling_consumer(file) if {
	some edge in object.get(input, "semantic_dependency_paths", [])
	edge.consumer == file
}

is_verified_pure_prose(file) if {
	architecture.is_pure_prose_candidate(file)
	not has_tooling_consumer(file)
}

stale_sources contains src if {
	some src in object.get(input, ["execution_context", "stale_sources"], [])
}

stale_sources contains "recorded_test_dependencies" if {
	some rec in object.get(input, "recorded_test_dependencies", [])
	object.get(rec, "stale", false) == true
}

stale_sources contains "evidence_fresh" if {
	input.evidence_fresh == false
	count(object.get(input, ["execution_context", "stale_sources"], [])) == 0
}

missing_tools contains tool if {
	some tool in object.get(input, ["execution_context", "missing_tools"], [])
}

missing_tools contains "dependency_cruiser" if {
	object.get(input, ["architecture_constraints", "dependency_cruiser_available"], true) == false
}

missing_tools contains "nx" if {
	object.get(input, ["architecture_constraints", "nx_available"], true) == false
}

missing_tools contains "vitest_recorded_deps" if {
	object.get(input, ["architecture_constraints", "vitest_deps_available"], true) == false
}

default is_evidence_fresh := false

is_evidence_fresh if {
	input.evidence_fresh == true
	count(stale_sources) == 0
}

default is_evidence_complete := false

is_evidence_complete if {
	input.evidence_complete == true
	count(missing_tools) == 0
}

unresolved_edge_entries contains entry if {
	some edge in object.get(input, "static_dependency_paths", [])
	is_unresolved_edge(edge)
	target_label := edge_target_label(edge)
	entry := {
		"target": target_label,
		"reason": sprintf("Unresolved static dependency edge from %s", [edge.from]),
		"source": "static_dependency_paths",
	}
}

is_unresolved_edge(edge) if {
	object.get(edge, "unresolved", false) == true
}

is_unresolved_edge(edge) if {
	edge.to == ""
}

is_unresolved_edge(edge) if {
	startswith(edge.to, "unresolved")
}

is_unresolved_edge(edge) if {
	"unknown" in object.get(edge, "dependency_types", [])
}

edge_target_label(edge) := edge.to if {
	edge.to != ""
} else := sprintf("%s -> <unresolved>", [edge.from])

unknown_changed_files contains file if {
	some file in all_changed_files
	not architecture.is_known_file(file)
	not is_verified_pure_prose(file)
}

unresolved_dependencies contains entry if {
	some entry in unresolved_edge_entries
}

unresolved_dependencies contains entry if {
	some file in unknown_changed_files
	entry := {
		"target": file,
		"reason": sprintf("Changed file %s has no deterministic verification rule or resolved impact boundary (and .md alone is never treated as inert).", [file]),
		"source": "file_classification",
	}
}

unresolved_dependencies contains entry if {
	not is_evidence_complete
	tools := concat(", ", sort(missing_tools))
	detail := completeness_reason(tools)
	entry := {
		"target": "analysis_completeness",
		"reason": detail,
		"source": "execution_context",
	}
}

completeness_reason(tools) := sprintf("Dependency analysis is incomplete (missing tools: %s); falling back to safe baseline checks.", [tools]) if {
	tools != ""
} else := "Dependency analysis reported evidence_complete == false; falling back to safe baseline checks."

unresolved_dependencies contains entry if {
	not is_evidence_fresh
	sources := concat(", ", sort(stale_sources))
	detail := freshness_reason(sources)
	entry := {
		"target": "analysis_freshness",
		"reason": detail,
		"source": "execution_context",
	}
}

freshness_reason(sources) := sprintf("Dependency analysis evidence is stale (%s); falling back to safe baseline checks.", [sources]) if {
	sources != ""
} else := "Dependency analysis reported evidence_fresh == false; falling back to safe baseline checks."

default has_unresolved_dependencies := false

has_unresolved_dependencies if {
	count(unresolved_dependencies) > 0
}

default needs_safe_fallback := false

needs_safe_fallback if {
	not is_evidence_complete
}

needs_safe_fallback if {
	not is_evidence_fresh
}

needs_safe_fallback if {
	has_unresolved_dependencies
}

matched_recorded_tests contains match if {
	some rec in object.get(input, "recorded_test_dependencies", [])
	some mod in rec.modules
	mod in all_changed_files
	match := {
		"test_file": rec.test_file,
		"module": mod,
	}
}

reverse_graph := {target: importers |
	some dep in input.static_dependency_paths
	target := dep.to
	importers := {e.from | some e in input.static_dependency_paths; e.to == target; not is_unresolved_edge(e)}
}

reachable := graph.reachable(reverse_graph, all_changed_files)

reverse_static_importers contains edge if {
	some edge in object.get(input, "static_dependency_paths", [])
	edge.to in reachable
	not is_unresolved_edge(edge)
}

semantic_impacted_edges contains edge if {
	some edge in object.get(input, "semantic_dependency_paths", [])
	edge.producer in all_changed_files
}

semantic_impacted_files contains edge.consumer if {
	some edge in semantic_impacted_edges
}
