/**
 * Projects-area calls. The shared client (foundation) owns the HTTP helpers.
 * Follow is the shared follows endpoint, scoped to a project here.
 */
import { postProjectUpdate, setFollow } from '$lib/api/client';

export {
	createProject,
	getProject,
	getProjectAttach,
	getProjectBoard,
	getProjects,
	postProjectUpdate,
	postUpForProject
} from '$lib/api/client';

export const postUpdate = postProjectUpdate;

export function setProjectFollow(projectId: number, on: boolean, fetchFn: typeof fetch = fetch) {
	return setFollow({ targetType: 'project', targetId: String(projectId), on }, fetchFn);
}
