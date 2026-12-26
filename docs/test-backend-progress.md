# Supabase test backend — progress, not launch-ready

Project `yalla-nakhrog-test` (`lipmffahpirctbfbnyof`) only. The user explicitly waived the prior backup prerequisite for applying test migrations; no backup was taken. No production settings changed, no signup enabled and no real place published.

Applied through the Supabase connector:
- `20261222112351 test_draft_address_hours_coordinates`: owner draft and submission snapshot columns, constraints, authenticated column grants and snapshot trigger.
- `20261222112404 test_private_place_images`: private draft and submission image tables, RLS, maximum of four images per draft and snapshot trigger. There is no public image delivery or per-image approval implementation; image upload remains gated off.
- `20261222112423 test_draft_branches_offers`: private owner branches/offers, RLS, bounds and immutable submitted snapshot.

The connector generates remote migration versions; these do not match the separate local files' timestamps, or the two previously applied staging session migrations. Reconcile migration history before using automated `supabase db push`; blindly replaying local migrations will attempt duplicate DDL. Do not run this procedure against production.

Checked on the test project: seven owner/submission/image/extras tables have enabled and forced RLS, with no anonymous SELECT privilege. Two SQL transactions inserted synthetic auth rows temporarily, assumed simulated authenticated claims, tested other-user read/update/delete isolation, image maximum, fixed snapshots and reviewer image read, then explicitly rolled back. No test accounts or places were persisted by these tests; these are not real sign-ins or complete security tests. Visible public catalog count was zero. Signup remained disabled as last checked.

**Not completed:** tagging test users and records and a verified complete single-command removal procedure (do not use a destructive command yet); account-backed real-data interface and deployment; moderator approval for each image; image content safety checks; ownership/publication lifecycle; admin role enforcement and MFA; test sign-ins for two users; reviews, favorites, anti-abuse and security/load testing. Existing preview currently uses illustrative data. Email confirmation remains untested and requires a domain and SMTP before launch. Do not turn on uploads, public signup or publication on the strength of these tests.

## Subsequent test-only registry and migration alignment
Registry and cleanup migrations were applied to the test project. All existing and future auth users in this particular test project are auto-marked; the one pre-existing test account is now marked. No new persistent user or place was created. The cleanup was exercised locally and in a rolled-back test-project SQL transaction; see `test-cleanup.md` for its exact limitations and the destructive one-command invocation. It is not yet validated against a genuine Supabase Auth sign-in/identity lifecycle or Supabase Storage objects. Those objects are deliberately refused by the cleanup guard.

The 20 local migration version numbers now match the latest test project list; see `migration-history-test.md` for the limits of this comparison and the production warning. `test:draft-extras` and `test:test-cleanup` passed locally. `test:backend-e2e` failed on the catalog hidden detail assertion: HTTP status was 200 where the existing test expects 404; the root loading/streamed response may be involved, but the cause is not confirmed. Do not interpret that as a passing end-to-end test. The real-data adapter, MFA, image approval, favorites/reviews and real-account tests remain incomplete.

### Hidden-detail status investigation
The earlier 200/404 regression was reproduced locally: with the root loading boundary the body was the generic 404 and did not contain the four unique hidden fixture fields; JSON returned 404. Moving the loading boundary to `/explore` changed the HTTP response to 404. Extended local fixture tests for draft, pending, rejected, approved but unpublished, visible and hidden pass for the currently implemented catalog/list/search/favorites surfaces. A sitemap does not exist and returns 404. See `visibility-investigation.md` for scope and caveats. Real Auth login/deletion, actual-account permissions, image moderation, 2FA and the real-data UI remain untested or unimplemented.
