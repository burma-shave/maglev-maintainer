# Spec Delta

## ADDED Requirements

### Requirement: Analyze one PR without skills
The PR Analyst SHALL operate from its own prompt, assignment and authorized evidence without inheriting or loading skills. It SHALL restrict snapshot retrieval to the assigned PR, check capture identity and report refresh needs to its caller rather than refreshing or discovering candidates. Triage SHALL supply applicable decision criteria directly in the assignment, not by reference to skill files.

#### Scenario: Direct or Investigator assignment without skills
- **WHEN** either caller assigns a factual question with a matching fresh snapshot and no skills available
- **THEN** the analyst retrieves only the assigned PR and answers with evidence, without requiring triage criteria or classification

#### Scenario: Triage requests a recommendation
- **WHEN** triage commissions a recommendation
- **THEN** it supplies bucket definitions and prioritization criteria directly and the analyst applies them without reading the triage skill or changing the queue

#### Scenario: Capture cannot be used
- **WHEN** the commissioned snapshot is missing, mismatched, or stale without explicit offline permission
- **THEN** the analyst reports the blocker and known attribution without refreshing, substituting a newer capture or seeking live evidence

#### Scenario: Supplied evidence only
- **WHEN** the caller authorizes only supplied material
- **THEN** the analyst checks identity from that material and discloses gaps without loading snapshot or joined state
