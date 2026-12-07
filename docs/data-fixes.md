# Data fixes

One-off SQL for the Neon SQL editor. Run each block on the `staging` branch first and check it there. Run it on production only after the production migration (`docs/release-migrations.md`), and only with Martin's go-ahead. Branch Neon first, because that branch is the undo.

## Give martintest's projects to martintribo

Martin's real account is `martintribo`, which signs in with Google. His projects were made under `martintest`. These blocks move ownership of those projects to `martintribo`. They look both accounts up by username and never use a hardcoded id.

What moves:

- `project.user_id` on every project that `martintest` owns.
- Legacy projects with no `user_id`, whose `session_id` is a sign-in session that belongs to `martintest`. On `main`, a signed-in person's `session_id` was their `session.id`, so this match works while that session row still exists. The preview shows the legacy projects it can't match. Assign those by hand, by id, if Martin wants them.
- `project_change.user_id` for agent proposals made under `martintest`, so `martintribo` can accept or reject them.

What follows on its own: `project_status` rows have no owner column. They belong to their project, so they move with it.

What does not move:

- Agent tokens. A token is a credential that an agent holds for `martintest`. Moving it would let that agent act as `martintribo`. Tokens stay with `martintest`, and after the move they can only see an empty project list. Mint new ones as `martintribo`.
- Posts. A post belongs to the person who posted it. `post.project_id` still points at the same project, which now has a new owner.
- Every other account, including test and agent accounts such as `sb1778651827`, `agt1778533068` and `agentest…`. Cleaning those up is a separate change.

### 1. Preview (read-only)

Projects and who owns them:

```sql
SELECT p.id, p.name, p.hidden,
  owner.username AS owner_by_user_id,
  via_session.username AS owner_by_session,
  CASE
    WHEN p.user_id IS NOT NULL THEN 'user_id'
    WHEN p.session_id IS NULL THEN 'none'
    WHEN via_session.username IS NULL THEN 'session not found'
    ELSE 'session'
  END AS owner_source,
  (SELECT count(*) FROM project_status s WHERE s.project_id = p.id) AS statuses,
  (SELECT count(*) FROM post po WHERE po.project_id = p.id) AS posts
FROM project p
LEFT JOIN "user" owner ON owner.id = p.user_id
LEFT JOIN session s ON p.user_id IS NULL AND s.id = p.session_id
LEFT JOIN "user" via_session ON via_session.id = s.user_id
ORDER BY p.id;
```

People, with how many projects and posts each has:

```sql
SELECT u.username, u.display_name, u.deleted_at IS NOT NULL AS deleted,
  (SELECT count(*) FROM project p WHERE p.user_id = u.id) AS projects,
  (SELECT count(*) FROM project p JOIN session s ON s.id = p.session_id
     WHERE p.user_id IS NULL AND s.user_id = u.id) AS legacy_projects_by_session,
  (SELECT count(*) FROM post po WHERE po.user_id = u.id) AS posts,
  (SELECT count(*) FROM project_change c WHERE c.user_id = u.id) AS agent_changes,
  (SELECT count(*) FROM agent_token t WHERE t.user_id = u.id AND t.revoked_at IS NULL) AS live_agent_tokens,
  (SELECT string_agg(o.provider, ',') FROM oauth_account o WHERE o.user_id = u.id) AS sign_in
FROM "user" u
ORDER BY projects DESC, posts DESC, u.username;
```

Check before going on:

- Exactly one `martintest` and one `martintribo`, neither deleted. `martintribo` has `sign_in` = `google`.
- The projects you expect under `owner_by_user_id = martintest` or `owner_by_session = martintest`.
- Rows with `owner_source = 'session not found'` or `'none'` won't move. Note their ids if Martin wants them too.

### 2. Move (one statement, one transaction)

This is a single statement, so it applies completely or not at all. If either username is missing, is deleted, or matches more than one row, `pair` is empty, nothing changes, and the result shows `ok = false`. Paste it as one block.

```sql
WITH src AS (
  SELECT id FROM "user" WHERE username = 'martintest' AND deleted_at IS NULL
), dst AS (
  SELECT id FROM "user" WHERE username = 'martintribo' AND deleted_at IS NULL
), pair AS (
  SELECT src.id AS src_id, dst.id AS dst_id
  FROM src, dst
  WHERE (SELECT count(*) FROM src) = 1 AND (SELECT count(*) FROM dst) = 1 AND src.id <> dst.id
), moved_projects AS (
  UPDATE project p
  SET user_id = pair.dst_id
  FROM pair
  WHERE p.user_id = pair.src_id
     OR (p.user_id IS NULL AND p.session_id IN (SELECT s.id FROM session s WHERE s.user_id = pair.src_id))
  RETURNING p.id
), moved_changes AS (
  UPDATE project_change c
  SET user_id = pair.dst_id
  FROM pair
  WHERE c.user_id = pair.src_id
  RETURNING c.id
)
SELECT
  (SELECT count(*) FROM pair) = 1 AS ok,
  (SELECT count(*) FROM moved_projects) AS projects_moved,
  (SELECT count(*) FROM moved_changes) AS changes_moved,
  (SELECT count(*) FROM project_status s WHERE s.project_id IN (SELECT id FROM moved_projects)) AS statuses_moved_with_them,
  (SELECT string_agg(id::text, ',' ORDER BY id) FROM moved_projects) AS project_ids;
```

Expected: `ok` true, and `projects_moved` and `changes_moved` matching the preview counts for `martintest` (`projects + legacy_projects_by_session`, and `agent_changes`). Running it a second time is safe: it moves 0.

### 3. Post-check (read-only)

```sql
SELECT u.username,
  (SELECT count(*) FROM project p WHERE p.user_id = u.id) AS projects,
  (SELECT count(*) FROM project p JOIN session s ON s.id = p.session_id
     WHERE p.user_id IS NULL AND s.user_id = u.id) AS legacy_projects_by_session,
  (SELECT count(*) FROM project_change c WHERE c.user_id = u.id) AS agent_changes,
  (SELECT count(*) FROM project_status st JOIN project p ON p.id = st.project_id WHERE p.user_id = u.id) AS statuses
FROM "user" u
WHERE u.username IN ('martintest', 'martintribo')
ORDER BY u.username;
```

Expected: `martintest` 0 projects, 0 legacy projects by session, 0 agent changes. `martintribo` has the moved counts. Then sign in on the site as `martintribo` and open Projects. The projects are listed as yours, and their updates are still there.

To undo before anything else changes, restore the Neon branch you made. A reverse statement isn't safe, because after the move `martintribo`'s own projects can't be told apart from the moved ones.

Proved locally on the drift fixture (`postup_mig_drift` copy, local Postgres only): projects by `user_id` and by a live session moved, a project with an unknown session stayed, an agent change moved with its status rows, and the test accounts' rows were unchanged. A second run moved 0. Running with a misspelled username returned `ok = false` and changed nothing.
