package collex.coordination

import rego.v1

claims := object.get(input, "claims", [])

concept_set(claim, field) := {c | some c in object.get(claim, field, [])}

classify_pair(a, b) := result if {
	a_writes := concept_set(a, "writes")
	a_affects := concept_set(a, "affects")
	a_preserves := concept_set(a, "preserves")

	b_writes := concept_set(b, "writes")
	b_affects := concept_set(b, "affects")
	b_preserves := concept_set(b, "preserves")

	same_writes := a_writes & b_writes
	preserves_collisions := ((a_writes | a_affects) & b_preserves) | ((b_writes | b_affects) & a_preserves)
	writer_consumer := (a_writes & b_affects) | (b_writes & a_affects)
	shared_affects := a_affects & b_affects

	result := pair_classification(a.bead, b.bead, same_writes, preserves_collisions, writer_consumer, shared_affects)
}

pair_classification(bead_a, bead_b, same_writes, preserves_collisions, writer_consumer, shared_affects) := {
	"beads": [bead_a, bead_b],
	"level": "strong_coordination",
	"kind": strong_kind(same_writes, preserves_collisions),
	"concepts": sort(same_writes | preserves_collisions),
	"reason": sprintf("Claims %s and %s collide on shared writes or preserved invariants.", [bead_a, bead_b]),
} if {
	count(same_writes) > 0
} else := {
	"beads": [bead_a, bead_b],
	"level": "strong_coordination",
	"kind": "same_invariant",
	"concepts": sort(preserves_collisions),
	"reason": sprintf("Claims %s and %s collide with a preserved invariant.", [bead_a, bead_b]),
} if {
	count(preserves_collisions) > 0
} else := {
	"beads": [bead_a, bead_b],
	"level": "dependency_notification",
	"kind": "writer_consumer",
	"concepts": sort(writer_consumer),
	"reason": sprintf("Claim writes intersect another claim's affected concepts between %s and %s.", [bead_a, bead_b]),
} if {
	count(writer_consumer) > 0
} else := {
	"beads": [bead_a, bead_b],
	"level": "combined_verification",
	"kind": "shared_downstream_outcome",
	"concepts": sort(shared_affects),
	"reason": sprintf("Claims %s and %s share downstream affected outcomes.", [bead_a, bead_b]),
} if {
	count(shared_affects) > 0
} else := {
	"beads": [bead_a, bead_b],
	"level": "independent_execution",
	"kind": "unrelated",
	"concepts": [],
	"reason": sprintf("Claims %s and %s are semantically disjoint.", [bead_a, bead_b]),
}

strong_kind(same_writes, preserves_collisions) := "same_state_writer_and_invariant" if {
	count(same_writes) > 0
	count(preserves_collisions) > 0
} else := "same_state_writer"

pairs := [classify_pair(claims[i], claims[j]) |
	some i, j
	claims[i]
	claims[j]
	i < j
]

strong_coordination := [p | some p in pairs; p.level == "strong_coordination"]

dependency_notification := [p | some p in pairs; p.level == "dependency_notification"]

combined_verification := [p | some p in pairs; p.level == "combined_verification"]

independent_execution := [p | some p in pairs; p.level == "independent_execution"]

default overall_level := "independent_execution"

overall_level := "strong_coordination" if {
	count(strong_coordination) > 0
} else := "dependency_notification" if {
	count(dependency_notification) > 0
} else := "combined_verification" if {
	count(combined_verification) > 0
}

report := {
	"claim_count": count(claims),
	"pair_count": count(pairs),
	"pairs": pairs,
	"strong_coordination": strong_coordination,
	"dependency_notification": dependency_notification,
	"combined_verification": combined_verification,
	"independent_execution": independent_execution,
	"has_blocking_conflict": count(strong_coordination) > 0,
	"overall_level": overall_level,
}
