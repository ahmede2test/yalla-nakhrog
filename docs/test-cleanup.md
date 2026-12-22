> **Disabled on the existing shared project:** migration `20261222125540` makes all three cleanup entry points refuse to run and stops automatic test-marking of new accounts. Historical instructions below describe the former isolated-test setup and must not be run on this shared project. No alternative cleanup command is approved.

# Test-project cleanup — destructive, test project only

Scope: project `yalla-nakhrog-test` (`lipmffahpirctbfbnyof`). All accounts in this isolated project are considered test accounts and are automatically recorded in the private `yn_test.accounts` table. Existing accounts were marked too: **cleanup will delete the existing account used in prior tests**. Drafts and editorial candidates owned by marked accounts are recorded in `yn_test.drafts` and `yn_test.candidates`. Related submissions, DB-stored image bytes, branches, offers, review events and catalog records are removed by the cleanup function. Auth users are deleted from the database; test sessions and user rate limits that use on-delete-cascade are also removed.

Once you intentionally want to delete them, run the following **only in the SQL editor of the test project**, as the privileged project owner:

```sql
SELECT yn_test.remove_all();
```

It is irreversible outside a transaction. It is not an API and is unavailable to `anon`/`authenticated`. The cleanup fails atomically if a test reviewer/publisher is linked to an unmarked record, if any Supabase Storage objects exist, or if a new unreviewed `app_private` table appears. Never use this command on production. As the schema evolves, update and retest this procedure before creating data in new tables or storage. No guarantee is made for other external services or unreviewed schemas. Deleting Supabase Auth user rows has only been tested with synthetic users in a rolled-back transaction, not a live sign-in followed by deletion; the Supabase Auth API, identities, and sessions need an integration test before treating it as an all-encompassing cleanup for live test identities.

Tests: locally, `node tests/test-cleanup.cjs` tests removal of marked users, draft/images/branches/offers, submission snapshot, editorial/candidate/catalog records, preservation of an unmarked user/draft, repeat invocation, denied app-role access, and fail-closed behavior for storage objects, new tables and test reviewer on an unmarked record. On the real test project, one SQL transaction created synthetic marked and manually unmarked control users, draft, branch, offer, bytea image and submission, called this function, asserted marked records gone and controls remained, then `ROLLBACK`. This did not persist or actually delete accounts. The pre-existing user remains, marked for later cleanup.

## Illustrative catalog (test project)
As of migration `20261222115623_test_demo_catalog`, the 30 illustrative records are stored separately in `yn_test.demo_places` with `is_test=true`. Images are existing generated files in the repository; only their paths are in the database, not uploaded Storage objects. The one cleanup function now also removes these rows. **Do not run it now**: it still deletes every account tagged in this test project, not just one selected owner. Local PGlite tests exercise removal of the 30 synthetic rows, preservation of an unmarked user, denial to app roles and atomic failure when Storage objects exist. This is not a real Auth lifecycle test and does not establish complete cleanup of live Auth identities.
