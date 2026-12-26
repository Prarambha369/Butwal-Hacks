/**
 * The line at the top of every page saying the policies were updated
 * (components/policy-notice.tsx). Last shown on 10 January 2027, Nepal time.
 *
 * Pages built after this moment leave it out. Pages built before it, such as
 * the static www pages, hide it before the first paint: the head script in
 * lib/theme-script.ts compares the clock with this same value.
 * After that date, delete this file, the component and that line of the script.
 */
export const POLICY_NOTICE_END = Date.parse("2027-01-11T00:00:00+05:45");

export const isPolicyNoticeOn = () => Date.now() < POLICY_NOTICE_END;
