# Blueprint pilot release — November 30, 2026

## 2026-11-29 — Pilot release preparation

- Combined reviewed main `6d65c5d` (Fluid, PR #108) with the previously tested sync-recency fix, Notes page thumbnails, and optional app styles. Installing main alone would remove those later native features and the recency fix. No new product feature, storage schema, backend rule, or backup format was introduced.
- The recency merge is limited to valid project `data.lastOpenedAt` values; competing note contents still require conflict review. Notes thumbnails preserve original editable ink. Style preferences remain optional and retain independent color selections.
- Automated verification: all 77 Node tests passed. The full Chromium run passed 437 of 438 cases; the remaining contrast fixture assumed today was a weekday and failed before evaluating colors on Sunday. Pinning that fixture to a weekday passed in Chromium and WebKit. The targeted WebKit run likewise passed 22 of 23 before that fixture correction, with the corrected remaining case passing separately. No application assertion was removed or weakened.
- The existing native project compiled and signature verification passed with its existing bundle/signing identity. Pilot build number is `20261129`, marketing version `1.0`. Installed in place on both native devices and launched successfully. Post-launch saved-data readback confirmed unchanged planners and Notes and byte-identical original native drawings. Full planner and native drawing copies were retained privately before installation. Visual appearance, physical Pencil input, and live sync status still require separate owner confirmation. Private backups and diagnostic details remain outside this repository.
- PR #104 remains excluded. Physical Pencil/touch behavior is separate from automated browser fixtures; do not infer device verification from compilation.


- Owner confirmed that Notes/handwriting look right and both devices show Up to date. A transient two-edit conflict notice was reported without field names; the subsequent iPhone checkpoint was completed with no pending operation. No agent-controlled conflict resolution or cloud-data write occurred; the original notice’s cause is unproven.
