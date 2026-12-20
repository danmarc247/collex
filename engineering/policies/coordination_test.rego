package collex.coordination_test

import rego.v1

import data.collex.coordination

test_same_writes_triggers_strong_coordination if {
	rep := coordination.report with input as {"claims": [
		{
			"bead": "Collex-a1",
			"writes": ["rating.friction"],
			"affects": ["combat.elite-promotion"],
			"preserves": ["economy.tier6-minimum-level"],
		},
		{
			"bead": "Collex-b2",
			"writes": ["rating.friction"],
			"affects": ["economy.tier6-weight"],
			"preserves": ["rating.friction.maximum"],
		},
	]}

	rep.claim_count == 2
	rep.pair_count == 1
	rep.has_blocking_conflict == true
	rep.overall_level == "strong_coordination"
	count(rep.strong_coordination) == 1
	rep.strong_coordination[0].beads == ["Collex-a1", "Collex-b2"]
	rep.strong_coordination[0].kind == "same_state_writer"
	rep.strong_coordination[0].concepts == ["rating.friction"]
}

test_preserves_collision_triggers_strong_coordination if {
	rep := coordination.report with input as {"claims": [
		{
			"bead": "Collex-a1",
			"writes": ["rating.still-steps"],
			"affects": ["rating.friction"],
			"preserves": [],
		},
		{
			"bead": "Collex-b2",
			"writes": ["combat.enemy-wake"],
			"affects": ["combat.elite-promotion"],
			"preserves": ["rating.friction"],
		},
	]}

	rep.has_blocking_conflict == true
	rep.overall_level == "strong_coordination"
	count(rep.strong_coordination) == 1
	rep.strong_coordination[0].kind == "same_invariant"
	rep.strong_coordination[0].concepts == ["rating.friction"]
}

test_writer_consumer_triggers_dependency_notification if {
	rep := coordination.report with input as {"claims": [
		{
			"bead": "Collex-a1",
			"writes": ["rating.friction"],
			"affects": ["economy.tier6-weight"],
			"preserves": [],
		},
		{
			"bead": "Collex-b2",
			"writes": ["combat.elite-scaling"],
			"affects": ["rating.friction"],
			"preserves": [],
		},
	]}

	rep.has_blocking_conflict == false
	rep.overall_level == "dependency_notification"
	count(rep.dependency_notification) == 1
	rep.dependency_notification[0].kind == "writer_consumer"
	rep.dependency_notification[0].concepts == ["rating.friction"]
}

test_shared_affects_triggers_combined_verification if {
	rep := coordination.report with input as {"claims": [
		{
			"bead": "Collex-a1",
			"writes": ["rating.still-steps"],
			"affects": ["economy.tier6-weight"],
			"preserves": [],
		},
		{
			"bead": "Collex-b2",
			"writes": ["economy.rarity-curve"],
			"affects": ["economy.tier6-weight"],
			"preserves": [],
		},
	]}

	rep.has_blocking_conflict == false
	rep.overall_level == "combined_verification"
	count(rep.combined_verification) == 1
	rep.combined_verification[0].kind == "shared_downstream_outcome"
	rep.combined_verification[0].concepts == ["economy.tier6-weight"]
}

test_disjoint_claims_allow_independent_execution if {
	rep := coordination.report with input as {"claims": [
		{
			"bead": "Collex-a1",
			"writes": ["rating.friction"],
			"affects": ["combat.elite-promotion"],
			"preserves": ["rating.friction.maximum"],
		},
		{
			"bead": "Collex-b2",
			"writes": ["audio.footstep-mix"],
			"affects": ["audio.master-gain"],
			"preserves": ["audio.clipping-ceiling"],
		},
	]}

	rep.has_blocking_conflict == false
	rep.overall_level == "independent_execution"
	count(rep.independent_execution) == 1
	rep.independent_execution[0].kind == "unrelated"
	rep.independent_execution[0].concepts == []
}

test_mixed_claims_classify_each_pair_proportionally if {
	rep := coordination.report with input as {"claims": [
		{
			"bead": "Collex-a1",
			"writes": ["rating.friction"],
			"affects": ["combat.elite-promotion"],
			"preserves": ["economy.tier6-minimum-level"],
		},
		{
			"bead": "Collex-b2",
			"writes": ["rating.friction"],
			"affects": ["economy.tier6-weight"],
			"preserves": [],
		},
		{
			"bead": "Collex-c3",
			"writes": ["hud.minimap-zoom"],
			"affects": ["hud.overlay-layout"],
			"preserves": [],
		},
	]}

	rep.claim_count == 3
	rep.pair_count == 3
	rep.has_blocking_conflict == true
	rep.overall_level == "strong_coordination"
	count(rep.strong_coordination) == 1
	count(rep.independent_execution) == 2
}
