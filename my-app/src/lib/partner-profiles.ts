/**
 * Editorial profile for every Butwal Hacks partner: the content behind
 * /partners/[slug].
 *
 * Two lists meet here. The `partners` table (maintainer dashboard) decides who
 * appears in the "Supported by" list on /partners and the homepage strip; a
 * card links to its profile when this registry has an entry for the card's
 * hostname (the same matching rule as lib/partner-logos.ts). The HackDay
 * Butwal sponsors, copied from the event's own site (repo Prarambha369/hackday,
 * src/data/sponsors.ts), are listed on /partners from this registry by tier,
 * and on the HackDay event page.
 *
 * Facts only. Every claim is backed by this repository (lib/content.ts, the
 * event share banners, lib/ai/org-knowledge.ts, policies/), by the HackDay repo
 * (sponsors.ts, prizes.ts, judging.ts, event.ts), or by the owner's notes.
 * What we cannot verify is a short neutral sentence plus a `todo` entry and a
 * `TODO(owner)` comment, so the owner can supply the detail. Never fill a gap
 * with an amount, venue, prize, URL or quote nobody confirmed. `todo` is never
 * rendered.
 */
import { partnerHost, type PartnerLogo } from "@/lib/partner-logos";

export type ContributionType =
  | "funding"
  | "fiscal-sponsorship"
  | "venue"
  | "prizes"
  | "swag"
  | "mentors"
  | "judges"
  | "platform"
  | "event-programme"
  | "policies"
  | "outreach"
  | "organising";

export const CONTRIBUTION_LABELS: Record<ContributionType, string> = {
  funding: "Funding",
  "fiscal-sponsorship": "Fiscal sponsorship",
  venue: "Venue",
  prizes: "Prizes",
  swag: "Swag",
  mentors: "Mentors",
  judges: "Judges",
  platform: "Platform",
  "event-programme": "Event programme",
  policies: "Event policies",
  outreach: "Outreach",
  organising: "Co-organising",
};

/**
 * `supporter` backs Butwal Hacks. `collaborator` is an organisation we worked
 * alongside on its own event; it did not fund or sponsor Butwal Hacks, and the
 * page must not suggest it did.
 */
export type PartnerRelationship = "supporter" | "collaborator";

/** HackDay Butwal sponsor tiers, largest first, as on hackday.butwalhacks.com. */
export type SponsorTier = "main" | "title" | "gold" | "silver" | "bronze" | "partner" | "community" | "prize";

export const SPONSOR_TIERS: readonly { id: SponsorTier; label: string }[] = [
  { id: "main", label: "Main Event Partners" },
  { id: "title", label: "Title Sponsor" },
  { id: "gold", label: "Gold Sponsor" },
  { id: "silver", label: "Silver Sponsor" },
  { id: "bronze", label: "Bronze Sponsor" },
  { id: "partner", label: "Partners" },
  { id: "community", label: "Community Partners" },
  // Not a tier on the HackDay site: organisations that only supplied prizes
  // (prizes.ts) and are not in its sponsor list.
  { id: "prize", label: "Prize Partners" },
];

export interface PartnerContribution {
  /** Our event page slug (/events/<slug>), when the work was for one of ours. */
  eventSlug?: string;
  /** Event name as shown on the page. */
  event: string;
  /** Plain date label, e.g. "October 10–12, 2025". Omitted when unknown. */
  when?: string;
  /** Title the event credited them with, e.g. "Venue Partner". */
  role?: string;
  /** Sponsor tier at that event, when the event had tiers. */
  tier?: SponsorTier;
  /** What the partner did for that event, in specific terms. */
  detail: string;
}

export interface PartnerProfile {
  slug: string;
  /** Display name; matches the `partners.name` row where there is one. */
  name: string;
  /** Hostname matched against `partners.href`. Absent when not in that table. */
  host?: string;
  /** Outbound link (followed, so the partner gets a real backlink). Absent until confirmed. */
  url?: string;
  /** Logo when lib/partner-logos.ts has no entry for `url`. */
  logo?: PartnerLogo;
  relationship: PartnerRelationship;
  /** One line under the name: what they enabled. */
  summary: string;
  /** Who the partner is, in their own public terms. Absent when unconfirmed. */
  about?: string;
  /** Specific contributions, per event where we know the event. */
  contributions: PartnerContribution[];
  /** Why it matters for students and the community in Lumbini. */
  whyItMatters: string;
  types: ContributionType[];
  /** Years of the relationship we can verify. */
  years: number[];
  /** Unique meta description (under ~160 characters). */
  metaDescription: string;
  /** Facts the owner still needs to supply. Not rendered. */
  todo: string[];
}

const HACKDAY = { eventSlug: "hackday-butwal", event: "HackDay Butwal", when: "January 17, 2026" } as const;

/** HackDay facts from the event site (event.ts, prizes.ts): shared context for its sponsors. */
const HACKDAY_IMPACT =
  "HackDay Butwal was free for everyone who took part. In one 10-hour day at Lumbini World School in Tilottama, beginner teams built and submitted 16 projects.";

/** Square raster logo copied from the HackDay site, resized to 256 px WebP. */
function hackdayLogo(file: string): PartnerLogo {
  return { light: `/partners/${file}.webp`, width: 256, height: 256, plate: true };
}

/**
 * Profile for a HackDay sponsor we only know by name and credited role. The
 * page states the role the event gave them, and nothing more, until the owner
 * confirms what they provided.
 */
function hackdaySponsor(p: {
  slug: string;
  name: string;
  role: string;
  tier: SponsorTier;
  /** HackDay raster file name, or an official vector logo. */
  logo: string | PartnerLogo;
  detail?: string;
  about?: string;
  url?: string;
  types?: ContributionType[];
  /** What they did for events other than HackDay. */
  otherContributions?: PartnerContribution[];
  years?: number[];
  todo: string[];
}): PartnerProfile {
  return {
    slug: p.slug,
    name: p.name,
    url: p.url,
    logo: typeof p.logo === "string" ? hackdayLogo(p.logo) : p.logo,
    relationship: "supporter",
    summary: `${p.role} of HackDay Butwal, the free one-day hackathon Butwal Hacks ran in January 2026.`,
    about: p.about,
    contributions: [
      {
        ...HACKDAY,
        role: p.role,
        tier: p.tier,
        detail: p.detail ?? `${p.name} supported HackDay Butwal as its ${p.role}.`,
      },
      ...(p.otherContributions ?? []),
    ],
    whyItMatters: `${HACKDAY_IMPACT} Support from ${p.name} helped make that day possible for students in Rupandehi.`,
    types: p.types ?? [],
    years: p.years ?? [2026],
    metaDescription: `${p.name} was ${p.role} of HackDay Butwal, the free beginner hackathon Butwal Hacks ran in Tilottama, Nepal, in January 2026.`,
    todo: p.todo,
  };
}

export const PARTNER_PROFILES: readonly PartnerProfile[] = [
  // ─── The "Supported by" list (partners table) ─────────────────────────
  {
    slug: "hack-foundation",
    name: "Hack Foundation",
    host: "the.hackfoundation.org",
    url: "https://the.hackfoundation.org/",
    relationship: "supporter",
    summary:
      "The nonprofit behind Hack Club, whose Daydream game jam programme made Daydream Butwal, our first event, possible.",
    about:
      "The Hack Foundation is the nonprofit behind Hack Club, a global network of teenagers who learn to code by building things together. Hack Club runs programmes such as Daydream, a game jam for high schoolers, and makes tools such as Sprig, a small game console that beginners program themselves.",
    contributions: [
      {
        eventSlug: "daydream-butwal",
        event: "Daydream Butwal",
        when: "October 10–12, 2025",
        detail:
          "Daydream Butwal was a Hack Club Daydream event: a game jam for high schoolers, run in partnership with Hack Club. Workshops on Hack Club's Slack, alongside our in-person sessions, took first-time hackers from building on Sprig to demo day.",
      },
    ],
    whyItMatters:
      "Daydream Butwal was the first event Butwal Hacks ever ran. Being part of Hack Club's programme gave high schoolers in Butwal the same format, tools and online community that teenagers use at Daydream jams elsewhere, with no experience required, and it gave our student organisers a proven playbook for their first event.",
    types: ["event-programme", "platform"],
    years: [2025],
    metaDescription:
      "How The Hack Foundation and Hack Club helped Butwal Hacks run Daydream Butwal, a free game jam for high schoolers in Butwal, Nepal.",
    // TODO(owner): any grant, fiscal sponsorship (HCB) or swag for Daydream Butwal?
    todo: [
      "Hack Foundation: confirm any grant, fiscal sponsorship (HCB), swag or other support beyond the Daydream programme (amounts only if you want them public).",
    ],
  },
  {
    slug: "github-education",
    name: "GitHub Education",
    host: "education.github.com",
    url: "https://education.github.com/",
    relationship: "supporter",
    summary: "GitHub's programme for students and teachers, and the Education Partner of HackDay Butwal.",
    about:
      "GitHub Education helps students and teachers learn and teach with the tools developers use at work, including the GitHub Student Developer Pack.",
    contributions: [
      {
        ...HACKDAY,
        role: "Education Partner",
        tier: "partner",
        // TODO(owner): what GitHub Education provided at HackDay.
        detail: "GitHub Education supported HackDay Butwal as its Education Partner.",
      },
    ],
    whyItMatters: `${HACKDAY_IMPACT} Butwal Hacks is open source, and every event ends with a project participants can show; GitHub Education's support connects students in Lumbini with the tools they use to share that work.`,
    types: [],
    years: [2026],
    metaDescription:
      "GitHub Education was Education Partner of HackDay Butwal, a free beginner hackathon run by Butwal Hacks in Lumbini Province, Nepal.",
    todo: ["GitHub Education: what they provided at HackDay (e.g. Student Developer Pack access, prizes, swag)."],
  },
  {
    slug: "major-league-hacking",
    name: "Major League Hacking",
    host: "mlh.com",
    url: "https://mlh.com/",
    relationship: "supporter",
    summary:
      "The student hackathon league behind HackDay Butwal, an official MLH event, and whose public policies shape how we run every event.",
    about:
      "Major League Hacking (MLH) is the official student hackathon league. It supports student-run hackathons around the world and publishes open, reusable policies for running safe and fair events.",
    contributions: [
      {
        ...HACKDAY,
        role: "Main Event Partner",
        tier: "main",
        detail:
          "HackDay Butwal was an official MLH Member Event in the 2026 season, listed on MLH's events page. It was a free, beginner-friendly, single-day hackathon where teams of two or three spent 10 to 11 hours turning ideas into working projects, with workshops and mentors, following MLH's code of conduct.",
      },
      {
        event: "Every Butwal Hacks event",
        detail:
          "Our Community Values and our Cheating Response Guide are adapted, with attribution, from MLH's public policies, so participants get the standard of fairness and care that MLH sets for student hackathons.",
      },
    ],
    whyItMatters: `${HACKDAY_IMPACT} It was our second event and our first as part of a global league, so beginners in Butwal took part in a hackathon run to an international standard without leaving the city.`,
    types: ["event-programme", "policies"],
    years: [2026],
    metaDescription:
      "How Major League Hacking helped Butwal Hacks run HackDay Butwal, a free MLH Member Event for beginners in Nepal, and shaped our event policies.",
    // TODO(owner): anything MLH supplied beyond Member Event status?
    todo: [
      "Major League Hacking: confirm what came with Member Event status for HackDay (e.g. swag, prizes, an MLH coach), if you want it listed.",
    ],
  },
  {
    slug: "jukebox",
    name: "Jukebox",
    host: "jukeboxprint.com",
    url: "https://www.jukeboxprint.com/",
    relationship: "supporter",
    summary: "Custom print company and a supporter of Butwal Hacks.",
    about: "Jukebox is a custom printing company that makes stickers, business cards and other printed products.",
    contributions: [
      {
        event: "Butwal Hacks",
        // TODO(owner): what Jukebox provided (e.g. printed stickers) and for which event.
        detail: "Jukebox supports Butwal Hacks. We will publish the specifics of that support here.",
      },
    ],
    whyItMatters:
      "Butwal Hacks events are free for participants, so every contribution from a supporter goes straight into the experience students take home.",
    types: [],
    years: [],
    metaDescription:
      "Jukebox, the custom print company, supports Butwal Hacks, the free, student-run hackathon community in Butwal, Lumbini Province, Nepal.",
    todo: ["Jukebox: what they provided (e.g. stickers or other printing), for which event(s), and the year."],
  },
  {
    slug: "lumbini-province-police",
    name: "Lumbini Province Police",
    host: "lumbini.nepalpolice.gov.np",
    url: "https://lumbini.nepalpolice.gov.np/",
    relationship: "collaborator",
    summary:
      "Butwal Hacks organisers served on the core organising team of Lumbini Province Police's Hack4Safety.",
    about:
      "Lumbini Province Police is the provincial office of Nepal Police for Lumbini Province. Hack4Safety is a hackathon run by the Lumbini Province Police, organised with people from several groups.",
    contributions: [
      {
        event: "Hack4Safety",
        // TODO(owner): Hack4Safety dates and a public link, if there is one.
        detail:
          "The Lumbini Province Police invited two Butwal Hacks organisers, Prarambha Bashyal and Rabin Chudali, to join the core organising team of Hack4Safety. They organised it alongside the police and organisers from several other groups. Hack4Safety is the police's own event, not a Butwal Hacks event.",
      },
    ],
    whyItMatters:
      "Working on Hack4Safety let our organisers bring what they learned running student hackathons in Butwal to a public-safety event in Lumbini Province, and brought more people in the province into contact with hackathons as a way to work on local problems.",
    types: ["organising"],
    years: [],
    metaDescription:
      "Butwal Hacks organisers served on the core organising team of Hack4Safety, a hackathon run by Lumbini Province Police. A collaboration, not a sponsorship.",
    todo: ["Lumbini Province Police: Hack4Safety dates (the year at least) and a public link to the event or its announcement."],
  },
  {
    slug: "tilottama-municipality",
    name: "Tilottama Municipality",
    host: "tilottamamun.gov.np",
    url: "https://tilottamamun.gov.np/",
    relationship: "supporter",
    summary: "The municipality in Rupandehi where HackDay Butwal was held, credited as the event's Government Patron.",
    about: "Tilottama Municipality is a municipality in Rupandehi District, Lumbini Province, bordering Butwal.",
    contributions: [
      {
        ...HACKDAY,
        role: "Government Patron",
        tier: "partner",
        // TODO(owner): what the patronage involved (letter of support, funding, permissions).
        detail:
          "HackDay Butwal was held at Lumbini World School in Tilottama, and the event credited Tilottama Municipality as its Government Patron.",
      },
    ],
    whyItMatters: `${HACKDAY_IMPACT} Many of the students who come to Butwal Hacks events live in and around Rupandehi, and local government support helps keep those events free and close to home.`,
    types: [],
    years: [2026],
    metaDescription:
      "Tilottama Municipality was Government Patron of HackDay Butwal, a free beginner hackathon run by Butwal Hacks in Tilottama, Rupandehi, Nepal.",
    todo: ["Tilottama Municipality: what the Government Patron role involved at HackDay (e.g. letter of support, funding, permissions)."],
  },
  {
    slug: "lumbini-lions",
    name: "Lumbini Lions",
    host: "lumbinilions.com.np",
    url: "https://www.lumbinilions.com.np/",
    relationship: "supporter",
    summary: "The Sports Partner of HackDay Butwal and a Lumbini Province supporter of Butwal Hacks.",
    // TODO(owner): one sentence on who Lumbini Lions are, in their own terms.
    contributions: [
      {
        ...HACKDAY,
        role: "Sports Partner",
        tier: "community",
        // TODO(owner): what Lumbini Lions provided at HackDay.
        detail: "Lumbini Lions supported HackDay Butwal as its Sports Partner.",
      },
    ],
    whyItMatters: `${HACKDAY_IMPACT} Support from organisations based in Lumbini Province keeps Butwal Hacks rooted in the community it serves.`,
    types: [],
    years: [2026],
    metaDescription:
      "Lumbini Lions was Sports Partner of HackDay Butwal, a free beginner hackathon run by Butwal Hacks in Lumbini Province, Nepal.",
    todo: ["Lumbini Lions: who they are (one line, in their own terms) and what they provided at HackDay."],
  },

  // ─── HackDay Butwal sponsors (hackday repo, src/data/sponsors.ts) ─────
  {
    slug: "google-gemini",
    name: "Google Gemini",
    url: "https://gemini.google.com/",
    logo: { light: "/partners/google-gemini.svg", dark: "/partners/google-gemini-dark.svg", width: 288, height: 65, wordmark: true },
    relationship: "supporter",
    summary:
      "Main Event Partner of HackDay Butwal: teams built with the Gemini API and competed for a Best Use of Gemini API prize.",
    about: "Gemini is Google's family of AI models, available to developers through the Gemini API.",
    contributions: [
      {
        ...HACKDAY,
        role: "Main Event Partner",
        tier: "main",
        detail:
          "Google Gemini sponsored HackDay Butwal as part of its Hack Days. Teams built their projects with the Gemini API, and the Best Use of Gemini API prize, Google swag, went to the team behind Pet Care.",
      },
    ],
    whyItMatters: `${HACKDAY_IMPACT} Building with the Gemini API gave those teams hands-on experience with a modern AI model, with mentors in the room.`,
    types: ["event-programme", "platform", "prizes"],
    years: [2026],
    metaDescription:
      "How Google Gemini helped Butwal Hacks run HackDay Butwal: beginner teams in Nepal built with the Gemini API and competed for a Best Use of Gemini prize.",
    // TODO(owner): anything else Gemini provided (API credits, funding)?
    todo: ["Google Gemini: anything provided beyond the Hack Days programme and the Best Use of Gemini API swag (e.g. API credits, funding)."],
  },
  {
    slug: "elevenlabs",
    name: "ElevenLabs",
    url: "https://elevenlabs.io/",
    logo: { light: "/partners/elevenlabs-black.svg", dark: "/partners/elevenlabs-white.svg", width: 694, height: 90, wordmark: true },
    relationship: "supporter",
    summary:
      "Prize partner of HackDay Butwal: every participating team got ElevenLabs access, and the winners got longer plans.",
    about: "ElevenLabs is an AI audio company whose platform turns text into lifelike speech and powers voice agents.",
    contributions: [
      {
        ...HACKDAY,
        role: "Prize Partner",
        tier: "prize",
        detail:
          "ElevenLabs supplied prizes for HackDay Butwal. Every participating team received 3 months of the ElevenLabs Creator tier. The 1st-prize team (Swasthya Sathi) also got 3 months of ElevenLabs Pro for every team member, and the Best Project Built with ElevenLabs prize, 6 months of the Scale tier for each team member, went to civic sewa.",
      },
    ],
    whyItMatters: `${HACKDAY_IMPACT} ElevenLabs' prizes meant every team left with time on a professional voice AI platform to keep building after the event.`,
    types: ["prizes", "platform"],
    years: [2026],
    metaDescription:
      "ElevenLabs was a prize partner of HackDay Butwal: every team got ElevenLabs Creator access, and winners got Pro and Scale plans.",
    // TODO(owner): anything beyond the prizes listed on the HackDay site?
    todo: ["ElevenLabs: confirm whether anything beyond the HackDay prize plans was provided (e.g. a workshop or API credits)."],
  },
  hackdaySponsor({
    slug: "ican-education-services",
    name: "iCAN Education Services",
    role: "Title Sponsor",
    tier: "title",
    logo: "ican-education",
    detail:
      "iCAN Education Services was the Title Sponsor of HackDay Butwal, and Vishal Shrestha of iCAN Education Services served on the judging panel.",
    types: ["judges"],
    // TODO(owner): website, one-line description, and what the title sponsorship covered.
    todo: ["iCAN Education Services: website URL, one-line description, and what the title sponsorship covered."],
  }),
  hackdaySponsor({
    slug: "al-qayyoom-biryani",
    name: "Al Qayyoom Biryani",
    role: "Gold Sponsor",
    tier: "gold",
    logo: "al-qayyoom-biryani",
    // TODO(owner): website, one-line description, and what the sponsorship covered.
    todo: ["Al Qayyoom Biryani: website URL, one-line description, and what the Gold sponsorship covered."],
  }),
  hackdaySponsor({
    slug: "al-habibi",
    name: "Al-Habibi",
    role: "Silver Sponsor",
    tier: "silver",
    logo: "al-habibi",
    // TODO(owner): website, one-line description, and what the sponsorship covered.
    todo: ["Al-Habibi: website URL, one-line description, and what the Silver sponsorship covered."],
  }),
  hackdaySponsor({
    slug: "singapore-beverages-nepal",
    name: "Singapore Beverages Nepal",
    role: "Bronze Sponsor",
    tier: "bronze",
    logo: "singapore-beverages",
    // TODO(owner): website, one-line description, and what the sponsorship covered.
    todo: ["Singapore Beverages Nepal: website URL, one-line description, and what the Bronze sponsorship covered."],
  }),
  hackdaySponsor({
    slug: "lumbini-world-school",
    name: "Lumbini World School",
    role: "Venue Partner",
    tier: "partner",
    logo: "lumbini-world-school",
    about: "Lumbini World School is a school in Tilottama, Rupandehi District.",
    detail: "Lumbini World School hosted HackDay Butwal: the whole 10-hour event took place on its campus in Tilottama.",
    types: ["venue"],
    otherContributions: [
      {
        // No eventSlug: that would list the school under "Sponsors and partners" on the event page.
        event: "CyberUtsav Lumbini",
        when: "January 15–17, 2027",
        role: "Venue",
        detail: "Lumbini World School is the venue for CyberUtsav Lumbini, the free three-day student hackathon Butwal Hacks co-organises.",
      },
    ],
    years: [2026, 2027],
    // TODO(owner): website URL.
    todo: ["Lumbini World School: website URL."],
  }),
  hackdaySponsor({
    slug: "notion",
    name: "Notion",
    role: "Work Space Partner",
    tier: "partner",
    // Notion's own logo kit (notion-logos-2024.zip): main lockup on light, its
    // official Mono White lockup on dark. Never an inverted copy (their rules forbid it).
    logo: { light: "/partners/notion.svg", dark: "/partners/notion-white.svg", width: 1216, height: 350, wordmark: true },
    url: "https://www.notion.com/",
    about: "Notion is a connected workspace for notes, documents and projects.",
    // TODO(owner): what Notion provided (e.g. Notion plans for teams).
    todo: ["Notion: what they provided as Work Space Partner (e.g. Notion plans for participants or organisers)."],
  }),
  hackdaySponsor({
    slug: "gen-xyz",
    name: "gen.xyz",
    role: "Domain Partner",
    tier: "partner",
    logo: "xyz",
    url: "https://gen.xyz/",
    about: "gen.xyz is the official home of the .xyz domain extension.",
    detail:
      "Every participating team at HackDay Butwal received a .xyz domain (up to $10) from gen.xyz, the event's Domain Partner, to put their project on the web.",
    types: ["platform"],
    todo: [],
  }),
  hackdaySponsor({
    slug: "friends-cinemas",
    name: "Friends Cinemas",
    role: "Theater Partner",
    tier: "partner",
    logo: "friends-cinemas",
    // TODO(owner): website, one-line description, and what they provided.
    todo: ["Friends Cinemas: website URL, one-line description, and what they provided as Theater Partner."],
  }),
  hackdaySponsor({
    slug: "nayan-eye-care-center",
    name: "Nayan Eye Care Center",
    role: "EyeCare Partner",
    tier: "partner",
    logo: "nayan-eye-care",
    // TODO(owner): website, one-line description, and what they provided.
    todo: ["Nayan Eye Care Center: website URL, one-line description, and what they provided as EyeCare Partner."],
  }),
  hackdaySponsor({
    slug: "bhoj-deals",
    name: "Bhoj Deals",
    role: "Delivery Partner",
    tier: "partner",
    logo: "bhoj-deals",
    // TODO(owner): website, one-line description, and what they provided.
    todo: ["Bhoj Deals: website URL, one-line description, and what they provided as Delivery Partner."],
  }),
  hackdaySponsor({
    slug: "36-riverside",
    name: "36 Riverside",
    role: "After-party Partner",
    tier: "partner",
    logo: "36-riverside",
    detail: "36 Riverside hosted the HackDay Butwal after-party.",
    types: ["venue"],
    // TODO(owner): website and one-line description.
    todo: ["36 Riverside: website URL and one-line description."],
  }),
  hackdaySponsor({
    slug: "gdg-kathmandu",
    name: "Google Developer Groups Kathmandu",
    role: "Outreach Partner",
    tier: "community",
    // Chapter lockup: the official GDG bracket mark (from Google's GDG lockup on
    // gdg.community.dev, unchanged) plus "GDG Kathmandu" outlined in DM Sans,
    // the site font, at the official lockup's cap height, baseline and spacing.
    logo: { light: "/partners/gdg-black.svg", dark: "/partners/gdg-white.svg", width: 2486, height: 300, wordmark: true },
    about: "Google Developer Groups Kathmandu is the Kathmandu chapter of Google Developer Groups, a community of developers who meet to learn and build together.",
    detail: "Google Developer Groups Kathmandu supported HackDay Butwal as its Outreach Partner.",
    types: ["outreach"],
    // TODO(owner): community page URL, and how they helped with outreach.
    todo: ["Google Developer Groups Kathmandu: community page URL, and what the outreach involved."],
  }),
  hackdaySponsor({
    slug: "csit-association-of-nepal-rupandehi",
    name: "CSIT Association of Nepal, Rupandehi",
    role: "Community Partner",
    tier: "community",
    logo: "csit-rupandehi",
    detail:
      "The CSIT Association of Nepal, Rupandehi was a Community Partner of HackDay Butwal, and Madhav Poudel of the association served on the judging panel.",
    types: ["judges"],
    // TODO(owner): website or page URL and one-line description.
    todo: ["CSIT Association of Nepal, Rupandehi: website or social page URL, and one-line description."],
  }),
  hackdaySponsor({
    slug: "csit-association-of-bmc",
    name: "CSIT Association of BMC",
    role: "Community Partner",
    tier: "community",
    logo: "csit-bmc",
    // TODO(owner): website or page URL, what BMC stands for, and what they provided.
    todo: ["CSIT Association of BMC: website or social page URL, the full college name, and what they provided."],
  }),
];

export function getPartnerProfile(slug: string): PartnerProfile | undefined {
  return PARTNER_PROFILES.find((p) => p.slug === slug);
}

/** Profile for a `partners.href`, matched on hostname like the logo registry. */
export function partnerProfileForHref(href: string | null | undefined): PartnerProfile | null {
  const host = partnerHost(href);
  if (!host) return null;
  return PARTNER_PROFILES.find((p) => p.host === host) ?? null;
}

/**
 * Profile for a `partners` row: by link hostname first, then by name, so rows
 * without a website (most HackDay sponsors, migration 152) still match.
 */
export function partnerProfileFor(row: { name: string; href: string | null }): PartnerProfile | null {
  const name = row.name.trim().toLowerCase();
  return partnerProfileForHref(row.href) ?? PARTNER_PROFILES.find((p) => p.name.toLowerCase() === name) ?? null;
}

export interface EventSponsor {
  profile: PartnerProfile;
  role?: string;
  tier?: SponsorTier;
}

/** Partners credited for one of our events, in tier order then registry order. */
export function partnersForEvent(eventSlug: string): EventSponsor[] {
  const order = (t?: SponsorTier) => (t ? SPONSOR_TIERS.findIndex((x) => x.id === t) : SPONSOR_TIERS.length);
  return PARTNER_PROFILES.flatMap((profile) =>
    profile.contributions
      .filter((c) => c.eventSlug === eventSlug)
      .slice(0, 1)
      .map((c) => ({ profile, role: c.role, tier: c.tier })),
  ).sort((a, b) => order(a.tier) - order(b.tier));
}

export interface WallEntry<R> {
  /** Stable key: the profile slug, else the row id. */
  key: string;
  name: string;
  /** Our page about the partner, when there is one. */
  profile: PartnerProfile | null;
  /** The `partners` table row, when the partner has one. */
  row: R | null;
}

/**
 * One entry per partner for /partners and the homepage strip. Table rows come
 * first, in the maintainers' order; a second row for the same partner (same
 * profile, or same name) is dropped. Profiles with no row are appended, so
 * every profile page stays reachable even when the table is behind.
 */
export function partnerWall<R extends { id: string; name: string; href: string | null }>(
  rows: readonly R[],
  { includeUnlisted = true }: { includeUnlisted?: boolean } = {},
): WallEntry<R>[] {
  const seen = new Set<string>();
  const out: WallEntry<R>[] = [];
  for (const row of rows) {
    const profile = partnerProfileFor(row);
    const key = profile?.slug ?? `name:${row.name.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ key: profile?.slug ?? row.id, name: profile?.name ?? row.name, profile, row });
  }
  if (includeUnlisted) {
    for (const profile of PARTNER_PROFILES) {
      if (seen.has(profile.slug)) continue;
      seen.add(profile.slug);
      out.push({ key: profile.slug, name: profile.name, profile, row: null });
    }
  }
  return out;
}
