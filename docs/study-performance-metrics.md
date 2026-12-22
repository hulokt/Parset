# Study performance definitions

The continuous dashboard reads the existing owner-scoped `study_performance_rows` RPC in pages. Its unit is one assigned question in a completed session. Repeated practice across separate sessions contributes separate attempts. A changed answer within the same session contributes its final outcome. Historical snapshots provide the classification. The catalog denominator uses the current bundled bank, with known official identifiers mapped to that catalog.

| Measure | Definition |
| --- | --- |
| Session score | Correct divided by scored assignments. Assigned unanswered questions remain in the denominator. Answer records whose grades are unknown are reported as ungraded and excluded from the derived score denominator. The historical RPC cannot establish whether every unanswered item had a usable grading key. |
| Answer accuracy | Correct divided by correct plus incorrect. |
| Completion | Answers submitted, including ungraded, divided by assigned questions. |
| Attempts | Submitted final answers across matching completed sessions. |
| Latest-result accuracy | Correct divided by graded answers after selecting the latest graded attempt per stable question identity in scope. |
| Current bank coverage | Matched unique attempted items divided by current eligible catalog items for the selected taxonomy. Legacy items outside the current catalog can contribute to attempts and unique performance counts. |
| Completed sessions | Distinct sessions completed in the local date range that contain matching assignments. Average score and duration require a fully matching session. |
| Study time | Elapsed session time for fully matching sessions. Partial sessions contribute available active time for matching questions. Those measurements have different coverage and the interface labels the distinction. |
| Activity | Uses recorded answer/activity timestamps, falling back to session completion where the RPC has no item timestamp. Full-session time is attributed to completion day. A completed session or recorded question visit can count as activity with zero submitted answers. |

The legacy PDF uses the existing snapshot pipeline and its original All time and Last 7 days scopes from commit `eb9cca0`. Its document, calculation pipeline, filename and download handler are preserved. Dashboard filters beyond Last 7 days do not alter the PDF.

Historical answer changes, countdown time remaining, and reliable format-level or flag-level aggregate metadata are unavailable through the existing performance RPC. The dashboard does not estimate per-question time from elapsed session time. Time-binned and pacing charts use recorded measurements. Throughput uses the measured active time on graded items. Calendar events do not count as study activity. Platform benchmark and hour-of-day comparisons are omitted because measurement coverage does not establish a reliable baseline for them.
