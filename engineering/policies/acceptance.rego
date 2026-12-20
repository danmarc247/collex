package collex.acceptance

import rego.v1

import data.collex.evidence

beads := object.get(input, "beads", [])

checks := object.get(input, "checks", [])

scenarios := object.get(input, "scenarios", [])

blocking_dependencies := object.get(input, "blocking_dependencies", [])

evidence_present := object.get(input, "evidence_present", true)

default has_closed_beads := false

has_closed_beads if {
	some b in beads
	object.get(b, "status", "open") == "closed"
}

open_beads contains b.id if {
	some b in beads
	object.get(b, "status", "open") != "closed"
}

default all_beads_closed := false

all_beads_closed if {
	count(beads) > 0
	count(open_beads) == 0
}

failed_checks contains c.check_id if {
	some c in checks
	object.get(c, "status", "failed") != "passed"
}

failed_scenarios contains s.scenario if {
	some s in scenarios
	object.get(s, "status", "pending") in {"failed", "inconclusive"}
}

stale_scenarios contains s.scenario if {
	some s in scenarios
	object.get(s, "status", "pending") in {"stale", "superseded"}
}

missing_scenarios contains s.scenario if {
	some s in scenarios
	object.get(s, "status", "pending") in {"pending", "skipped", "missing"}
}

scenario_missing_approvals contains s.scenario if {
	some s in scenarios
	object.get(s, "status", "pending") == "manual_required"
	object.get(s, "approved", false) != true
}

explicit_missing_approvals contains id if {
	some id in object.get(input, "manual_approvals_missing", [])
}

all_missing_approvals := (evidence.missing_approvals | scenario_missing_approvals) | explicit_missing_approvals

default integration_valid := false

integration_valid if {
	evidence_present
	object.get(input, "integration_valid", true) == true
	count(failed_checks) == 0
}

default is_stale := false

is_stale if {
	object.get(input, "evidence_stale", false) == true
}

is_stale if {
	count(evidence.invalidated_claims) > 0
}

is_stale if {
	count(stale_scenarios) > 0
}

default has_failed := false

has_failed if {
	evidence_present
	not is_stale
	not integration_valid
}

has_failed if {
	count(evidence.failed_claims) > 0
}

has_failed if {
	count(failed_scenarios) > 0
}

default has_missing_approvals := false

has_missing_approvals if {
	count(all_missing_approvals) > 0
}

default has_blocking_dependencies := false

has_blocking_dependencies if {
	count(blocking_dependencies) > 0
}

default has_missing_evidence := false

has_missing_evidence if {
	not evidence_present
}

has_missing_evidence if {
	count(evidence.missing_claims) > 0
}

has_missing_evidence if {
	count(missing_scenarios) > 0
}

has_missing_evidence if {
	object.get(input, "require_scenarios", false) == true
	count(scenarios) == 0
	count(evidence.claims) == 0
}

default accepted := false

accepted if {
	all_beads_closed
	evidence_present
	integration_valid
	not is_stale
	not has_failed
	not has_missing_evidence
	not has_blocking_dependencies
	not has_missing_approvals
	evidence.all_required_verified
}

default verdict := "missing_evidence"

verdict := "missing_evidence" if {
	not evidence_present
} else := "stale" if {
	is_stale
} else := "failed" if {
	has_failed
} else := "manual_required" if {
	has_missing_approvals
} else := "open_beads" if {
	not all_beads_closed
} else := "open_beads" if {
	has_blocking_dependencies
} else := "missing_evidence" if {
	has_missing_evidence
} else := "verified" if {
	accepted
}

default preserve_closed_implementation_beads := false

preserve_closed_implementation_beads if {
	verdict == "stale"
	has_closed_beads
}

default proposed_action := "collect_evidence"

proposed_action := "accept" if {
	verdict == "verified"
} else := "reopen_acceptance_and_spawn_verification" if {
	verdict == "stale"
} else := "fix_failed_checks" if {
	verdict == "failed"
} else := "await_human_approval" if {
	verdict == "manual_required"
} else := "complete_open_beads" if {
	verdict == "open_beads"
} else := "collect_evidence" if {
	verdict == "missing_evidence"
}

reasons contains msg if {
	not evidence_present
	msg := "No structured evidence record found for deliverable."
}

reasons contains msg if {
	is_stale
	msg := sprintf("Evidence is stale (%d invalidated claim(s)); reopen acceptance while preserving closed implementation Beads and run targeted verification.", [count(evidence.invalidated_claims)])
}

reasons contains msg if {
	has_failed
	msg := sprintf("Verification checks or claims failed (%d failed check(s), %d failed claim(s)).", [count(failed_checks), count(evidence.failed_claims)])
}

reasons contains msg if {
	has_missing_approvals
	msg := sprintf("Missing required human approval for: %s.", [concat(", ", sort(all_missing_approvals))])
}

reasons contains msg if {
	count(open_beads) > 0
	msg := sprintf("Linked Beads still open: %s.", [concat(", ", sort(open_beads))])
}

reasons contains msg if {
	count(beads) == 0
	msg := "No linked implementation Beads found for deliverable."
}

reasons contains msg if {
	has_blocking_dependencies
	msg := sprintf("Unresolved blocking dependencies: %s.", [concat(", ", sort({d | some d in blocking_dependencies}))])
}

reasons contains msg if {
	evidence_present
	count(evidence.missing_claims) > 0
	msg := sprintf("Missing required claim evidence for: %s.", [concat(", ", sort(evidence.missing_claims))])
}

reasons contains msg if {
	evidence_present
	count(missing_scenarios) > 0
	msg := sprintf("Incomplete scenario evidence for: %s.", [concat(", ", sort(missing_scenarios))])
}

reasons contains msg if {
	accepted
	msg := "All linked Beads are closed, integration is valid, all required scenarios/claims are verified, and required approvals are present."
}

decision := {
	"accepted": accepted,
	"verdict": verdict,
	"preserve_closed_implementation_beads": preserve_closed_implementation_beads,
	"proposed_action": proposed_action,
	"invalidated_claims": sort(evidence.invalidated_claims),
	"valid_claims": sort(evidence.valid_claims),
	"failed_claims": sort(evidence.failed_claims),
	"missing_claims": sort(evidence.missing_claims),
	"missing_approvals": sort(all_missing_approvals),
	"reasons": sort(reasons),
}
