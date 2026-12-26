# Cookie Notice

> The cookies and browser storage Butwal Hacks uses, why, and how to control them.
>
> Policy version: 2026-12-26
>
> Effective date: 26 December 2026

## Summary

We use as few cookies as possible, and none for advertising. The public website sets **no cookies at all unless you accept analytics**. Everything else is a preference saved in your own browser.

## What cookies and browser storage are

**Cookies** are small files a website saves on your device so it can remember something between visits. A session cookie is deleted when you close your browser. A persistent cookie stays until it expires or you delete it. A first-party cookie is set by the site you are visiting. A third-party cookie is set by another company's service on that site.

**Browser storage** (`localStorage`) works in a similar way, but the value stays in your browser and is not sent to a server with every request.

## What we use on www.butwalhacks.com

### Strictly necessary and preference storage

These are saved in your browser's `localStorage`. They never leave your device, and none of them identifies you. They need no consent because they only do what you asked for.

| Key | What it does | How long |
|---|---|---|
| `bh:cookie-consent` | Remembers whether you accepted or denied analytics, so the banner does not keep asking | Until you clear it, or change your choice on this page |
| `bh-theme` | Remembers light or dark mode | Until you clear it |
| `bh-locale` | Remembers English or Nepali | Until you clear it |
| `bh-calendar-view` | Remembers how you like the events calendar shown | Until you clear it |
| `pwa-install-dismissed` | Remembers that you closed the "install this app" prompt | Until you clear it |
| `bh:promo:cyberutsav-lumbini-2027` | Remembers that you have seen the CyberUtsav Lumbini registration card, so it shows only once. A short-lived `…:probe` entry is written and removed straight away to check that storage works | Until you clear it. The card itself stops showing on 15 January 2027 |

### Analytics, only with your consent

| Name | Provider | What it does | How long |
|---|---|---|---|
| `ph_<project key>_posthog` (a cookie and a `localStorage` entry), plus other `ph_*` storage that PostHog manages | **PostHog** (first-party cookie, data sent to PostHog) | A random identifier and session details, so we can count visits and see which pages people use | Up to 1 year |

PostHog loads only after you press **Accept** on the cookie banner. If you press **Deny** or close the banner, PostHog does not load and no analytics cookie is set. We use the data in aggregate to improve the site, and it is never used for advertising.

### The contact form

The contact form on /contact sets no cookies and saves nothing in your browser. Sending it posts your message to our contact service, which emails it to us. See the [Privacy Policy](PRIVACY_POLICY.md) for what happens to it.

### What we do not use

- No advertising, retargeting or cross-site tracking cookies
- No social media tracking pixels
- No session-replay recording on the public website
- No selling or sharing of cookie data with advertisers

## When accounts return

The app (app.butwalhacks.com) is under maintenance until 26 December 2026. When it returns, it also uses the following:

| Name | Provider | What it does | How long |
|---|---|---|---|
| `__session` (may be split into `__session__0`, `__session__1`, …) | Auth0 SDK | Keeps you signed in, encrypted | Ends after 1 day without activity, 3 days at most |
| `bh_signed_in` | Butwal Hacks | Says only that you are signed in, so pages know whether to load your account | Cleared on sign-out; 30 days at most |
| `__txn_*` | Auth0 SDK | Protects the sign-in redirect against forgery | Up to 1 hour |
| Auth0 login cookies | Auth0 | Run the sign-in page on Auth0's login domain | Session or persistent |
| `bh:role-selected`, `bh:wizard-dismissed`, `bh:profile-guide-dismissed`, `bh-onboarding-tour-done` | Butwal Hacks (`localStorage`) | Remember your progress through dashboard set-up, so you are not asked again | Until you clear them |
| `bh-signed-up-<account id>` | Butwal Hacks (`localStorage`) | Stops a first sign-in from being counted twice in analytics. Set only if you accepted analytics | Until you clear it |
| PostHog (as above) | PostHog | If you accepted analytics and sign in, your analytics are linked to your account identifier, name and email address | Up to 1 year |
| Error monitoring | Sentry | Error reports and sampled session replays, with all text masked, so we can fix faults | As set by Sentry |
| Calendar connection | Google | Only if you choose to connect Google Calendar | As set by Google |

The `__session` and `__txn_*` cookies are strictly necessary: you cannot sign in without them. We will update this notice before the app returns if anything here changes.

## Your choices

- **Change your analytics choice.** Use the "Change cookie choice" button on this page. The banner will appear again so you can choose. If you withdraw consent, PostHog stops collecting from that point on.
- **Block or delete cookies in your browser.** Every browser lets you see, delete and block cookies and site data in its settings. Blocking our preference storage only means the site forgets your theme, language and cookie choice.
- **Use a content blocker** or your browser's tracking protection. It will stop analytics, and the site still works.
- **Do Not Track.** Browsers do not handle Do Not Track signals consistently, so we do not respond to them. We ask for your consent instead.

To find out more about cookies, visit https://www.allaboutcookies.org.

## Changes

If we add a cookie or change how we use one, we will update this notice and the date above before the change happens. Every version is kept in our public repository history.

## Questions

Email **tech@butwalhacks.com** with any question about cookies or your data. The [Privacy Policy](PRIVACY_POLICY.md) explains how we handle personal data in general.
