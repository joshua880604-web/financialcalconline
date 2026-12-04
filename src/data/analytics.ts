// Owner-supplied public ID; a build-time override can replace it or disable GA4 with an empty string.
export const gaMeasurementId = (import.meta.env.PUBLIC_GA_MEASUREMENT_ID ?? 'G-F7FKFR01YT').trim();
export const gaEnabled = /^G-[A-Z0-9]+$/.test(gaMeasurementId);
