package collex.evidence

import rego.v1

valid_states := {
	"verified",
	"missing",
	"stale",
	"failed",
	"inconclusive",
	"manual_required",
	"superseded",
}

claims := object.get(input, "claims", [])

claim_state(c) := object.get(c, "state", "missing")

is_required(c) if {
	object.get(c, "required", true) == true
}

is_approved(c) if {
	object.get(c, "approved", false) == true
}

valid_claims contains c.id if {
	some c in claims
	claim_state(c) == "verified"
}

valid_claims contains c.id if {
	some c in claims
	claim_state(c) == "manual_required"
	is_approved(c)
}

invalidated_claims contains c.id if {
	some c in claims
	claim_state(c) in {"stale", "superseded"}
}

failed_claims contains c.id if {
	some c in claims
	claim_state(c) in {"failed", "inconclusive"}
}

missing_claims contains c.id if {
	some c in claims
	is_required(c)
	claim_state(c) == "missing"
}

missing_approvals contains c.id if {
	some c in claims
	is_required(c)
	claim_state(c) == "manual_required"
	not is_approved(c)
}

default all_required_verified := false

all_required_verified if {
	count(invalidated_claims) == 0
	count(failed_claims) == 0
	count(missing_claims) == 0
	count(missing_approvals) == 0
	every c in claims {
		not is_required(c)
	}
}

all_required_verified if {
	count(invalidated_claims) == 0
	count(failed_claims) == 0
	count(missing_claims) == 0
	count(missing_approvals) == 0
	some required_c in claims
	is_required(required_c)
	every c in claims {
		claim_satisfied_or_optional(c)
	}
}

claim_satisfied_or_optional(c) if {
	not is_required(c)
}

claim_satisfied_or_optional(c) if {
	is_required(c)
	c.id in valid_claims
}

summary := {
	"valid_claims": sort(valid_claims),
	"invalidated_claims": sort(invalidated_claims),
	"failed_claims": sort(failed_claims),
	"missing_claims": sort(missing_claims),
	"missing_approvals": sort(missing_approvals),
	"has_stale": count(invalidated_claims) > 0,
	"has_failed": count(failed_claims) > 0,
	"has_missing": count(missing_claims) > 0,
	"has_missing_approvals": count(missing_approvals) > 0,
	"all_required_verified": all_required_verified,
}
