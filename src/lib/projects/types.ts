/** Area-local shapes for the Projects API. Shared contract types stay on the foundation branch. */

export type ProjectCardDto = {
	id: number;
	name: string;
	type: string | null;
	short: string;
	cover: string | null;
	owner: string | null;
	ownerAvatar: string | null;
	lastUpdate: string | null;
	lastAt: string | null;
	when: string;
	cafe: string | null;
	week: number;
};

export type ProjectUpdateFeedItem = {
	id: number;
	projectId: number;
	projectName: string;
	pitch: string;
	owner: string | null;
	when: string;
	followers: number;
	cover: string | null;
	image: string | null;
	at: string;
};

export type ProjectListPayload = {
	cards: ProjectCardDto[];
	updates: ProjectUpdateFeedItem[];
	pending: number;
};

export type ProjectPageUpdate = {
	id: number;
	pitch: string | null;
	title: string | null;
	body: string;
	image: string | null;
	at: string;
	when: string;
	placeName: string | null;
	placeId: number | null;
};

export type ProjectPagePayload = {
	project: {
		id: number;
		name: string;
		type: string | null;
		short: string;
		about: string;
		cover: string | null;
		owner: string | null;
		ownerUsername: string | null;
		ownerAvatar: string | null;
	};
	isOwner: boolean;
	signedIn: boolean;
	following: boolean;
	stats: { total: number; week: number; who: string[]; weekCafe: string | null };
	live: { id: number; who: string; avatarUrl: string | null; cafe: string; placeId: number | null; endsAt: string }[];
	liveId: number | null;
	updates: ProjectPageUpdate[];
};

export type ProjectAttachPayload = {
	project: { id: number; name: string };
	places: { id: number; name: string }[];
};

export type ProjectBoardProject = {
	id: number;
	name: string;
	type: string;
	shortDescription: string;
	description: string;
	active: boolean;
	userId: string | null;
	createdAt: string;
	updatedAt: string;
	lastPostUpAt: string | null;
	statuses: { id: number; title: string | null; body: string; pitch: string | null; occurredAt: string }[];
};

export type ProjectBoardChange = {
	id: number;
	action: string;
	payload: unknown;
	targetProjectId: number | null;
	status: string;
};

export type ProjectBoardPayload = {
	projects: ProjectBoardProject[];
	pendingChanges: ProjectBoardChange[];
};
