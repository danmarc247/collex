package collex.acceptance_test

import rego.v1

import data.collex.acceptance
import data.collex.evidence

test_verified_deliverable_is_accepted if {
	dec := acceptance.decision with input as {
		"beads": [{"id": "Collex-ll36.1", "status": "closed"}],
		"evidence_present": true,
		"integration_valid": true,
		"checks": [{"check_id": "unit_tests", "status": "passed"}],
		"scenarios": [{"scenario": "Policy evaluates acceptance", "status": "passed"}],
		"claims": [
			{"id": "rating.friction.maximum", "state": "verified"},
			{"id": "rating.stillness.threshold", "state": "verified"},
		],
		"blocking_dependencies": [],
	}
	dec.accepted == true
	dec.verdict == "verified"
	dec.preserve_closed_implementation_beads == false
	dec.proposed_action == "accept"
	dec.missing_approvals == []
	dec.invalidated_claims == []
}

test_missing_human_approval_blocks_autonomous_acceptance if {
	dec := acceptance.decision with input as {
		"beads": [{"id": "Collex-ll36.2", "status": "closed"}],
		"evidence_present": true,
		"integration_valid": true,
		"checks": [{"check_id": "unit_tests", "status": "passed"}],
		"scenarios": [{"scenario": "Automated tests pass", "status": "passed"}],
		"claims": [
			{"id": "rating.friction.maximum", "state": "verified"},
			{"id": "look.lighting.signoff", "state": "manual_required", "approved": false},
		],
		"blocking_dependencies": [],
	}
	dec.accepted == false
	dec.verdict == "manual_required"
	dec.proposed_action == "await_human_approval"
	dec.missing_approvals == ["look.lighting.signoff"]
}

test_granted_human_approval_permits_acceptance if {
	dec := acceptance.decision with input as {
		"beads": [{"id": "Collex-ll36.2", "status": "closed"}],
		"evidence_present": true,
		"integration_valid": true,
		"checks": [{"check_id": "unit_tests", "status": "passed"}],
		"scenarios": [{"scenario": "Automated tests pass", "status": "passed"}],
		"claims": [
			{"id": "rating.friction.maximum", "state": "verified"},
			{"id": "look.lighting.signoff", "state": "manual_required", "approved": true},
		],
		"blocking_dependencies": [],
	}
	dec.accepted == true
	dec.verdict == "verified"
	dec.proposed_action == "accept"
	dec.missing_approvals == []
}

test_stale_evidence_preserves_closed_implementation_beads if {
	dec := acceptance.decision with input as {
		"beads": [
			{"id": "Collex-impl.1", "status": "closed"},
			{"id": "Collex-impl.2", "status": "closed"},
		],
		"evidence_present": true,
		"integration_valid": false,
		"evidence_stale": true,
		"checks": [{"check_id": "unit_tests", "status": "passed"}],
		"claims": [
			{"id": "rating.stillness.threshold", "state": "stale"},
			{"id": "rating.friction.maximum", "state": "verified"},
		],
		"blocking_dependencies": [],
	}
	dec.accepted == false
	dec.verdict == "stale"
	dec.preserve_closed_implementation_beads == true
	dec.proposed_action == "reopen_acceptance_and_spawn_verification"
	dec.invalidated_claims == ["rating.stillness.threshold"]
	dec.valid_claims == ["rating.friction.maximum"]
}

test_failed_checks_produce_failed_verdict if {
	dec := acceptance.decision with input as {
		"beads": [{"id": "Collex-ll36.3", "status": "closed"}],
		"evidence_present": true,
		"integration_valid": false,
		"checks": [{"check_id": "unit_tests", "status": "failed"}],
		"claims": [{"id": "rating.stillness.threshold", "state": "failed"}],
		"blocking_dependencies": [],
	}
	dec.accepted == false
	dec.verdict == "failed"
	dec.proposed_action == "fix_failed_checks"
	dec.failed_claims == ["rating.stillness.threshold"]
}

test_missing_evidence_produces_collect_evidence if {
	dec := acceptance.decision with input as {
		"beads": [{"id": "Collex-ll36.4", "status": "closed"}],
		"evidence_present": false,
		"integration_valid": false,
		"claims": [],
		"blocking_dependencies": [],
	}
	dec.accepted == false
	dec.verdict == "missing_evidence"
	dec.proposed_action == "collect_evidence"
}

test_open_beads_block_acceptance if {
	dec := acceptance.decision with input as {
		"beads": [
			{"id": "Collex-ll36.1", "status": "closed"},
			{"id": "Collex-ll36.2", "status": "in_progress"},
		],
		"evidence_present": true,
		"integration_valid": true,
		"checks": [{"check_id": "unit_tests", "status": "passed"}],
		"claims": [{"id": "rating.friction.maximum", "state": "verified"}],
		"blocking_dependencies": [],
	}
	dec.accepted == false
	dec.verdict == "open_beads"
	dec.proposed_action == "complete_open_beads"
}

test_blocking_dependency_blocks_acceptance if {
	dec := acceptance.decision with input as {
		"beads": [{"id": "Collex-ll36.1", "status": "closed"}],
		"evidence_present": true,
		"integration_valid": true,
		"checks": [{"check_id": "unit_tests", "status": "passed"}],
		"claims": [{"id": "rating.friction.maximum", "state": "verified"}],
		"blocking_dependencies": ["Collex-blocker.1"],
	}
	dec.accepted == false
	dec.verdict == "open_beads"
	dec.proposed_action == "complete_open_beads"
}

test_evidence_seven_states_classification if {
	sum := evidence.summary with input as {
		"claims": [
			{"id": "c.verified", "state": "verified"},
			{"id": "c.missing", "state": "missing"},
			{"id": "c.stale", "state": "stale"},
			{"id": "c.failed", "state": "failed"},
			{"id": "c.inconclusive", "state": "inconclusive"},
			{"id": "c.manual", "state": "manual_required", "approved": false},
			{"id": "c.superseded", "state": "superseded"},
		],
	}
	sum.valid_claims == ["c.verified"]
	sum.missing_claims == ["c.missing"]
	sum.invalidated_claims == ["c.stale", "c.superseded"]
	sum.failed_claims == ["c.failed", "c.inconclusive"]
	sum.missing_approvals == ["c.manual"]
	sum.all_required_verified == false
}
