# Test project migration reconciliation

Scope: Supabase project `yalla-nakhrog-test` (`lipmffahpirctbfbnyof`) only. The filenames in `supabase/migrations/` now match all 20 version/name pairs returned by Supabase `list_migrations` after `20261222113113_test_cleanup_safety_guards`. This is a version/name alignment, not an independently verified byte-for-byte comparison with the historic remote SQL. No remote migration history was edited.

Connector migration `20261222112351_test_draft_address_hours_coordinates` combines the previous local `20261221160000`, `20261221160500`, `20261221161000`; their old local files were removed. The previously mismatched session, role, image, and extras files were renamed to their actual remote versions. Tests reference the new names. Earlier historical notes in `launch-readiness.md` retain the old names and describe the state at the time, not the current remote state.

Do not apply the test-specific `yn_test` migrations to production: the auto-mark migration marks **every auth user** as a test account, including existing users. Any future environment needs its own reviewed migration plan. Never blindly run `supabase db push`; first compare the remote and local migration lists and inspect the database and target project. Version alignment reduces mistaken reapplication; it is not a substitute for a preflight check.

Cleanup scope and procedure: see `test-cleanup.md`. Per-image moderation, production account deletion and storage cleanup are not implemented.
