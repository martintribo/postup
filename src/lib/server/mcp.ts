import { and, desc, eq, inArray, max, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { project, projectChange, projectStatus } from '$lib/server/db/schema';
import { query } from '$lib/server/db/rows';
import { background } from './background';
import { agentDraftView } from './agent-http';
import {
	agentEditDraft,
	ownerPlaces,
	stageDraft,
	withdrawDraft,
	type Agent,
	type Fail
} from './drafts';

/**
 * The MCP server's methods (Streamable HTTP, JSON responses; route: src/routes/mcp/+server.ts).
 * Tools are thin wrappers over the same draft rules as the REST agent API. There is no approve
 * tool, and approving needs a signed-in session, so an agent can never approve its own draft.
 */

export const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
export const SERVER_INFO = { name: 'postup', title: 'PostUp drafts', version: '1.0.0' };
const INSTRUCTIONS =
	'Draft PostUp projects, project updates and past postups for the owner. Nothing you create is public until the owner approves it on https://postup.now/drafts. You can edit or withdraw your own pending drafts; once the owner has edited one, your edits are refused. Post an update draft after each real ship.';

type Json = Record<string, unknown>;
type Tool = {
	name: string;
	title: string;
	description: string;
	inputSchema: Json;
	/** Which grants may call it. Reads are open to every scope. */
	writes?: 'any' | 'projects';
	readOnly?: boolean;
	run: (agent: Agent, args: Json) => Promise<unknown | Fail>;
};

const str = { type: 'string' } as const;
const int = { type: 'integer', minimum: 1 } as const;

async function myProjects(agent: Agent) {
	const rows = await db
		.select()
		.from(project)
		.where(eq(project.userId, agent.userId))
		.orderBy(desc(project.createdAt));
	const ids = rows.map((p) => p.id);
	const last = ids.length
		? await db
				.select({ projectId: projectStatus.projectId, at: max(projectStatus.occurredAt) })
				.from(projectStatus)
				.where(inArray(projectStatus.projectId, ids))
				.groupBy(projectStatus.projectId)
		: [];
	const lastBy = new Map(
		last.map((r) => [r.projectId, r.at ? new Date(r.at as unknown as string).toISOString() : null])
	);
	return {
		projects: rows.map((p) => ({
			id: p.id,
			name: p.name,
			type: p.type,
			shortDescription: p.shortDescription,
			active: p.active,
			hidden: p.hidden,
			lastUpdateAt: lastBy.get(p.id) ?? null
		}))
	};
}

async function myDrafts(agent: Agent, status?: unknown) {
	const rows = await db
		.select()
		.from(projectChange)
		.where(
			and(
				eq(projectChange.userId, agent.userId),
				eq(projectChange.agentSessionId, agent.agentSessionId),
				...(typeof status === 'string' && status ? [eq(projectChange.status, status)] : [])
			)
		)
		.orderBy(desc(projectChange.createdAt))
		.limit(100);
	return { drafts: rows.map(agentDraftView) };
}

const staged = (r: Awaited<ReturnType<typeof stageDraft>>) =>
	'error' in r
		? r
		: {
				draft: agentDraftView(r.draft),
				status: r.published ? 'published' : 'pending',
				review: 'https://postup.now/drafts'
			};

export const TOOLS: Tool[] = [
	{
		name: 'list_my_projects',
		title: 'List my projects',
		description:
			"The owner's projects, with when each last got an update. Use an id for update drafts.",
		inputSchema: { type: 'object', properties: {}, additionalProperties: false },
		readOnly: true,
		run: (agent) => myProjects(agent)
	},
	{
		name: 'list_places',
		title: 'List my cafes',
		description:
			'Cafes the owner has posted up at, newest first. Use an id as placeId in create_postup_draft.',
		inputSchema: { type: 'object', properties: {}, additionalProperties: false },
		readOnly: true,
		run: async (agent) => ({ places: await ownerPlaces(agent.userId) })
	},
	{
		name: 'list_drafts',
		title: 'List my drafts',
		description:
			'Drafts this grant created, newest first. status: pending, applied, rejected, withdrawn, published or unpublished.',
		inputSchema: { type: 'object', properties: { status: str }, additionalProperties: false },
		readOnly: true,
		run: (agent, a) => myDrafts(agent, a.status)
	},
	{
		name: 'get_draft',
		title: 'Get a draft',
		description: 'One of your drafts, with its fields, status and revision history.',
		inputSchema: {
			type: 'object',
			properties: { id: int },
			required: ['id'],
			additionalProperties: false
		},
		readOnly: true,
		run: async (agent, a) => {
			const [row] = await db
				.select()
				.from(projectChange)
				.where(
					and(
						eq(projectChange.id, Number(a.id)),
						eq(projectChange.userId, agent.userId),
						eq(projectChange.agentSessionId, agent.agentSessionId)
					)
				);
			return row
				? { draft: agentDraftView(row) }
				: ({ error: 'Draft not found', status: 404 } as Fail);
		}
	},
	{
		name: 'create_project_draft',
		title: 'Draft a new project',
		description:
			'Draft a new project for the owner to approve. name up to 80 characters; shortDescription is one sentence.',
		inputSchema: {
			type: 'object',
			properties: {
				name: str,
				type: { type: 'string', enum: ['software', 'art', 'writing', 'business', 'activities'] },
				shortDescription: str,
				description: str
			},
			required: ['name'],
			additionalProperties: false
		},
		writes: 'projects',
		run: async (agent, a) => staged(await stageDraft(agent, 'create', a))
	},
	{
		name: 'create_update_draft',
		title: 'Draft a project update',
		description:
			'Draft an update on one of the projects (after a real ship). body is required; pitch is one line up to 60 characters; occurredAt is when the work landed (ISO 8601). Goes live at once only if the owner allowed this grant to publish without review.',
		inputSchema: {
			type: 'object',
			properties: {
				projectId: int,
				body: str,
				title: str,
				pitch: { type: 'string', maxLength: 60 },
				occurredAt: { type: 'string', format: 'date-time' }
			},
			required: ['projectId', 'body'],
			additionalProperties: false
		},
		writes: 'any',
		run: async (agent, a) => {
			const { projectId, ...fields } = a;
			return staged(await stageDraft(agent, 'status_update', fields, Number(projectId)));
		}
	},
	{
		name: 'create_postup_draft',
		title: 'Draft a past postup',
		description:
			'Draft a past work session at a cafe. Past only: startedAt must not be in the future. Published as an ended postup, never live.',
		inputSchema: {
			type: 'object',
			properties: {
				placeId: int,
				activity: str,
				startedAt: { type: 'string', format: 'date-time' },
				hours: { type: 'integer', minimum: 1, maximum: 12 },
				projectId: int
			},
			required: ['placeId', 'activity', 'startedAt'],
			additionalProperties: false
		},
		writes: 'projects',
		run: async (agent, a) => staged(await stageDraft(agent, 'postup', a))
	},
	{
		name: 'edit_draft',
		title: 'Edit a draft',
		description:
			'Change fields of one of your pending drafts. Refused once the owner has edited it (ask them, or withdraw and draft again).',
		inputSchema: {
			type: 'object',
			properties: { id: int, fields: { type: 'object' } },
			required: ['id', 'fields'],
			additionalProperties: false
		},
		writes: 'any',
		run: async (agent, a) => {
			const fields = a.fields && typeof a.fields === 'object' ? (a.fields as Json) : {};
			const r = await agentEditDraft(agent, Number(a.id), fields);
			return 'error' in r ? r : { draft: agentDraftView(r.draft) };
		}
	},
	{
		name: 'withdraw_draft',
		title: 'Withdraw a draft',
		description: 'Withdraw one of your pending drafts.',
		inputSchema: {
			type: 'object',
			properties: { id: int },
			required: ['id'],
			additionalProperties: false
		},
		writes: 'any',
		run: async (agent, a) => {
			const r = await withdrawDraft(agent, Number(a.id));
			return 'error' in r ? r : { draft: agentDraftView(r.draft) };
		}
	}
];

const byName = new Map(TOOLS.map((t) => [t.name, t]));

function scopeRefusal(agent: Agent, tool: Tool): string | null {
	if (!tool.writes) return null;
	if (agent.scope === 'read')
		return 'This grant is read-only. Ask the owner to connect again with the "drafts" scope.';
	if (tool.writes === 'projects' && agent.scope !== 'projects')
		return 'This grant can only draft project updates.';
	return null;
}

function toolResult(value: unknown, isError = false) {
	return {
		content: [{ type: 'text', text: JSON.stringify(value) }],
		structuredContent: value as Json,
		isError
	};
}

/** Counts per grant, tool and day for /admin/activity. Never blocks the call. */
function countCall(agent: Agent, tool: string) {
	background('mcp', () =>
		query(sql`
			INSERT INTO mcp_call (day, agent_session_id, tool, count)
			VALUES ((now() AT TIME ZONE 'UTC')::date, ${agent.agentSessionId}, ${tool}, 1)
			ON CONFLICT (day, agent_session_id, tool) DO UPDATE SET count = mcp_call.count + 1`)
	);
}

type RpcRequest = { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
type RpcResponse = {
	jsonrpc: '2.0';
	id: unknown;
	result?: unknown;
	error?: { code: number; message: string; data?: unknown };
};

const rpcError = (id: unknown, code: number, message: string): RpcResponse => ({
	jsonrpc: '2.0',
	id: id ?? null,
	error: { code, message }
});

/** Handle one JSON-RPC message. Returns null for notifications. */
export async function handleRpc(agent: Agent, msg: RpcRequest): Promise<RpcResponse | null> {
	const isRequest =
		msg && typeof msg === 'object' && 'id' in msg && msg.id !== undefined && msg.id !== null;
	if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
		return rpcError(isRequest ? msg.id : null, -32600, 'Invalid Request');
	}
	if (!isRequest) return null; // notifications/initialized, notifications/cancelled, ...
	const params = (msg.params && typeof msg.params === 'object' ? msg.params : {}) as Json;
	const ok = (result: unknown): RpcResponse => ({ jsonrpc: '2.0', id: msg.id, result });

	switch (msg.method) {
		case 'initialize': {
			const asked = typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
			return ok({
				protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
				capabilities: { tools: { listChanged: false } },
				serverInfo: SERVER_INFO,
				instructions: INSTRUCTIONS
			});
		}
		case 'ping':
			return ok({});
		case 'tools/list':
			return ok({
				tools: TOOLS.map((t) => ({
					name: t.name,
					title: t.title,
					description: t.description,
					inputSchema: t.inputSchema,
					annotations: {
						readOnlyHint: !!t.readOnly,
						destructiveHint: t.name === 'withdraw_draft',
						openWorldHint: false
					}
				}))
			});
		case 'tools/call': {
			const tool = byName.get(String(params.name ?? ''));
			if (!tool)
				return rpcError(msg.id, -32602, `Unknown tool: ${String(params.name ?? '').slice(0, 60)}`);
			countCall(agent, tool.name);
			const refused = scopeRefusal(agent, tool);
			if (refused) return ok(toolResult({ error: refused, status: 403 }, true));
			const args = (
				params.arguments && typeof params.arguments === 'object' ? params.arguments : {}
			) as Json;
			const out = await tool.run(agent, args);
			const failed = !!out && typeof out === 'object' && 'error' in out && 'status' in out;
			return ok(toolResult(out, failed));
		}
		case 'resources/list':
			return ok({ resources: [] });
		case 'prompts/list':
			return ok({ prompts: [] });
		default:
			return rpcError(msg.id, -32601, `Method not found: ${msg.method.slice(0, 60)}`);
	}
}
