import type { HandleServerError } from '@sveltejs/kit/hooks';
import { VERCEL_GIT_COMMIT_SHA } from '$app/env/private';

export const handleError: HandleServerError = ({ kind, error, event }) => {
	const status = kind === 'unknown' ? 500 : error.status;
	const thrown = kind === 'unknown' && error instanceof Error ? error : null;
	console.error(
		JSON.stringify({
			event: 'error',
			level: status >= 500 ? 'error' : 'warning',
			source: 'ssr',
			kind: thrown ? thrown.name : kind,
			status,
			method: event.request.method,
			path: event.route.id ?? 'unmatched',
			message: (kind === 'unknown' ? (thrown?.message ?? String(error)) : error.message).slice(0, 500),
			stack: (thrown?.stack ?? '').slice(-4000),
			commit: VERCEL_GIT_COMMIT_SHA || null
		})
	);
};
