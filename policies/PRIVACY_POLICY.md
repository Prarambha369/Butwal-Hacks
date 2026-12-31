# Privacy Policy

> What Butwal Hacks collects, why, who sees it, and what you can ask us to do about it.
>
> Policy version: 2026-12-31
>
> Effective date: 27 December 2026

## Summary

- **The public website (www.butwalhacks.com) collects very little.** It is a static site; accounts and sign-in are on app.butwalhacks.com. If you use the contact form, your message is emailed to us. If you report a problem, or a page crashes, a short report is posted to our team's Slack.
- **Analytics only run if you say yes.** We use PostHog for analytics. It loads only after you press "Accept" on the cookie banner.
- **Accounts and event registration** are on the Butwal Hacks app (app.butwalhacks.com). This policy explains what the app collects.
- **We never sell your data**, never use it for advertising, and never build advertising profiles.
- **Many of our members are students under 18.** We need a parent's or guardian's consent before we process their personal data. See [Children and young people](#children-and-young-people).
- **Questions or requests:** email **tech@butwalhacks.com**.

## Who we are

Butwal Hacks is a student-run, non-profit youth technology community based in Butwal, Nepal. We are not yet a registered legal entity. We are the **data controller** for the personal data described here: we decide why and how it is used.

| | |
|---|---|
| Organisation | Butwal Hacks |
| Legal status | Not yet a registered legal entity |
| Office | Shankarnagar-2, Tilottama, Rupandehi, Lumbini Province, Nepal. Events take place at partner venues announced on each event's page |
| Privacy and data requests | tech@butwalhacks.com |
| General enquiries | contact@butwalhacks.com |
| Phone | +977 976-8841245 |
| Who handles privacy | The Butwal Hacks legal team, with legal support from [Advocate Nagendra Basyal](https://nagendrabasyal.com.np). We have no separate data protection officer. Send privacy and rights requests to tech@butwalhacks.com |

This policy covers www.butwalhacks.com, app.butwalhacks.com, and the events and programmes we run. It does not cover other websites we link to (see [Other sites and services](#other-sites-and-services)).

## The laws we follow

**Nepal.** The **Individual Privacy Act, 2075 (2018)** and the **Rules Relating to the Right to Individual Privacy, 2077 (2020)** apply to us. They protect your right to keep personal information private and to have it used only for the purpose it was collected for, generally with your consent.

**Europe and the UK.** Some of our visitors and participants are in the European Economic Area or the United Kingdom. We follow the main rights in the GDPR and UK GDPR for everyone, whether or not those laws strictly apply to us. Where a law gives you a stronger right than this policy, the stronger right applies.

Mapping each commitment here onto Nepali law is an open item for a Nepal-qualified lawyer. We track it in [COMPLIANCE_GAPS.md](COMPLIANCE_GAPS.md).

## Personal information we collect

### On the public website today

| What | Examples | Where it comes from |
|---|---|---|
| Technical data | IP address, browser and device type, the page you asked for, the time of the request | Your browser sends it to our hosting provider, Cloudflare, with every request |
| Analytics data, **only if you accept** | Pages viewed, time on page, referring site, approximate location from your IP address, device and browser details, page performance | PostHog, after you press "Accept" on the cookie banner |
| Preferences | Your theme, language and cookie choice | Stored in your own browser. It is not sent to us (see the [Cookie Notice](COOKIE_POLICY.md)) |
| What you type into website features that use our app | A search, a question to the assistant | Search, the assistant, live statistics, some homepage text, gallery filters and extra photos, and the sign-in check call app.butwalhacks.com from your browser, so our app host (Vercel) receives the request and your IP address. A search is sent as you type and looked up in our database (Supabase); we do not save it there. A question to the assistant is sent to Groq, with your recent questions from the same chat, to write the answer, and may be sent to Google (Gemini) to find matching pages; we do not save the chat in our database. Live statistics only fetch public totals. The sign-in check runs only if you have signed in; it uses your sign-in cookie to return your account details and stores nothing. To limit repeated requests, search, the assistant, live statistics and the gallery are counted by IP address with Upstash. Those counts are deleted automatically within about two minutes of your last request |
| Contact form messages | Your name, email address, topic, subject and message | When you send the form on /contact. It is emailed to contact@butwalhacks.com and a copy is posted to our team's Slack. The message itself is not stored in our database |
| A scrambled version of your IP address, from the contact form | A salted SHA-256 hash of your IP address (never the address itself) and a hit count | Used only to limit how many messages one address can send. Deleted once it is more than a day old |
| Problem reports | What you write, your email address only if you choose to give it, the address of the page without anything after `?` or `#`, your browser and device details, screen size and the time | When you press "Report a problem" and send the form. It is posted to our team's Slack. It is not stored in our database, and your member account is not attached to it |
| Crash reports | The error message, the page address without anything after `?` or `#`, your browser and device details, screen size and the time | Sent automatically when a page shows our error screen. Email addresses and anything that looks like a secret link or token are removed before it reaches Slack |
| A scrambled version of your IP address, from problem and crash reports | A salted SHA-256 hash of your IP address (never the address itself) and a hit count | Used only to limit how many reports one address can send. Deleted once it is more than a day old |
| Messages you send us | Your name, email address, and what you write | When you email us or message us on social media. If you use /report on our Discord server, your report and your Discord name go to a private channel that only our organisers and moderators can read. |

Accounts and sign-in are on app.butwalhacks.com. Apart from the contact form and problem reports, the website stores nothing you type into it unless you are signed in. If you are signed in, event registrations and any testimonial you send from the website are saved in our database with your account.

### When you use an account

app.butwalhacks.com collects the following:

| What | Examples | Why |
|---|---|---|
| Account data | Name, email address and profile photo from the sign-in provider you choose; an account identifier; your role | To sign you in and control what you can access |
| Profile data | Your public handle, bio, skills, school or college, social links, projects, and a profile banner picture if you upload one (stored by Cloudinary, outside Nepal). A public profile also shows the events you took part in, your teams, prizes, certificates and your approved photos | To show the public profile you choose to publish |
| Participation data | Event registrations, teams, check-in status, certificates and trust markers | To run events and issue credentials |
| Consent records | Which rules you accepted at registration (Code of Conduct, Hackathon Rules, Privacy Policy), the version, the time, and whether you opted in to emails | To show which rules you agreed to |
| Reports | A conduct or cheating report you file. You can file it anonymously | To handle the concern |
| Event safety data, **only for in-person events** | An emergency contact and support needs, given by you or your guardian | To keep you safe at the event. Destroyed within 30 days of the event ending |
| Technical and security data | IP address, request logs, error reports | Security, abuse prevention and fixing faults |
| Analytics linked to your account, **only if you accepted analytics** | Your account identifier, name and email address, attached to your PostHog analytics so we can see which features members use | Improving the app |

If you connect Google Calendar, we store encrypted access keys and a record of the Butwal Hacks events we added, and use them only to add and update those events in your calendar. You can disconnect at any time, which deletes the keys. The record and the events already added stay until you ask us to delete the record or delete the events yourself. Butwal Hacks' use of information received from Google APIs follows the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.

### Information we do not want

Please do not send us government ID numbers, health records, or information about caste, ethnicity, religion, political views or sexual orientation. We do not ask for them. If you put any of this in a public profile, you can remove it at any time.

## Cookies and similar technologies

We use as few as possible, and none for advertising. Analytics cookies are set only after you agree. The [Cookie Notice](COOKIE_POLICY.md) lists every cookie and browser-storage key and explains how to change your choice.

## How we use your personal information

| Purpose | Information used | Legal basis |
|---|---|---|
| Delivering the website and keeping it secure | Technical data | Legitimate interests: running a safe, working website |
| Understanding how the website is used, in aggregate, so we can improve it | Analytics data | Consent, given on the cookie banner. You can withdraw it at any time |
| Replying to messages | Contact details and your message | Legitimate interests: answering you. For a request about your data, compliance with law |
| Running accounts, events, teams and credentials | Account, profile and participation data | Performing our agreement with you (the [Terms of Use](TERMS_OF_SERVICE.md)) |
| Processing data about members under 18 | The data above | The consent of a parent or guardian |
| Sending event updates and optional news | Email address | Event updates are part of running the event. Optional news needs your opt-in, and you can unsubscribe at any time |
| Handling conduct and cheating reports | Reports and related records | Legitimate interests: keeping our events safe and fair |
| Keeping people safe at an in-person event | Event safety data | Consent, or vital interests in an emergency |
| Meeting legal obligations and answering lawful requests from authorities | Whatever the request lawfully covers | Compliance with law |

We do not use automated decision-making that has legal or similarly significant effects on you. A person reviews role approvals and conduct decisions.

## How we share your personal information

**We do not sell, rent or trade personal data, and sponsors never receive it.**

### Service providers on the website today

| Provider | What they process | Where |
|---|---|---|
| **Cloudflare** (Cloudflare Pages) | Hosts the website. Processes every request, including your IP address, for delivery and security | Global network |
| **PostHog**, only if you accept analytics | Analytics data | European Union (eu.posthog.com) |
| **Supabase** | Runs the contact form and problem reports (Edge Functions) and holds the hashed-IP rate-limit counter | United States |
| **Resend** | Delivers contact form messages to us by email, sent from mail.butwalhacks.com, and problem and crash reports to Slack when Slack's direct link fails | United States |
| **Slack** | Receives a copy of each contact form message, and each problem and crash report, so the team sees it quickly | United States |
| **Cloudinary** and other image hosts | Some images on the site load from Cloudinary or another image host, which receives your IP address and browser details when your browser fetches the image | United States / global |
| **Vercel** | Hosts app.butwalhacks.com. Website features such as search, the assistant, live statistics, some homepage text, and gallery filters and extra photos call it from your browser, so it receives the request and your IP address | United States / global |

### Additional providers when you use the app

| Provider | What they process | Where |
|---|---|---|
| **Auth0** | Sign-in and your identity profile | United States / EU |
| **Supabase** | Our database: profiles, events, teams, registrations, consent records | United States |
| **Cloudinary** | Images and video you upload | United States / EU |
| **Resend** | Your email address and the emails we send you | United States |
| **Groq** | Questions you type into the AI assistant, plus excerpts of our own public content. If you use the button that writes your profile summary, your name, bio, skills, GitHub username, achievements and projects are sent to Groq to write it. | United States |
| **Google (Gemini)**, if enabled | The text of an assistant question, to find the most relevant pages on our site | United States |
| **Sentry** | Error reports and sampled session replays, with all text masked | European Union (Germany) |
| **Upstash** | Your IP address, or your account identifier for actions counted by account, with a count of your recent requests, to limit repeated requests. Deleted automatically within about two minutes of your last request | United States |
| **Google**, only if you connect it | Calendar access tokens and the events we add to your calendar | United States |
| **Open Collective** | Sponsorship and bounty payout records | United States |
| **Slack** and **Discord** | Notifications to our team about activity, such as a newly published event or post, which can include a member's name | United States |

### Other people we share with

- **Event organisers** get the attendee list for the event you registered for: your name, email address, school, role and check-in status. They do not see your email opt-in or any report filed about their event.
- **The public.** A profile, project or post you choose to publish is visible to everyone and may appear in search engines.
- **Professional advisers**, such as lawyers, where we need advice.
- **Authorities**, where Nepali law requires it or to protect someone's safety. We will tell you unless the law forbids it.
- **A successor organisation.** If Butwal Hacks becomes a registered legal entity, your data moves to that entity. We will tell you before that happens.

## International data transfers

We are based in Nepal. Most of our providers are in the United States or operate global networks, so **your data is processed outside Nepal**, and outside Europe if you live there.

Some of these countries do not have data-protection laws that Nepal or the EU recognise as equivalent. Where a provider offers standard contractual clauses or a similar safeguard, we rely on it. We have not yet completed written transfer agreements with every provider. That work is tracked in [COMPLIANCE_GAPS.md](COMPLIANCE_GAPS.md). To ask which safeguard covers a particular provider, email tech@butwalhacks.com.

## How long we keep information

| Information | How long |
|---|---|
| Analytics data | 12 months |
| Hosting request logs | Cloudflare's default retention |
| Emails you send us | 24 months |
| Contact form messages | 24 months |
| Problem and crash reports | 24 months |
| Hashed IP address from the contact form and reports | Deleted once more than a day old (removed the next time anyone uses either) |
| IP address or account identifier counted to limit repeated requests | Deleted automatically within about two minutes of your last request. Older counts, made before 27 December 2026, are still stored with Upstash and have not been deleted yet |
| Event registrations | 24 months after the event |

**For the app**, we intend to keep:

| Information | How long |
|---|---|
| Account and profile data | Until you delete your account |
| Consent records | As long as the registration exists. They are never edited after they are written |
| Conduct reports and their outcomes | 24 months after the matter closes |
| In-person event safety data | Deleted within 30 days of the event |
| Security logs | 90 days |

Nothing yet deletes app data automatically, so until we build that, we delete data when you ask. When we no longer need information, we delete or anonymise it.

## Your rights and choices

You can ask us to:

- **access** the personal data we hold about you and get a copy
- **correct** data that is wrong or incomplete
- **delete** your data
- **restrict** how we use it, or **object** to a use based on our legitimate interests
- **transfer** a copy to you or to another organisation in a machine-readable format
- **withdraw consent** at any time. This does not affect anything we did before you withdrew it

**How to ask.** Email **tech@butwalhacks.com**. Tell us what you want and give us enough detail to find your data. We may ask you to confirm your identity. A parent or guardian can make a request for a child. We will reply within 30 days. [DATA_SUBJECT_RIGHTS.md](DATA_SUBJECT_RIGHTS.md) describes the process in full.

**Other choices**

- **Analytics.** Press "Deny" on the cookie banner, or change your choice later on the [Cookie Notice](COOKIE_POLICY.md) page. Blocking cookies in your browser also works.
- **Emails.** Use the unsubscribe link in any non-essential email, or email us.
- **Do Not Track.** Browsers do not handle Do Not Track signals consistently, so we do not respond to them. We ask for your consent to analytics instead.
- **Declining to give information.** You can use the public website without giving us anything. For events, some details are needed to register.

**Complaints.** If you are unhappy with how we handle your data, please tell us first at tech@butwalhacks.com so we can try to fix it. In Nepal, you can also take a complaint to the competent authorities under the Individual Privacy Act, 2075. In the EEA you can complain to your local data protection authority (the list is at https://www.edpb.europa.eu/about-edpb/about-edpb/members_en). In the UK you can complain to the Information Commissioner's Office (https://ico.org.uk, +44 303 123 1113).

## Children and young people

Many Butwal Hacks members are school and college students, and some are under 18.

- **The public website** collects no personal data from visitors apart from the technical data every website receives, analytics only with consent, and what you send through the contact form or a problem report. We ask anyone under 18 to involve a parent or guardian before accepting analytics, using the contact form or giving an email address in a report.
- **Participants must be 13 or older.** Anyone under 18 needs a parent's or guardian's approval to take part and to have an account.
- **Ages 13 to 15:** a signed parent or guardian consent form.
- **Ages 16 and 17:** approval from a parent or guardian by phone call or message. No form is needed.
- **18 and over:** no guardian consent is needed.
- **Eligibility.** Participants, and for minors their parents or guardians, are responsible for confirming that they meet each event's eligibility rules. We rely on the information they give us.
- **We do not knowingly collect personal data from children under 13.** If you think a child under 13, or a minor without guardian consent, has given us personal data, email tech@butwalhacks.com and we will delete it.
- A guardian can withdraw consent for a minor at any time. We will then stop the processing and delete the data within 15 days.
- We never use a minor's data for advertising, and we never ask a child for more data than an activity needs.

**What we cannot do yet.** The app does not yet record age or date of birth, so it cannot automatically check guardian consent. Until it can, we ask guardians to review this policy and consent before a minor signs up. This is our top priority in [COMPLIANCE_GAPS.md](COMPLIANCE_GAPS.md). See also the [Participant and Guardian Terms](PARTICIPANT_AND_GUARDIAN_TERMS.md) and the [Safeguarding Policy](SAFEGUARDING_POLICY.md).

## Security

We use technical and organisational safeguards to protect personal data. They include HTTPS everywhere, a strict Content Security Policy, access controls in which privileged roles need a verified organisational email address, server-side validation of every input, rate limiting, and automated dependency and secret scanning.

No system is completely secure. If a breach affects your personal data, we will tell you and, where the law requires it, the relevant authority. To report a security vulnerability, email **tech@butwalhacks.com** or see our [security policy](https://github.com/Prarambha369/Butwal-Hacks/blob/main/.github/SECURITY.md).

## Other sites and services

Our website links to sites we do not run, such as event registration pages run by partner organisations (for example, CyberUtsav registration at registration.cyberutsav.com), GitHub, and social media. What you give to those sites is covered by their privacy policies, not this one.

## Changes to this policy

We will update this policy when our practices change. We will change the "Last updated" date above and keep every version in our public repository history. For a material change, we will post a notice on the website and, where we have your email address, tell you by email before the change takes effect. If a change reduces your rights, we will ask for your consent again.

## How to contact us

- **Privacy and data requests:** tech@butwalhacks.com
- **General questions:** contact@butwalhacks.com
- **Phone:** +977 976-8841245
- **Office:** Shankarnagar-2, Tilottama, Rupandehi, Lumbini Province, Nepal

## See also

- [Cookie Notice](COOKIE_POLICY.md) — every cookie and storage key we use
- [Terms of Use](TERMS_OF_SERVICE.md) — the rules for using our website and services
- [Code of Conduct](../.github/CODE_OF_CONDUCT.md) — community standards
- [Registration Notices](REGISTRATION_NOTICES.md) — the consent text shown at registration
- [Participant and Guardian Terms](PARTICIPANT_AND_GUARDIAN_TERMS.md) — consent for members under 18
- [Data Subject Rights](DATA_SUBJECT_RIGHTS.md) — how we handle rights requests
