/**
 * Every final-phase screen in design/mockups/model/screens.
 * `href` is the product route. `/s/[id]` is the foundation placeholder that names the screen.
 * Shared chrome (tab bar, rail, sign-in, share) stays with foundation.
 */

export type ScreenArea =
	| 'home-browse'
	| 'postup-join'
	| 'post-host'
	| 'projects'
	| 'inbox-social'
	| 'profile-system'
	| 'foundation';

export type Screen = {
	id: string;
	title: string;
	kind: 'page' | 'sheet' | 'tab' | 'panel';
	group: string;
	area: ScreenArea;
	/** Product path. Null when this is only a state of another screen or shared chrome. */
	href: string | null;
	/** A product route already renders this screen (or this shared chrome). */
	built: boolean;
};

export const SCREENS: Screen[] = [
	{ id: 'home', title: 'Home page (/)', kind: 'page', group: 'Home & discover', area: 'home-browse', href: '/', built: true },
	{ id: 'empty-area', title: 'Empty area', kind: 'page', group: 'Home & discover', area: 'home-browse', href: '/', built: true },
	{ id: 'loading', title: 'Loading', kind: 'page', group: 'Home & discover', area: 'home-browse', href: '/nearby', built: true },
	{ id: 'offline', title: 'Offline', kind: 'page', group: 'Home & discover', area: 'home-browse', href: null, built: true },
	{ id: 'quiet', title: 'Recent map · old no-live home (not /)', kind: 'page', group: 'Home & discover', area: 'home-browse', href: '/?view=quiet', built: true },
	{ id: 'quiet-feed', title: 'Nearby (/nearby) · photos (A)', kind: 'page', group: 'Home & discover', area: 'home-browse', href: '/nearby', built: true },
	{ id: 'quiet-feed-b', title: 'Nearby (/nearby) · no photos (B)', kind: 'page', group: 'Home & discover', area: 'home-browse', href: '/nearby', built: true },
	{ id: 'home-overlay-alt', title: 'Home overlay · alternative, not chosen', kind: 'page', group: 'Home & discover', area: 'home-browse', href: '/?view=overlay', built: true },
	{ id: 'cafe', title: 'Cafe', kind: 'page', group: 'Cafes & picking a place', area: 'home-browse', href: '/places/[id]', built: true },
	{ id: 'cafe-gfail', title: 'Cafe · Google card failed', kind: 'page', group: 'Cafes & picking a place', area: 'home-browse', href: '/places/[id]', built: true },
	{ id: 'where', title: 'Where are you?', kind: 'page', group: 'Cafes & picking a place', area: 'home-browse', href: '/places', built: true },
	{ id: 'where-search', title: 'Cafe search', kind: 'page', group: 'Cafes & picking a place', area: 'home-browse', href: '/places/add', built: true },
	{ id: 'post', title: 'Post up', kind: 'page', group: 'Posting & hosting', area: 'post-host', href: '/post', built: true },
	{ id: 'posted', title: "You're posted up", kind: 'page', group: 'Posting & hosting', area: 'post-host', href: '/postups/[id]', built: true },
	{ id: 'live', title: "You're live", kind: 'page', group: 'Posting & hosting', area: 'post-host', href: '/postups/[id]', built: true },
	{ id: 'post-edit', title: 'Edit postup', kind: 'page', group: 'Posting & hosting', area: 'post-host', href: '/post', built: true },
	{ id: 'post-already', title: 'Post up · already posted up', kind: 'page', group: 'Posting & hosting', area: 'post-host', href: '/post', built: true },
	{ id: 'post-far', title: 'Post up · too far away', kind: 'page', group: 'Posting & hosting', area: 'post-host', href: '/post', built: true },
	{ id: 'postup', title: 'Postup · anyone can join', kind: 'page', group: 'Postups & joining', area: 'postup-join', href: '/postups/[id]', built: true },
	{ id: 'postup-ask', title: 'Postup · ask to join', kind: 'page', group: 'Postups & joining', area: 'postup-join', href: '/postups/[id]', built: true },
	{ id: 'postup-full', title: 'Postup full', kind: 'page', group: 'Postups & joining', area: 'postup-join', href: '/postups/[id]', built: true },
	{ id: 'postup-ended', title: 'Postup ended', kind: 'page', group: 'Postups & joining', area: 'postup-join', href: '/postups/[id]', built: true },
	{ id: 'postup-cancelled', title: 'Postup cancelled', kind: 'page', group: 'Postups & joining', area: 'postup-join', href: '/postups/[id]', built: true },
	{ id: 'joined', title: "You're joining", kind: 'page', group: 'Postups & joining', area: 'postup-join', href: '/postups/[id]', built: true },
	{ id: 'requested', title: 'Request sent', kind: 'page', group: 'Postups & joining', area: 'postup-join', href: '/postups/[id]', built: true },
	{ id: 'ask', title: 'Ask to join', kind: 'page', group: 'Postups & joining', area: 'postup-join', href: '/postups/[id]', built: true },
	{ id: 'projects', title: 'Projects', kind: 'page', group: 'Projects', area: 'projects', href: '/projects', built: true },
	{ id: 'project', title: 'Project', kind: 'page', group: 'Projects', area: 'projects', href: '/projects/[id]', built: true },
	{ id: 'project-new', title: 'New project', kind: 'page', group: 'Projects', area: 'projects', href: '/projects/new', built: true },
	{ id: 'project-update', title: 'Project update', kind: 'page', group: 'Projects', area: 'projects', href: '/projects/[id]/update', built: true },
	{ id: 'project-attach', title: 'Post up for a project', kind: 'page', group: 'Projects', area: 'projects', href: '/projects/[id]/attach', built: true },
	{ id: 'inbox', title: 'Inbox', kind: 'page', group: 'Inbox & people', area: 'inbox-social', href: '/inbox', built: true },
	{ id: 'activity', title: 'Inbox · Activity', kind: 'page', group: 'Inbox & people', area: 'inbox-social', href: '/activity', built: true },
	{ id: 'chat', title: 'Group chat', kind: 'page', group: 'Inbox & people', area: 'inbox-social', href: '/postups/[id]/chat', built: true },
	{ id: 'me', title: 'My profile', kind: 'page', group: 'Inbox & people', area: 'inbox-social', href: '/me', built: true },
	{ id: 'profile', title: 'Profile', kind: 'page', group: 'Inbox & people', area: 'inbox-social', href: '/u/[username]', built: true },
	{ id: 'settings', title: 'Settings', kind: 'page', group: 'Account & safety', area: 'profile-system', href: '/settings', built: true },
	{ id: 'report', title: 'Report', kind: 'page', group: 'Account & safety', area: 'profile-system', href: '/report', built: true },
	{ id: 'reported', title: 'Reported', kind: 'page', group: 'Account & safety', area: 'profile-system', href: null, built: true },
	{ id: 'invite', title: 'Share link · live postup', kind: 'page', group: 'Share-link landings', area: 'profile-system', href: '/p/[id]', built: true },
	{ id: 'invite-ended', title: 'Share link · ended', kind: 'page', group: 'Share-link landings', area: 'profile-system', href: '/p/[id]', built: true },
	{ id: 'invite-project', title: 'Share link · project', kind: 'page', group: 'Share-link landings', area: 'projects', href: '/projects/[id]?s=1', built: true },
	{ id: 'tabbar', title: 'Tab bar (phone)', kind: 'tab', group: 'Chrome', area: 'foundation', href: null, built: true },
	{ id: 'rail', title: 'Rail (desktop)', kind: 'panel', group: 'Chrome', area: 'foundation', href: null, built: true },
	{ id: 'signin', title: 'Sheet · Sign in', kind: 'sheet', group: 'Sheets', area: 'foundation', href: '/login', built: true },
	{ id: 'share', title: 'Sheet · Share', kind: 'sheet', group: 'Sheets', area: 'foundation', href: null, built: true },
	{ id: 'block', title: 'Sheet · Block', kind: 'sheet', group: 'Sheets', area: 'profile-system', href: null, built: true },
	{ id: 'delacct', title: 'Sheet · Delete account', kind: 'sheet', group: 'Sheets', area: 'profile-system', href: null, built: true },
	{ id: 'dirs', title: 'Sheet · Directions', kind: 'sheet', group: 'Sheets', area: 'postup-join', href: null, built: true },
	{ id: 'endlive', title: 'Sheet · End postup', kind: 'sheet', group: 'Sheets', area: 'post-host', href: null, built: true },
	{ id: 'leave', title: 'Sheet · Leave', kind: 'sheet', group: 'Sheets', area: 'postup-join', href: null, built: true },
	{ id: 'more', title: 'Sheet · More', kind: 'sheet', group: 'Sheets', area: 'postup-join', href: null, built: true },
	{ id: 'msg', title: 'Sheet · Message options', kind: 'sheet', group: 'Sheets', area: 'inbox-social', href: null, built: true }
];

const byId = new Map(SCREENS.map((s) => [s.id, s]));

export function screenById(id: string): Screen | undefined {
	return byId.get(id);
}

export function screensFor(area: ScreenArea): Screen[] {
	return SCREENS.filter((s) => s.area === area);
}
