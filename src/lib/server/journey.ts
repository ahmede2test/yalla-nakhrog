import 'server-only';
// This incomplete workflow must never be enabled on production or in a public beta.
export function journeyPreviewEnabled(){return process.env.VERCEL_ENV==='preview'&&process.env.CLOSED_BETA_JOURNEY_ENABLED==='true'}
