CG RESUME BUILDER / ATS CHECKER — REPAIR UPDATE 1

This is a source overlay for your original main.github.io-main website. It contains only changed files and a new test; it is NOT a standalone site and does not contain rebuilt production assets. No candidate data is included.

INSTALL (Windows PowerShell, from the root of the original extracted website or local repository):
1. Back up or commit the original files.
2. Extract this ZIP into the website root, allowing the src/ and tests/ files to replace matching files.
3. Run: npm ci
4. Run: node tests/resume-regression.test.mjs
5. Run: npm run test:resume-pdf
6. Run: npm run build:resume
7. Run: npm run build:ats
8. Test both tools locally and commit source plus regenerated tools/resume and tools/ats assets.
Do not upload only the src/ files expecting GitHub Pages to run the new code.

TEST RESULTS IN THIS ENVIRONMENT
- New regression suite: passed (bracket preservation, existing data preservation, prompt safety, keyword boundaries, basic negation, metrics, scoring parity, supported/unsupported roles, target title and draft exclusion).
- Existing PDF layout unit test: passed.
- JS/JSX parser syntax check: passed.
- Actual PDF and Word exports of one real candidate using the original bundled jsPDF and docx libraries: generated and visually inspected, one page each.
- npm ci failed because packages were unavailable locally and registry installation did not complete. Production rebuild and browser interaction tests were not completed.

CHANGES
- New neutral Quick Mode prompts marked [CG: ...]; existing text is preserved. Unfinished marked prompts block normal builder exports; ordinary brackets are never removed. Existing unmarked legacy templates need manual review.
- Shared resume scorer used by builder and ATS; general/unknown roles show N/A keyword match; section headings rather than substring detection; bounded metric bonus; quantities and selected aliases; basic negation handling. Text readiness is not page-layout validation. Scores are not comparable to old scores.
- Safe conservative bullet rewrites; ATS auto-tailor does not add missing terms; manual skill insertion requires confirmation; phrase injection removed.
- Additional entry-level profiles; role profiles are illustrative, not formal hiring requirements.
- PDF wraps contact and metadata; tries readable font sizes 11, 10.5, 10; paginates rather than overcompresses; Word bullets corrected and metadata stacked. Preview aligned more closely.
- Local JSON draft export/import, with overwrite confirmation, validation and autosave failure notification. Import opens Full Mode and resets skip state. No cloud upload or new AI API.

REMAINING WORK
- Full browser/build tests and edge-case validation; Word/PDF exact layout parity and Unicode font support; Word portrait support; full resume-file reconstruction and structured employment record editor; evidence-based occupational database, richer language handling, persistent multiple candidate workspace, version history and undo/redo; job-specific summary generator.
- Legacy drafts may contain earlier generated unsupported claims; this update cannot determine whether the candidate has confirmed them. Review before sending.
