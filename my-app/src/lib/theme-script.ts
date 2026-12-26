import { POLICY_NOTICE_END } from "./policy-notice";

/**
 * FOUC prevention: set `.dark` on <html> before React hydrates. Reads the
 * user's override from localStorage, else `prefers-color-scheme`. Inlined in
 * the root layout's <head> so it runs before first paint.
 *
 * It also hides the policy notice once its last day has passed
 * (lib/policy-notice.ts), so pages built earlier do not jump.
 *
 * Its SHA-256 is allowlisted in the nonce-based CSP (src/lib/csp.ts), so the
 * script runs on routes whose policy has no 'unsafe-inline' without the root
 * layout reading the per-request nonce (which would make every route
 * dynamic). Change the script and the hash together; a unit test checks they
 * match.
 */
export const THEME_INIT_SCRIPT = `(function(){if(Date.now()>=${POLICY_NOTICE_END})document.documentElement.classList.add("policy-notice-over");try{var e=localStorage.getItem("bh-theme");if(e==="dark"||e==="light"){document.documentElement.classList.toggle("dark",e==="dark");return}if(window.matchMedia("(prefers-color-scheme:dark)").matches){document.documentElement.classList.add("dark")}}catch(e){}})()`;

export const THEME_INIT_SCRIPT_SHA256 = "3rJ9ei+JxfRXfmT4vTTj+bGBwASP9fX0TAAnCcM+9ak=";
