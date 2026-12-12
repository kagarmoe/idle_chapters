import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({ VERCEL_GIT_COMMIT_SHA: { schema: (input) => input ?? '' } });
