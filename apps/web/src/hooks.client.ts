import type { HandleClientError } from '@sveltejs/kit/hooks';
import { reportError } from '#lib/report.js';

export const handleError: HandleClientError = ({ kind, error }) => {
	if (kind === 'unknown') reportError('error', 'unexpected', error);
	else reportError(error.status >= 500 ? 'error' : 'warning', `${kind}_${error.status}`, new Error(error.message));
};

window.addEventListener('error', (e) => reportError('error', 'window.error', e.error ?? e.message));
window.addEventListener('unhandledrejection', (e) => reportError('error', 'unhandledrejection', e.reason));
