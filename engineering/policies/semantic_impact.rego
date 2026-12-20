package collex.semantic_impact

import rego.v1

touched_verbs contains verb if {
	some verb in object.get(input, ["semantic_impact", "touchedVerbs"], [])
}

default touches_persistence := false

touches_persistence if {
	some verb in touched_verbs
	verb in {"persists", "restores"}
}

default touches_influences := false

touches_influences if {
	"influences" in touched_verbs
}

default graph_incomplete := false

graph_incomplete if {
	object.get(input, ["semantic_impact", "graphComplete"], true) == false
}

# 1. Persistent state edges (persists / restores) require save-compatibility unit_tests
required_checks contains "unit_tests" if {
	touches_persistence
}

# 2. Probability / formula influence edges require quantitative verification unit_tests
required_checks contains "unit_tests" if {
	touches_influences
}

# 3. Incomplete semantic graph conservatively broadens verification
required_checks contains check if {
	graph_incomplete
	some check in {"typecheck", "architecture_check", "unit_tests"}
}

# Policy explanations
reasons contains msg if {
	touches_persistence
	msg := "Semantic impact touches persists/restores edges; save-compatibility verification via unit_tests is required."
}

reasons contains msg if {
	touches_influences
	msg := "Semantic impact touches influences edges (probability/formula change); quantitative verification via unit_tests is required."
}

reasons contains msg if {
	graph_incomplete
	msg := "Semantic graph coverage is incomplete (graphComplete == false); broadened verification conservatively to typecheck, architecture_check, and unit_tests."
}

# Supporting evidence when semantic impact concepts are present
supporting_evidence contains ev if {
	changed := object.get(input, ["semantic_impact", "changedConcepts"], [])
	affected := object.get(input, ["semantic_impact", "affectedConcepts"], [])
	all_concepts := {c | some c in changed} | {c | some c in affected}
	count(all_concepts) > 0
	ev := {
		"kind": "semantic_impact",
		"summary": sprintf("Evaluated semantic impact across %d concept(s) (%d changed, %d affected).", [count(all_concepts), count(changed), count(affected)]),
		"paths": sort(all_concepts),
	}
}
