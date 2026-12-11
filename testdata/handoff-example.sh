#!/usr/bin/env bash
# Documentation fixture only: hypothetical ExampleOrg/transit targets.
# Human execution writes immediately. Requires Bash, gh authentication, mktemp,
# cmp, realpath, stat. Output parents must be trusted and operator-agreed.
# Comments/issues/reviews can duplicate on reruns. Never automatically retry.
set -euo pipefail
# Retained output uses the operator's cooperative umask/default ACLs.
output_path='' # Optional: replace with an agreed absolute, new output path.
if [[ -n "$output_path" ]]; then
  parent=$(dirname -- "$output_path")
  [[ "$output_path" = /* && ! -L "$output_path" && ! -e "$output_path" ]]
  [[ "$(realpath -e -- "$parent")" = "$parent" ]]
  mode=$(stat -c %a -- "$parent")
  # Group-write is intentional for the agreed shared group, not world-write.
  (( (8#$mode & 0002) == 0 ))
  set -o noclobber
  exec 9> "$output_path"
  set +o noclobber
  # Native 0666 creation retains operator umask/default ACL policy.
  # Confirm the agreed group and both users' traversal before handing off.
fi
record() {
  printf '%s\n' "$*"
  if [[ -n "$output_path" ]] && ! printf '%s\n' "$*" >&9; then
    printf '%s\n' 'Output recording failed; preceding action may have succeeded. Stopping further writes.' >&2
    exit 1
  fi
}
trap 'printf "%s\n" "Interrupted; publication may be uncertain. Inspect earlier output before rerunning." >&2; exit 130' INT TERM
# Posted text stays beside its write command as literal stdin.
record 'Posting issue comment: ExampleOrg/transit#7'
if result=$(gh issue comment 7 --repo ExampleOrg/transit --body-file - 2>&1 <<'COMMENT_BODY'
Please add tests for empty input.
Literal shell-like text: $(touch SHOULD_NOT_EXIST), `id`, "$HOME", and 'quotes'.
COMMENT_BODY
); then
  record "Issue #7 comment succeeded: $result"
else
  record "Issue #7 comment failed or uncertain: $result"
  exit 1
fi
# Change only selected labels; preserve all unrelated labels.
for issue in 7 8; do
  record "Updating selected labels: ExampleOrg/transit#$issue"
  if result=$(gh issue edit "$issue" --repo ExampleOrg/transit --add-label needs-tests --remove-label triage 2>&1); then
    record "Issue #$issue labels succeeded: $result"
  else
    record "Issue #$issue labels failed or uncertain: $result"
    exit 1
  fi
done
# Guard a review with its expected head. Check/write is not atomic on GitHub.
expected_head='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
actual_head=$(gh pr view 9 --repo ExampleOrg/transit --json headRefOid --jq .headRefOid)
if [[ "$actual_head" != "$expected_head" ]]; then
  record 'PR #9 head conflict; review not submitted.'
  exit 1
fi
# Body-only submission is explicitly agreed in this hypothetical example.
record 'Submitting agreed body-only review: ExampleOrg/transit#9'
if result=$(gh pr review 9 --repo ExampleOrg/transit --request-changes --body-file - 2>&1 <<'REVIEW_BODY'
Please address the agreed body-only finding: empty input must return an empty result.
REVIEW_BODY
); then
  record "PR #9 review succeeded: $result"
else
  record "PR #9 review failed or uncertain: $result"
  exit 1
fi
# Exception: temporary snapshots preserve exact bytes for conflict checks only.
# They are not submission payloads; the replacement text stays inline below.
check_dir=$(umask 077; mktemp -d /tmp/maglev-handoff.XXXXXXXX)
trap 'rm -rf -- "$check_dir"' EXIT
cat > "$check_dir/expected.md" <<'EXPECTED_BODY'
Original PR description.
EXPECTED_BODY
cat > "$check_dir/desired.md" <<'DESIRED_BODY'
Updated PR description with the agreed test plan.
DESIRED_BODY
# --template emits the JSON body as-is, without jq's added newline.
gh pr view 9 --repo ExampleOrg/transit --json body --template '{{.body}}' > "$check_dir/current.md"
if cmp -s "$check_dir/current.md" "$check_dir/desired.md"; then
  record 'PR #9 description already matches; no replacement.'
elif cmp -s "$check_dir/current.md" "$check_dir/expected.md"; then
  record 'Replacing unchanged PR description: ExampleOrg/transit#9'
  if result=$(gh pr edit 9 --repo ExampleOrg/transit --body-file - 2>&1 <<'DESCRIPTION_BODY'
Updated PR description with the agreed test plan.
DESCRIPTION_BODY
); then
    record "PR #9 description succeeded: $result"
  else
    record "PR #9 description failed or uncertain: $result"
    exit 1
  fi
else
  record 'PR #9 description conflict; replacement stopped.'
  exit 1
fi
record 'Listed actions finished. This does not automatically complete pending proposals.'
