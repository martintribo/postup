# Production cleanup: test and demo data

Paste-ready SQL for the Neon SQL editor on the **production** branch. Part 1 only reads. Part 2 deletes; the PM hands it over only after Martin approves the Part 1 listing. Branch Neon first; that branch is the undo.

Each block is one statement. Paste the whole block. Every block starts with the same classification (the part between `CLASSIFY BEGIN` and `CLASSIFY END`), so the inventory and the delete always agree on what is test and demo. `scripts/verify/prod-cleanup.mjs` checks that the copies are identical and proves the blocks on a local copy of the production-shaped fixture.

## How rows are classed

- **test**: accounts whose username is an agent, smoke or e2e name (`agt` or `sb` followed by six or more digits, `agenttest…`/`agentest…`, `e2e…`) or a plain test name (`test`, `test2`, `testuser`, `curltest`, `curltest2`, `demouser`), and everything they own: sessions, sign-ins, agent tokens and their MCP codes, tokens and call counts, projects and their updates, agent changes, posts, and social rows. Also ownerless projects with a test name ("E2E Project", "Blogpost Test", "Round-trip project") and ownerless posts that are for a test project or have a test-looking name or activity. A real account's post that points at a test project stays real; the delete only unlinks it (`test`, `testing`, `e2e`, `smoke`, `asdf`, `qwerty`, `lorem` as a word).
- **demo**: the five seeded, ownerless projects: Neighborhood Garden App, Open Mic Finder, Bike Co-op Toolkit, Sunset Timelapse Bot and Quiet Spaces Map (ids 6–10 on production), with any updates, agent changes and follows on them. They are matched by name and by having no owner and no session. Their seeding source is not in any PostUp branch's git history; they were most likely inserted directly into the database.
- **real**: everything else, including `martintribo` and `martintest` and martintest's "Star Fox 64 mod" (project 12) with its 5 updates and 14 agent changes. Run `docs/data-fixes.md` first so project 12 belongs to martintribo. Accounts with no content and no Google sign-in that are not obviously test names (`fixeduser`, `fixeduser2`, `freshuser`, `newuser2`, `tailscaleuser`) stay **real** and are listed as `review`, so Martin can decide; nothing deletes them. `martintest` is listed as `review` too.
- **place**: the 1059 cafes are reference data and are never deleted. They are counted as `reference`. A cafe with a test-looking name, or added by a test account, is listed as `flag`; the delete clears `created_by` for the latter and keeps the cafe.

## Part 1: inventory (read-only)

### 1a. Summary: rows by table and class

```sql
-- CLASSIFY BEGIN (identical in every block below)
WITH named AS (
  SELECT u.id, u.username,
    CASE
      WHEN u.username ~ '^(agt|sb)[0-9]{6,}$' THEN 'agent/smoke account name'
      WHEN u.username ~* '^(agenttest|agentest)[0-9a-z]*$' THEN 'agent test account name'
      WHEN u.username ~* '^e2e' THEN 'e2e account name'
      WHEN u.username ~* '^(test[0-9]*|testuser[0-9]*|curltest[0-9]*|demouser)$' THEN 'test account name'
    END AS reason
  FROM "user" u
  WHERE u.username NOT IN ('martintribo', 'martintest')
), test_user AS (
  SELECT id, username, reason FROM named WHERE reason IS NOT NULL
), test_session AS (
  SELECT s.id FROM session s WHERE s.user_id IN (SELECT id FROM test_user)
), demo_project AS (
  SELECT p.id, p.name, 'seeded demo project, no owner' AS reason
  FROM project p
  WHERE p.user_id IS NULL AND p.session_id IS NULL
    AND p.name IN ('Neighborhood Garden App', 'Open Mic Finder', 'Bike Co-op Toolkit', 'Sunset Timelapse Bot', 'Quiet Spaces Map')
), test_project AS (
  SELECT p.id, p.name,
    CASE
      WHEN p.user_id IN (SELECT id FROM test_user) THEN 'owned by test account ' || (SELECT t.username FROM test_user t WHERE t.id = p.user_id)
      WHEN p.session_id IN (SELECT id FROM test_session) THEN 'made in a test account session'
      ELSE 'test project name, no real owner'
    END AS reason
  FROM project p
  WHERE p.id NOT IN (SELECT id FROM demo_project)
    AND (p.user_id IN (SELECT id FROM test_user)
      OR (p.user_id IS NULL AND p.session_id IN (SELECT id FROM test_session))
      OR (p.user_id IS NULL AND p.name ~* '(^|[^a-z])(test|e2e|round-trip)([^a-z]|$)'))
), test_post AS (
  SELECT p.id, p.name || ': ' || p.activity AS label,
    CASE
      WHEN p.user_id IN (SELECT id FROM test_user) THEN 'posted by a test account'
      WHEN p.session_id IN (SELECT id FROM test_session) THEN 'posted in a test account session'
      WHEN p.user_id IS NULL AND p.project_id IN (SELECT id FROM test_project) THEN 'ownerless, for a test project'
      ELSE 'test-looking name or activity, no owner'
    END AS reason
  FROM post p
  WHERE p.user_id IN (SELECT id FROM test_user)
     OR p.session_id IN (SELECT id FROM test_session)
     OR (p.user_id IS NULL AND p.project_id IN (SELECT id FROM test_project))
     OR (p.user_id IS NULL AND (p.name || ' ' || p.activity) ~* '(^|[^a-z])(test|testing|e2e|smoke|asdf|qwerty|lorem)([^a-z]|$)')
)
-- CLASSIFY END
, classified AS (
  SELECT 'user' AS tbl, u.id::text AS id, u.username AS label,
    CASE WHEN u.id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END AS class,
    CASE
      WHEN u.id IN (SELECT id FROM test_user) THEN (SELECT reason FROM test_user WHERE id = u.id)
      WHEN u.username = 'martintribo' THEN 'Martin'
      WHEN u.username = 'martintest' THEN 'review: Martin''s earlier account; its real project moves to martintribo'
      WHEN NOT EXISTS (SELECT 1 FROM project p WHERE p.user_id = u.id)
       AND NOT EXISTS (SELECT 1 FROM post p WHERE p.user_id = u.id)
       AND NOT EXISTS (SELECT 1 FROM project_change c WHERE c.user_id = u.id)
       AND NOT EXISTS (SELECT 1 FROM oauth_account o WHERE o.user_id = u.id)
        THEN 'review: no content and no Google sign-in; looks like a dev sign-up, kept'
      ELSE 'has content or a Google sign-in'
    END AS reason
  FROM "user" u
  UNION ALL SELECT 'session', s.id, (SELECT username FROM "user" WHERE id = s.user_id),
    CASE WHEN s.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END,
    CASE WHEN s.user_id IN (SELECT id FROM test_user) THEN 'session of a test account' ELSE '' END
  FROM session s
  UNION ALL SELECT 'oauth_account', o.provider || ':' || o.provider_user_id, (SELECT username FROM "user" WHERE id = o.user_id),
    CASE WHEN o.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END,
    CASE WHEN o.user_id IN (SELECT id FROM test_user) THEN 'sign-in of a test account' ELSE '' END
  FROM oauth_account o
  UNION ALL SELECT 'agent_token', left(t.id, 12), (SELECT username FROM "user" WHERE id = t.user_id),
    CASE WHEN t.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END,
    CASE WHEN t.user_id IN (SELECT id FROM test_user) THEN 'token of a test account' ELSE '' END
  FROM agent_token t
  UNION ALL SELECT 'project', p.id::text, p.name,
    CASE WHEN p.id IN (SELECT id FROM test_project) THEN 'test' WHEN p.id IN (SELECT id FROM demo_project) THEN 'demo' ELSE 'real' END,
    coalesce((SELECT reason FROM test_project WHERE id = p.id), (SELECT reason FROM demo_project WHERE id = p.id), '')
  FROM project p
  UNION ALL SELECT 'project_status', s.id::text, coalesce(s.title, left(s.body, 40)),
    CASE WHEN s.project_id IN (SELECT id FROM test_project) THEN 'test' WHEN s.project_id IN (SELECT id FROM demo_project) THEN 'demo' ELSE 'real' END,
    'update on project ' || s.project_id
  FROM project_status s
  UNION ALL SELECT 'project_change', c.id::text, c.action || coalesce(' on project ' || c.target_project_id, ''),
    CASE WHEN c.user_id IN (SELECT id FROM test_user) OR c.target_project_id IN (SELECT id FROM test_project) THEN 'test'
         WHEN c.target_project_id IN (SELECT id FROM demo_project) THEN 'demo' ELSE 'real' END,
    'by ' || coalesce((SELECT username FROM "user" WHERE id = c.user_id), '?')
  FROM project_change c
  UNION ALL SELECT 'post', p.id::text, left(p.name || ': ' || p.activity, 60),
    CASE WHEN p.id IN (SELECT id FROM test_post) THEN 'test' ELSE 'real' END,
    coalesce((SELECT reason FROM test_post WHERE id = p.id), '')
  FROM post p
  UNION ALL SELECT 'join_request', j.id::text, 'post ' || j.post_id,
    CASE WHEN j.post_id IN (SELECT id FROM test_post) OR j.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM join_request j
  UNION ALL SELECT 'message', m.id::text, 'post ' || m.post_id,
    CASE WHEN m.post_id IN (SELECT id FROM test_post) OR m.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM message m
  UNION ALL SELECT 'chat_read', c.post_id || ':' || c.user_id, '',
    CASE WHEN c.post_id IN (SELECT id FROM test_post) OR c.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM chat_read c
  UNION ALL SELECT 'notification', n.id::text, n.type,
    CASE WHEN n.user_id IN (SELECT id FROM test_user) OR n.actor_id IN (SELECT id FROM test_user) OR n.post_id IN (SELECT id FROM test_post) THEN 'test' ELSE 'real' END, ''
  FROM notification n
  UNION ALL SELECT 'follow', f.follower_id || '>' || f.target_type || ':' || f.target_id, '',
    CASE WHEN f.follower_id IN (SELECT id FROM test_user)
           OR (f.target_type = 'user' AND f.target_id IN (SELECT id FROM test_user))
           OR (f.target_type = 'project' AND f.target_id IN (SELECT id::text FROM test_project)) THEN 'test'
         WHEN f.target_type = 'project' AND f.target_id IN (SELECT id::text FROM demo_project) THEN 'demo' ELSE 'real' END, ''
  FROM follow f
  UNION ALL SELECT 'block', b.blocker_id || '>' || b.blocked_id, '',
    CASE WHEN b.blocker_id IN (SELECT id FROM test_user) OR b.blocked_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM block b
  UNION ALL SELECT 'report', r.id::text, r.reason,
    CASE WHEN r.reporter_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM report r
  UNION ALL SELECT 'device_token', left(d.token, 12), '',
    CASE WHEN d.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM device_token d
  UNION ALL SELECT 'place_review', r.id::text, 'place ' || r.place_id,
    CASE WHEN r.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM place_review r
  UNION ALL SELECT 'place', p.id::text, p.name, 'reference',
    CASE
      WHEN p.name ~* '(^|[^a-z])(test|e2e|smoke|asdf|qwerty|lorem)([^a-z]|$)' THEN 'flag: test-looking cafe name (kept)'
      WHEN p.created_by IN (SELECT id FROM test_user) THEN 'flag: added by a test account (kept; created_by is cleared)'
      ELSE ''
    END
  FROM place p
)
SELECT tbl, class, count(*) AS rows
FROM classified
GROUP BY tbl, class
ORDER BY tbl, class;
```

### 1b. Detail: every test and demo row, plus review and flag rows

```sql
-- CLASSIFY BEGIN (identical in every block below)
WITH named AS (
  SELECT u.id, u.username,
    CASE
      WHEN u.username ~ '^(agt|sb)[0-9]{6,}$' THEN 'agent/smoke account name'
      WHEN u.username ~* '^(agenttest|agentest)[0-9a-z]*$' THEN 'agent test account name'
      WHEN u.username ~* '^e2e' THEN 'e2e account name'
      WHEN u.username ~* '^(test[0-9]*|testuser[0-9]*|curltest[0-9]*|demouser)$' THEN 'test account name'
    END AS reason
  FROM "user" u
  WHERE u.username NOT IN ('martintribo', 'martintest')
), test_user AS (
  SELECT id, username, reason FROM named WHERE reason IS NOT NULL
), test_session AS (
  SELECT s.id FROM session s WHERE s.user_id IN (SELECT id FROM test_user)
), demo_project AS (
  SELECT p.id, p.name, 'seeded demo project, no owner' AS reason
  FROM project p
  WHERE p.user_id IS NULL AND p.session_id IS NULL
    AND p.name IN ('Neighborhood Garden App', 'Open Mic Finder', 'Bike Co-op Toolkit', 'Sunset Timelapse Bot', 'Quiet Spaces Map')
), test_project AS (
  SELECT p.id, p.name,
    CASE
      WHEN p.user_id IN (SELECT id FROM test_user) THEN 'owned by test account ' || (SELECT t.username FROM test_user t WHERE t.id = p.user_id)
      WHEN p.session_id IN (SELECT id FROM test_session) THEN 'made in a test account session'
      ELSE 'test project name, no real owner'
    END AS reason
  FROM project p
  WHERE p.id NOT IN (SELECT id FROM demo_project)
    AND (p.user_id IN (SELECT id FROM test_user)
      OR (p.user_id IS NULL AND p.session_id IN (SELECT id FROM test_session))
      OR (p.user_id IS NULL AND p.name ~* '(^|[^a-z])(test|e2e|round-trip)([^a-z]|$)'))
), test_post AS (
  SELECT p.id, p.name || ': ' || p.activity AS label,
    CASE
      WHEN p.user_id IN (SELECT id FROM test_user) THEN 'posted by a test account'
      WHEN p.session_id IN (SELECT id FROM test_session) THEN 'posted in a test account session'
      WHEN p.user_id IS NULL AND p.project_id IN (SELECT id FROM test_project) THEN 'ownerless, for a test project'
      ELSE 'test-looking name or activity, no owner'
    END AS reason
  FROM post p
  WHERE p.user_id IN (SELECT id FROM test_user)
     OR p.session_id IN (SELECT id FROM test_session)
     OR (p.user_id IS NULL AND p.project_id IN (SELECT id FROM test_project))
     OR (p.user_id IS NULL AND (p.name || ' ' || p.activity) ~* '(^|[^a-z])(test|testing|e2e|smoke|asdf|qwerty|lorem)([^a-z]|$)')
)
-- CLASSIFY END
, classified AS (
  SELECT 'user' AS tbl, u.id::text AS id, u.username AS label,
    CASE WHEN u.id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END AS class,
    CASE
      WHEN u.id IN (SELECT id FROM test_user) THEN (SELECT reason FROM test_user WHERE id = u.id)
      WHEN u.username = 'martintribo' THEN 'Martin'
      WHEN u.username = 'martintest' THEN 'review: Martin''s earlier account; its real project moves to martintribo'
      WHEN NOT EXISTS (SELECT 1 FROM project p WHERE p.user_id = u.id)
       AND NOT EXISTS (SELECT 1 FROM post p WHERE p.user_id = u.id)
       AND NOT EXISTS (SELECT 1 FROM project_change c WHERE c.user_id = u.id)
       AND NOT EXISTS (SELECT 1 FROM oauth_account o WHERE o.user_id = u.id)
        THEN 'review: no content and no Google sign-in; looks like a dev sign-up, kept'
      ELSE 'has content or a Google sign-in'
    END AS reason
  FROM "user" u
  UNION ALL SELECT 'session', s.id, (SELECT username FROM "user" WHERE id = s.user_id),
    CASE WHEN s.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END,
    CASE WHEN s.user_id IN (SELECT id FROM test_user) THEN 'session of a test account' ELSE '' END
  FROM session s
  UNION ALL SELECT 'oauth_account', o.provider || ':' || o.provider_user_id, (SELECT username FROM "user" WHERE id = o.user_id),
    CASE WHEN o.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END,
    CASE WHEN o.user_id IN (SELECT id FROM test_user) THEN 'sign-in of a test account' ELSE '' END
  FROM oauth_account o
  UNION ALL SELECT 'agent_token', left(t.id, 12), (SELECT username FROM "user" WHERE id = t.user_id),
    CASE WHEN t.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END,
    CASE WHEN t.user_id IN (SELECT id FROM test_user) THEN 'token of a test account' ELSE '' END
  FROM agent_token t
  UNION ALL SELECT 'project', p.id::text, p.name,
    CASE WHEN p.id IN (SELECT id FROM test_project) THEN 'test' WHEN p.id IN (SELECT id FROM demo_project) THEN 'demo' ELSE 'real' END,
    coalesce((SELECT reason FROM test_project WHERE id = p.id), (SELECT reason FROM demo_project WHERE id = p.id), '')
  FROM project p
  UNION ALL SELECT 'project_status', s.id::text, coalesce(s.title, left(s.body, 40)),
    CASE WHEN s.project_id IN (SELECT id FROM test_project) THEN 'test' WHEN s.project_id IN (SELECT id FROM demo_project) THEN 'demo' ELSE 'real' END,
    'update on project ' || s.project_id
  FROM project_status s
  UNION ALL SELECT 'project_change', c.id::text, c.action || coalesce(' on project ' || c.target_project_id, ''),
    CASE WHEN c.user_id IN (SELECT id FROM test_user) OR c.target_project_id IN (SELECT id FROM test_project) THEN 'test'
         WHEN c.target_project_id IN (SELECT id FROM demo_project) THEN 'demo' ELSE 'real' END,
    'by ' || coalesce((SELECT username FROM "user" WHERE id = c.user_id), '?')
  FROM project_change c
  UNION ALL SELECT 'post', p.id::text, left(p.name || ': ' || p.activity, 60),
    CASE WHEN p.id IN (SELECT id FROM test_post) THEN 'test' ELSE 'real' END,
    coalesce((SELECT reason FROM test_post WHERE id = p.id), '')
  FROM post p
  UNION ALL SELECT 'join_request', j.id::text, 'post ' || j.post_id,
    CASE WHEN j.post_id IN (SELECT id FROM test_post) OR j.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM join_request j
  UNION ALL SELECT 'message', m.id::text, 'post ' || m.post_id,
    CASE WHEN m.post_id IN (SELECT id FROM test_post) OR m.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM message m
  UNION ALL SELECT 'chat_read', c.post_id || ':' || c.user_id, '',
    CASE WHEN c.post_id IN (SELECT id FROM test_post) OR c.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM chat_read c
  UNION ALL SELECT 'notification', n.id::text, n.type,
    CASE WHEN n.user_id IN (SELECT id FROM test_user) OR n.actor_id IN (SELECT id FROM test_user) OR n.post_id IN (SELECT id FROM test_post) THEN 'test' ELSE 'real' END, ''
  FROM notification n
  UNION ALL SELECT 'follow', f.follower_id || '>' || f.target_type || ':' || f.target_id, '',
    CASE WHEN f.follower_id IN (SELECT id FROM test_user)
           OR (f.target_type = 'user' AND f.target_id IN (SELECT id FROM test_user))
           OR (f.target_type = 'project' AND f.target_id IN (SELECT id::text FROM test_project)) THEN 'test'
         WHEN f.target_type = 'project' AND f.target_id IN (SELECT id::text FROM demo_project) THEN 'demo' ELSE 'real' END, ''
  FROM follow f
  UNION ALL SELECT 'block', b.blocker_id || '>' || b.blocked_id, '',
    CASE WHEN b.blocker_id IN (SELECT id FROM test_user) OR b.blocked_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM block b
  UNION ALL SELECT 'report', r.id::text, r.reason,
    CASE WHEN r.reporter_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM report r
  UNION ALL SELECT 'device_token', left(d.token, 12), '',
    CASE WHEN d.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM device_token d
  UNION ALL SELECT 'place_review', r.id::text, 'place ' || r.place_id,
    CASE WHEN r.user_id IN (SELECT id FROM test_user) THEN 'test' ELSE 'real' END, ''
  FROM place_review r
  UNION ALL SELECT 'place', p.id::text, p.name, 'reference',
    CASE
      WHEN p.name ~* '(^|[^a-z])(test|e2e|smoke|asdf|qwerty|lorem)([^a-z]|$)' THEN 'flag: test-looking cafe name (kept)'
      WHEN p.created_by IN (SELECT id FROM test_user) THEN 'flag: added by a test account (kept; created_by is cleared)'
      ELSE ''
    END
  FROM place p
)
SELECT tbl, class, id, label, reason
FROM classified
WHERE class IN ('test', 'demo') OR reason LIKE 'review%' OR reason LIKE 'flag%'
ORDER BY class, tbl, id;
```

Expected on production (from the 014 dumps, before Martin's account existed): users 10 test (`agenttest1778522913x`, `agt1778533068`, `sb1778651827`, `agenttest1778522901`, `curltest`, `curltest2`, `demouser`, `test`, `test2`, `testuser`; the real count depends on whether martintribo has signed in), projects 3 test (11, 13, 14), 5 demo (6–10) and 1 real (12). The post count depends on what the 12 posts say; the detail lists each one. Martin approves this listing before Part 2.

## Part 2: delete (after Martin approves Part 1)

Run 2a, then 2b only if Martin wants the demo projects gone, then 2c. Each is one statement, so it applies completely or not at all. Foreign keys are checked at the end of the statement, so if anything still points at a row being removed, the statement fails and nothing changes. Nothing classed real is deleted; the only writes to real rows are clearing `place.created_by` on cafes a test account added and unlinking a real post from a test or demo project, and the result counts both.

### 2a. Delete test rows

```sql
-- CLASSIFY BEGIN (identical in every block below)
WITH named AS (
  SELECT u.id, u.username,
    CASE
      WHEN u.username ~ '^(agt|sb)[0-9]{6,}$' THEN 'agent/smoke account name'
      WHEN u.username ~* '^(agenttest|agentest)[0-9a-z]*$' THEN 'agent test account name'
      WHEN u.username ~* '^e2e' THEN 'e2e account name'
      WHEN u.username ~* '^(test[0-9]*|testuser[0-9]*|curltest[0-9]*|demouser)$' THEN 'test account name'
    END AS reason
  FROM "user" u
  WHERE u.username NOT IN ('martintribo', 'martintest')
), test_user AS (
  SELECT id, username, reason FROM named WHERE reason IS NOT NULL
), test_session AS (
  SELECT s.id FROM session s WHERE s.user_id IN (SELECT id FROM test_user)
), demo_project AS (
  SELECT p.id, p.name, 'seeded demo project, no owner' AS reason
  FROM project p
  WHERE p.user_id IS NULL AND p.session_id IS NULL
    AND p.name IN ('Neighborhood Garden App', 'Open Mic Finder', 'Bike Co-op Toolkit', 'Sunset Timelapse Bot', 'Quiet Spaces Map')
), test_project AS (
  SELECT p.id, p.name,
    CASE
      WHEN p.user_id IN (SELECT id FROM test_user) THEN 'owned by test account ' || (SELECT t.username FROM test_user t WHERE t.id = p.user_id)
      WHEN p.session_id IN (SELECT id FROM test_session) THEN 'made in a test account session'
      ELSE 'test project name, no real owner'
    END AS reason
  FROM project p
  WHERE p.id NOT IN (SELECT id FROM demo_project)
    AND (p.user_id IN (SELECT id FROM test_user)
      OR (p.user_id IS NULL AND p.session_id IN (SELECT id FROM test_session))
      OR (p.user_id IS NULL AND p.name ~* '(^|[^a-z])(test|e2e|round-trip)([^a-z]|$)'))
), test_post AS (
  SELECT p.id, p.name || ': ' || p.activity AS label,
    CASE
      WHEN p.user_id IN (SELECT id FROM test_user) THEN 'posted by a test account'
      WHEN p.session_id IN (SELECT id FROM test_session) THEN 'posted in a test account session'
      WHEN p.user_id IS NULL AND p.project_id IN (SELECT id FROM test_project) THEN 'ownerless, for a test project'
      ELSE 'test-looking name or activity, no owner'
    END AS reason
  FROM post p
  WHERE p.user_id IN (SELECT id FROM test_user)
     OR p.session_id IN (SELECT id FROM test_session)
     OR (p.user_id IS NULL AND p.project_id IN (SELECT id FROM test_project))
     OR (p.user_id IS NULL AND (p.name || ' ' || p.activity) ~* '(^|[^a-z])(test|testing|e2e|smoke|asdf|qwerty|lorem)([^a-z]|$)')
)
-- CLASSIFY END
, d_notification AS (
  DELETE FROM notification
  WHERE user_id IN (SELECT id FROM test_user) OR actor_id IN (SELECT id FROM test_user) OR post_id IN (SELECT id FROM test_post)
  RETURNING 1
), d_chat_read AS (
  DELETE FROM chat_read WHERE post_id IN (SELECT id FROM test_post) OR user_id IN (SELECT id FROM test_user) RETURNING 1
), d_message AS (
  DELETE FROM message WHERE post_id IN (SELECT id FROM test_post) OR user_id IN (SELECT id FROM test_user) RETURNING 1
), d_join_request AS (
  DELETE FROM join_request WHERE post_id IN (SELECT id FROM test_post) OR user_id IN (SELECT id FROM test_user) RETURNING 1
), d_follow AS (
  DELETE FROM follow
  WHERE follower_id IN (SELECT id FROM test_user)
     OR (target_type = 'user' AND target_id IN (SELECT id FROM test_user))
     OR (target_type = 'project' AND target_id IN (SELECT id::text FROM test_project))
  RETURNING 1
), d_block AS (
  DELETE FROM block WHERE blocker_id IN (SELECT id FROM test_user) OR blocked_id IN (SELECT id FROM test_user) RETURNING 1
), d_report AS (
  DELETE FROM report WHERE reporter_id IN (SELECT id FROM test_user) RETURNING 1
), d_device_token AS (
  DELETE FROM device_token WHERE user_id IN (SELECT id FROM test_user) RETURNING 1
), d_place_review AS (
  DELETE FROM place_review WHERE user_id IN (SELECT id FROM test_user) RETURNING 1
), n_place_created_by AS (
  UPDATE place SET created_by = NULL WHERE created_by IN (SELECT id FROM test_user) RETURNING 1
), n_real_post_project AS (
  UPDATE post SET project_id = NULL
  WHERE project_id IN (SELECT id FROM test_project) AND id NOT IN (SELECT id FROM test_post)
  RETURNING 1
), d_post AS (
  DELETE FROM post WHERE id IN (SELECT id FROM test_post) RETURNING 1
), d_project_status AS (
  DELETE FROM project_status WHERE project_id IN (SELECT id FROM test_project) RETURNING 1
), d_project_change AS (
  DELETE FROM project_change
  WHERE user_id IN (SELECT id FROM test_user) OR target_project_id IN (SELECT id FROM test_project)
  RETURNING 1
), d_project AS (
  DELETE FROM project WHERE id IN (SELECT id FROM test_project) RETURNING 1
), d_oauth_code AS (
  DELETE FROM oauth_code WHERE user_id IN (SELECT id FROM test_user) RETURNING 1
), d_oauth_token AS (
  DELETE FROM oauth_token
  WHERE agent_session_id IN (SELECT agent_session_id FROM agent_token WHERE user_id IN (SELECT id FROM test_user))
  RETURNING 1
), d_mcp_call AS (
  DELETE FROM mcp_call
  WHERE agent_session_id IN (SELECT agent_session_id FROM agent_token WHERE user_id IN (SELECT id FROM test_user))
  RETURNING 1
), d_media_upload AS (
  DELETE FROM media_upload WHERE user_id IN (SELECT id FROM test_user) RETURNING 1
), d_agent_token AS (
  DELETE FROM agent_token WHERE user_id IN (SELECT id FROM test_user) RETURNING 1
), d_oauth_account AS (
  DELETE FROM oauth_account WHERE user_id IN (SELECT id FROM test_user) RETURNING 1
), d_session AS (
  DELETE FROM session WHERE user_id IN (SELECT id FROM test_user) RETURNING 1
), d_user AS (
  DELETE FROM "user" WHERE id IN (SELECT id FROM test_user) RETURNING 1
)
SELECT
  (SELECT count(*) FROM d_user) AS users,
  (SELECT count(*) FROM d_session) AS sessions,
  (SELECT count(*) FROM d_oauth_account) AS sign_ins,
  (SELECT count(*) FROM d_agent_token) AS agent_tokens,
  (SELECT count(*) FROM d_oauth_code) + (SELECT count(*) FROM d_oauth_token) + (SELECT count(*) FROM d_mcp_call) AS mcp_rows,
  (SELECT count(*) FROM d_media_upload) AS media_uploads,
  (SELECT count(*) FROM d_project) AS projects,
  (SELECT count(*) FROM d_project_status) AS project_updates,
  (SELECT count(*) FROM d_project_change) AS project_changes,
  (SELECT count(*) FROM d_post) AS posts,
  (SELECT count(*) FROM n_real_post_project) AS real_posts_unlinked,
  (SELECT count(*) FROM n_place_created_by) AS cafes_created_by_cleared,
  (SELECT count(*) FROM d_place_review) AS cafe_reviews,
  (SELECT count(*) FROM d_join_request) + (SELECT count(*) FROM d_message) + (SELECT count(*) FROM d_chat_read)
    + (SELECT count(*) FROM d_notification) + (SELECT count(*) FROM d_follow) + (SELECT count(*) FROM d_block)
    + (SELECT count(*) FROM d_report) + (SELECT count(*) FROM d_device_token) AS social_rows;
```

### 2b. Delete demo projects (separate decision)

```sql
-- CLASSIFY BEGIN (identical in every block below)
WITH named AS (
  SELECT u.id, u.username,
    CASE
      WHEN u.username ~ '^(agt|sb)[0-9]{6,}$' THEN 'agent/smoke account name'
      WHEN u.username ~* '^(agenttest|agentest)[0-9a-z]*$' THEN 'agent test account name'
      WHEN u.username ~* '^e2e' THEN 'e2e account name'
      WHEN u.username ~* '^(test[0-9]*|testuser[0-9]*|curltest[0-9]*|demouser)$' THEN 'test account name'
    END AS reason
  FROM "user" u
  WHERE u.username NOT IN ('martintribo', 'martintest')
), test_user AS (
  SELECT id, username, reason FROM named WHERE reason IS NOT NULL
), test_session AS (
  SELECT s.id FROM session s WHERE s.user_id IN (SELECT id FROM test_user)
), demo_project AS (
  SELECT p.id, p.name, 'seeded demo project, no owner' AS reason
  FROM project p
  WHERE p.user_id IS NULL AND p.session_id IS NULL
    AND p.name IN ('Neighborhood Garden App', 'Open Mic Finder', 'Bike Co-op Toolkit', 'Sunset Timelapse Bot', 'Quiet Spaces Map')
), test_project AS (
  SELECT p.id, p.name,
    CASE
      WHEN p.user_id IN (SELECT id FROM test_user) THEN 'owned by test account ' || (SELECT t.username FROM test_user t WHERE t.id = p.user_id)
      WHEN p.session_id IN (SELECT id FROM test_session) THEN 'made in a test account session'
      ELSE 'test project name, no real owner'
    END AS reason
  FROM project p
  WHERE p.id NOT IN (SELECT id FROM demo_project)
    AND (p.user_id IN (SELECT id FROM test_user)
      OR (p.user_id IS NULL AND p.session_id IN (SELECT id FROM test_session))
      OR (p.user_id IS NULL AND p.name ~* '(^|[^a-z])(test|e2e|round-trip)([^a-z]|$)'))
), test_post AS (
  SELECT p.id, p.name || ': ' || p.activity AS label,
    CASE
      WHEN p.user_id IN (SELECT id FROM test_user) THEN 'posted by a test account'
      WHEN p.session_id IN (SELECT id FROM test_session) THEN 'posted in a test account session'
      WHEN p.user_id IS NULL AND p.project_id IN (SELECT id FROM test_project) THEN 'ownerless, for a test project'
      ELSE 'test-looking name or activity, no owner'
    END AS reason
  FROM post p
  WHERE p.user_id IN (SELECT id FROM test_user)
     OR p.session_id IN (SELECT id FROM test_session)
     OR (p.user_id IS NULL AND p.project_id IN (SELECT id FROM test_project))
     OR (p.user_id IS NULL AND (p.name || ' ' || p.activity) ~* '(^|[^a-z])(test|testing|e2e|smoke|asdf|qwerty|lorem)([^a-z]|$)')
)
-- CLASSIFY END
, n_real_post_project AS (
  UPDATE post SET project_id = NULL WHERE project_id IN (SELECT id FROM demo_project) RETURNING 1
), d_follow AS (
  DELETE FROM follow WHERE target_type = 'project' AND target_id IN (SELECT id::text FROM demo_project) RETURNING 1
), d_project_status AS (
  DELETE FROM project_status WHERE project_id IN (SELECT id FROM demo_project) RETURNING 1
), d_project_change AS (
  DELETE FROM project_change WHERE target_project_id IN (SELECT id FROM demo_project) RETURNING 1
), d_project AS (
  DELETE FROM project WHERE id IN (SELECT id FROM demo_project) RETURNING 1
)
SELECT
  (SELECT count(*) FROM d_project) AS demo_projects,
  (SELECT count(*) FROM d_project_status) AS project_updates,
  (SELECT count(*) FROM d_project_change) AS project_changes,
  (SELECT count(*) FROM d_follow) AS follows,
  (SELECT count(*) FROM n_real_post_project) AS real_posts_unlinked;
```

### 2c. Post-check

Run 1a again. Expected: no `test` rows in any table, no `demo` rows if 2b ran, and the `real` and `reference` counts unchanged from before Part 2. Then sign in on postup.now as martintribo and open Projects: Star Fox 64 mod and its updates are there.
