// A GA4 measurement ID is public. Leave blank until the site's owner supplies it.
export const gaMeasurementId = (import.meta.env.PUBLIC_GA_MEASUREMENT_ID || '').trim();
export const gaEnabled = /^G-[A-Z0-9]+$/.test(gaMeasurementId);
