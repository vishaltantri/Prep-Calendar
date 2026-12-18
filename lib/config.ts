/**
 * App-wide configuration constants.
 * Change these to tune behaviour without touching the rest of the code.
 */

/** All dates are interpreted in this time zone. Used to compute "today". */
export const APP_TIMEZONE = process.env.NEXT_PUBLIC_APP_TIMEZONE || "Asia/Kolkata";

/** First day of the week: 1 = Monday, 0 = Sunday. */
export const WEEK_START: 0 | 1 = 1;

/** If true, users can tick tasks scheduled on future days. */
export const ALLOW_FUTURE_COMPLETION = true;

/** Link shown in the footer. */
export const GITHUB_URL = process.env.NEXT_PUBLIC_GITHUB_URL || "https://github.com";
