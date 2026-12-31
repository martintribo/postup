import { pgEnum, index, pgTable, serial, integer, text, timestamp, real, boolean, primaryKey, jsonb, varchar, date } from 'drizzle-orm/pg-core';

export const user = pgTable('user', {
	id: text('id').primaryKey(),
	age: integer('age'),
	username: text('username').notNull().unique(),
	/** Null for accounts created through Apple/Google. */
	passwordHash: text('password_hash'),
	displayName: text('display_name'),
	avatarUrl: text('avatar_url'),
	email: text('email'),
	bio: text('bio'),
	/** Alert toggles from Settings (mockup #settings): { requests, joins, messages, follows }. Missing = default. */
	notifyPrefs: jsonb('notify_prefs').$type<Partial<Record<'requests' | 'joins' | 'messages' | 'follows', boolean>>>(),
	/** Set when the account is deleted; personal data is wiped at the same time. */
	deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).$defaultFn(() => new Date())
});

/** One row per linked Apple/Google identity. */
export const oauthAccount = pgTable(
	'oauth_account',
	{
		provider: text('provider').notNull(),
		providerUserId: text('provider_user_id').notNull(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id),
		email: text('email'),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).$defaultFn(() => new Date())
	},
	(t) => [primaryKey({ columns: [t.provider, t.providerUserId] })]
);

export const session = pgTable('session', {
	id: text('id').primaryKey(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id),
	expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull()
});

export const place = pgTable('place', {
	id: serial('id').primaryKey(),
	name: text('name').notNull(),
	address: text('address').notNull(),
	latitude: real('latitude').notNull(),
	longitude: real('longitude').notNull(),
	mapboxId: text('mapbox_id'),
	category: text('category'),
	openHours: jsonb('open_hours'),
	website: text('website'),
	phone: text('phone'),
	googlePlaceId: text('google_place_id').unique(),
	parking: text('parking'),
	sessionId: text('session_id'),
	createdBy: text('created_by').references(() => user.id),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date())
});

/** Paid-API cache. The key is a rounded location or a place id. */
export const paidCache = pgTable('paid_cache', {
	key: text('key').primaryKey(),
	payload: jsonb('payload').notNull(),
	fetchedAt: timestamp('fetched_at', { withTimezone: true, mode: 'date' }).notNull()
});

/** Daily upstream call counts. Missing table or a failed write means do not call upstream. */
export const paidSpend = pgTable(
	'paid_spend',
	{
		provider: text('provider').notNull(),
		day: text('day').notNull(),
		n: integer('n').notNull()
	},
	(t) => [primaryKey({ columns: [t.provider, t.day] })]
);

export const placeReview = pgTable('place_review', {
	id: serial('id').primaryKey(),
	placeId: integer('place_id').notNull().references(() => place.id),
	userId: text('user_id').references(() => user.id),
	sessionId: text('session_id'),
	rating: integer('rating').notNull(),
	text: text('text'),
	wifiRating: integer('wifi_rating'),
	noiseLevel: text('noise_level'),
	hasOutlets: boolean('has_outlets'),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date())
});

export const placeTag = pgTable('place_tag', {
	id: serial('id').primaryKey(),
	placeId: integer('place_id').notNull().references(() => place.id),
	tag: text('tag').notNull(),
	votes: integer('votes').notNull().default(1)
});

export const joinMode = pgEnum('join_mode', ['open', 'ask']);
export const postStatus = pgEnum('post_status', ['live', 'ended', 'cancelled']);

export const post = pgTable('post', {
	id: serial('id').primaryKey(),
	name: text('name').notNull(),
	activity: text('activity').notNull(),
	location: text('location').notNull(),
	latitude: real('latitude').notNull(),
	longitude: real('longitude').notNull(),
	hours: integer('hours').notNull(),
	goals: text('goals'),
	neighborhood: text('neighborhood'),
	locality: text('locality'),
	district: text('district'),
	placeId: integer('place_id').references(() => place.id),
	sessionId: text('session_id'),
	userId: text('user_id').references(() => user.id),
	/** Optional project this postup is for (M3). */
	projectId: integer('project_id'),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
	startTime: timestamp('start_time', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
	/** Authoritative end time; backfilled from start_time + hours. */
	endsAt: timestamp('ends_at', { withTimezone: true, mode: 'date' }),
	joinMode: joinMode('join_mode').notNull().default('open'),
	capacity: integer('capacity'),
	status: postStatus('status').notNull().default('live'),
	/** Optional photo of your spot (mockup #post / #posted "Add a photo"), a /uploads URL. */
	photoUrl: text('photo_url'),
	note: text('note')
}, (t) => [index('post_status_ends_at_idx').on(t.status, t.endsAt)]);

export type Session = typeof session.$inferSelect;

export type User = typeof user.$inferSelect;

export type Post = typeof post.$inferSelect;

export const project = pgTable('project', {
	id: serial('id').primaryKey(),
	name: text('name').notNull(),
	type: text('type').notNull().default('software'),
	shortDescription: text('short_description').notNull(),
	description: text('description').notNull(),
	active: boolean('active').notNull().default(true),
	/** Hidden from public lists (test/seed junk). */
	hidden: boolean('hidden').notNull().default(false),
	sessionId: text('session_id'),
	userId: text('user_id').references(() => user.id),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
	lastPostUpAt: timestamp('last_post_up_at', { withTimezone: true, mode: 'date' }),
	/** The cover picture the owner (or an approved draft) chose. Null: use the newest update's first image. */
	coverMedia: jsonb('cover_media').$type<import('$lib/contracts').ProjectCover>()
});

export type Project = typeof project.$inferSelect;

export const agentToken = pgTable('agent_token', {
	id: text('id').primaryKey(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id),
	agentSessionId: text('agent_session_id').notNull(),
	scope: text('scope').notNull().default('projects'),
	expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
	revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
	/** Owner's name for this token, shown on each draft it makes (drizzle/0004). */
	label: text('label'),
	/** "Publish without review": this token's project updates go live at once. Off by default (drizzle/0004). */
	autoPublish: boolean('auto_publish').notNull().default(false),
	/** Set when this token is an MCP OAuth grant (drizzle/0005): the registered client it was given to. */
	clientId: text('client_id')
});

export const projectStatus = pgTable('project_status', {
	id: serial('id').primaryKey(),
	projectId: integer('project_id').notNull().references(() => project.id),
	/** One line for lists, at most 60 characters. [M1051] Null on rows written before the pitch field. */
	pitch: varchar('pitch', { length: 60 }),
	title: text('title'),
	body: text('body').notNull(),
	/** Pictures and videos, at most 4 ({@link import('$lib/contracts').UpdateMedia}). Null on older rows, whose images are markdown in `body`. */
	media: jsonb('media').$type<import('$lib/contracts').UpdateMedia[]>(),
	/** Optional long form (markdown) behind "Read more". The tweet text is `body`. */
	article: text('article'),
	occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' }).notNull(),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date())
});

export type ProjectStatus = typeof projectStatus.$inferSelect;

export const projectChange = pgTable('project_change', {
	id: serial('id').primaryKey(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id),
	agentSessionId: text('agent_session_id').notNull(),
	action: text('action').notNull(),
	targetProjectId: integer('target_project_id').references(() => project.id),
	payload: jsonb('payload').notNull(),
	/** pending | applied | rejected | withdrawn | published (auto-published update) | unpublished. */
	status: text('status').notNull().default('pending'),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
	reviewedAt: timestamp('reviewed_at', { withTimezone: true, mode: 'date' }),
	/** Fields the owner changed, with their new values. Null until the owner edits (drizzle/0004). */
	edits: jsonb('edits').$type<Record<string, unknown>>(),
	/** Who changed what, oldest first: { at, by: 'agent' | 'owner', fields } (drizzle/0004). */
	revisions: jsonb('revisions').$type<{ at: string; by: 'agent' | 'owner'; fields: string[]; note?: string }[]>().notNull().default([]),
	updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }),
	/**
	 * An update drafted for a project that is itself still a draft (drizzle/0006): the id of that
	 * 'create' draft. When the owner approves the project, target_project_id is filled in and the
	 * update stays pending for its own review.
	 */
	projectDraftId: integer('project_draft_id')
}, (t) => [index('project_change_project_draft_idx').on(t.projectDraftId)]);

export type AgentToken = typeof agentToken.$inferSelect;
export type ProjectChange = typeof projectChange.$inferSelect;

export type Place = typeof place.$inferSelect;
export type PlaceReview = typeof placeReview.$inferSelect;
export type PlaceTag = typeof placeTag.$inferSelect;

/** M6: joining a postup. Open mode inserts 'approved' directly; ask mode starts 'pending'. */
export const joinStatus = pgEnum('join_status', ['pending', 'approved', 'declined', 'left', 'removed']);
export const joinRequest = pgTable(
	'join_request',
	{
		id: serial('id').primaryKey(),
		postId: integer('post_id').notNull().references(() => post.id),
		userId: text('user_id').notNull().references(() => user.id),
		reason: text('reason'),
		status: joinStatus('status').notNull().default('pending'),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
		decidedAt: timestamp('decided_at', { withTimezone: true, mode: 'date' })
	},
	(t) => [index('join_request_post_user_idx').on(t.postId, t.userId)]
);
export type JoinRequest = typeof joinRequest.$inferSelect;

/** M6: in-app activity (and the source for email/push later). */
export const notification = pgTable(
	'notification',
	{
		id: serial('id').primaryKey(),
		userId: text('user_id').notNull().references(() => user.id),
		type: text('type').notNull(), // join_request | joined | approved | declined | removed | left
		postId: integer('post_id').references(() => post.id),
		actorId: text('actor_id').references(() => user.id),
		body: text('body').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
		readAt: timestamp('read_at', { withTimezone: true, mode: 'date' })
	},
	(t) => [index('notification_user_idx').on(t.userId, t.createdAt)]
);

/** M7: one group chat per postup (members = poster + approved joiners). */
export const message = pgTable(
	'message',
	{
		id: serial('id').primaryKey(),
		postId: integer('post_id').notNull().references(() => post.id),
		userId: text('user_id').notNull().references(() => user.id),
		body: text('body').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
		deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' })
	},
	(t) => [index('message_post_idx').on(t.postId, t.id)]
);

export const chatRead = pgTable(
	'chat_read',
	{
		postId: integer('post_id').notNull().references(() => post.id),
		userId: text('user_id').notNull().references(() => user.id),
		lastReadId: integer('last_read_id').notNull().default(0)
	},
	(t) => [primaryKey({ columns: [t.postId, t.userId] })]
);

/** M8: reports (reviewed at /admin/reports) and blocks (two-way invisibility). */
export const report = pgTable('report', {
	id: serial('id').primaryKey(),
	reporterId: text('reporter_id').notNull().references(() => user.id),
	targetType: text('target_type').notNull(), // user | post | message | project
	targetId: text('target_id').notNull(),
	reason: text('reason').notNull(),
	details: text('details'),
	status: text('status').notNull().default('open'), // open | actioned | dismissed
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
	resolvedAt: timestamp('resolved_at', { withTimezone: true, mode: 'date' })
});

export const block = pgTable(
	'block',
	{
		blockerId: text('blocker_id').notNull().references(() => user.id),
		blockedId: text('blocked_id').notNull().references(() => user.id),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date())
	},
	(t) => [primaryKey({ columns: [t.blockerId, t.blockedId] })]
);

/** M10: native push tokens (APNs via FCM, or FCM). */
export const deviceToken = pgTable('device_token', {
	token: text('token').primaryKey(),
	userId: text('user_id').notNull().references(() => user.id),
	platform: text('platform').notNull(), // ios | android
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
	lastSeenAt: timestamp('last_seen_at', { withTimezone: true, mode: 'date' }).$defaultFn(() => new Date())
});

/**
 * Fixed-window request counters (auth, uploads, paid APIs).
 * Rows keyed `alert:<kind>` hold when that urgent operator alert last went out (src/lib/server/alerts.ts).
 * Additive. Drop the table to roll it back; nothing else references it.
 */
export const rateBucket = pgTable('rate_bucket', {
	key: text('key').primaryKey(),
	count: integer('count').notNull(),
	windowStart: timestamp('window_start', { withTimezone: true, mode: 'date' }).notNull()
});

/** M11: follow a person or a project. */
export const follow = pgTable(
	'follow',
	{
		followerId: text('follower_id').notNull().references(() => user.id),
		targetType: text('target_type').notNull(), // user | project
		targetId: text('target_id').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date())
	},
	(t) => [primaryKey({ columns: [t.followerId, t.targetType, t.targetId] })]
);

/**
 * Page views per page per UTC day (src/lib/server/views.ts). Aggregate counts only: no cookie,
 * IP, user, referrer or user agent is stored. At most VIEW_PATHS_PER_DAY paths a day; the rest
 * count under "other". Additive (drizzle/0003). Drop it to roll back; nothing references it.
 */
export const pageView = pgTable(
	'page_view',
	{
		day: date('day', { mode: 'string' }).notNull(),
		path: text('path').notNull(),
		count: integer('count').notNull().default(0)
	},
	(t) => [primaryKey({ columns: [t.day, t.path] })]
);

/** Total page views per 10-minute bucket, all pages together, for the 1 h / 24 h / 7 d totals and the spike alert. Kept 8 days. */
export const pageViewRecent = pgTable('page_view_recent', {
	bucket: timestamp('bucket', { withTimezone: true, mode: 'date' }).primaryKey(),
	count: integer('count').notNull().default(0)
});

/**
 * MCP OAuth (src/lib/server/mcp-oauth.ts, drizzle/0005). A client registers itself (RFC 7591),
 * the owner approves it on /oauth/authorize, and the grant is an agent_token row (client_id set)
 * so revoking, scopes and "publish without review" work as for any agent token.
 */
export const oauthClient = pgTable('oauth_client', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	redirectUris: jsonb('redirect_uris').$type<string[]>().notNull(),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date())
});

/** One-time authorization codes (stored hashed), PKCE S256, 10 minutes. */
export const oauthCode = pgTable('oauth_code', {
	id: text('id').primaryKey(),
	clientId: text('client_id').notNull(),
	userId: text('user_id').notNull().references(() => user.id),
	redirectUri: text('redirect_uri').notNull(),
	codeChallenge: text('code_challenge').notNull(),
	scope: text('scope').notNull(),
	autoPublish: boolean('auto_publish').notNull().default(false),
	expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
	usedAt: timestamp('used_at', { withTimezone: true, mode: 'date' })
});

/** Access (1 hour) and refresh (30 days, rotated) tokens, stored hashed, for an agent_token grant. */
export const oauthToken = pgTable('oauth_token', {
	id: text('id').primaryKey(),
	agentSessionId: text('agent_session_id').notNull(),
	kind: text('kind').notNull(), // access | refresh
	expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
	revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
	createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date())
});

/** MCP tool calls per grant per UTC day, counts only (/admin/activity). */
export const mcpCall = pgTable(
	'mcp_call',
	{
		day: date('day', { mode: 'string' }).notNull(),
		agentSessionId: text('agent_session_id').notNull(),
		tool: text('tool').notNull(),
		count: integer('count').notNull().default(0)
	},
	(t) => [primaryKey({ columns: [t.day, t.agentSessionId, t.tool] })]
);

/**
 * One direct upload (src/lib/server/media.ts): the server signs a PUT for a random key, the
 * browser or agent sends the bytes straight to storage (R2, or local disk on a hub), and the
 * file is checked (type from magic bytes, size, metadata stripped) the first time an update or
 * draft uses it. Only `ready` rows can be attached, and only by the user who uploaded them.
 */
export const mediaUpload = pgTable(
	'media_upload',
	{
		id: text('id').primaryKey(),
		userId: text('user_id').notNull(),
		/** Storage key, e.g. media/3k9…Q.jpg. The public URL is the base plus this key. */
		key: text('key').notNull().unique(),
		kind: text('kind').notNull(),
		contentType: text('content_type').notNull(),
		/** Size the uploader declared; the stored object must match it. */
		size: integer('size').notNull(),
		/** SHA-256 of the one-time local PUT ticket (hub disk only). */
		ticketHash: text('ticket_hash'),
		/** pending | ready | rejected */
		status: text('status').notNull().default('pending'),
		width: integer('width'),
		height: integer('height'),
		error: text('error'),
		createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().$defaultFn(() => new Date()),
		readyAt: timestamp('ready_at', { withTimezone: true, mode: 'date' })
	},
	(t) => [index('media_upload_user_idx').on(t.userId, t.createdAt)]
);
