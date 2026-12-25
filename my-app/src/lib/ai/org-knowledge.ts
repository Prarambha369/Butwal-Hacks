/**
 * Butwal Hacks knowledge for MrBallu: the one place these facts are written.
 *
 * All of it goes into every grounded prompt. It is small, and picking entries
 * by keyword missed misspellings, follow-ups and Nepali.
 *
 * This is public text. Each entry names its source: a published page, a
 * published policy, or the owner. Do not add anything without one.
 */

export const ORG_OVERVIEW = [
  "Butwal Hacks is a youth-led, student-run technology initiative based in Butwal, Rupandehi District, Lumbini Province, Nepal.",
  "It is a nonprofit; formal registration in Nepal is underway.",
  "It runs free hackathons, workshops, and project-based learning programmes for students. No participation fees, and no prior experience is required.",
  "Mission: give every young technologist in Nepal a way to prove what they can build: a verified identity, a portfolio they own, and a community that shows up.",
  "Students organise the events, build the projects and teach each other. There are no salaries. Money left after an event is kept as a reserve for the next one.",
  "The platform's code is open source on GitHub.",
  "Website: https://butwalhacks.com",
].join("\n");

export interface OrgDoc {
  id: string;
  source: string;
  content: string;
}

export const ORG_DOCS: readonly OrgDoc[] = [
  {
    id: "about",
    source: "/about, home FAQ, owner",
    content: [
      "Butwal Hacks is a youth-led, student-run nonprofit in Butwal, Nepal that runs free hackathons, workshops and project-based learning for students.",
      "Is it registered? Formal registration in Nepal is underway.",
    ].join("\n"),
  },
  {
    id: "founders",
    source: "/about, owner",
    content: [
      "Prarambha Bashyal founded Butwal Hacks in 2025. Rabin Chudali and Hardik Chapagain later joined as co-founders.",
    ].join("\n"),
  },
  {
    id: "history",
    source: "/about, /events, /partners/major-league-hacking",
    content: [
      "First event: Daydream Butwal, a hackathon on 10-12 October 2025 at Arambha Resort, Butwal.",
      "Then HackDay Butwal on 17 January 2026 at Lumbini World School: a free, beginner-friendly one-day hackathon and an official MLH (Major League Hacking) Member Event, with Google Gemini as main event partner. Teams submitted 16 projects.",
    ].join("\n"),
  },
  {
    id: "police",
    source: "/partners/lumbini-province-police, owner",
    content: [
      "The Lumbini Province Police personally invited Prarambha Bashyal and Rabin Chudali onto the core organising team of Hack4Safety, a police event with organisers from several groups.",
      "That invitation was to the two of them personally. Hack4Safety is the police's own event, and the police do not sponsor or partner with Butwal Hacks. The website lists them as a collaborator.",
    ].join("\n"),
  },
  {
    id: "hack-club",
    source: "owner",
    content: [
      "Hack Club Butwal was a separate club, not Butwal Hacks, and it has since disbanded.",
    ].join("\n"),
  },
  {
    id: "join",
    source: "/join",
    content: [
      "To join a hackathon: pick an upcoming event on https://butwalhacks.com/events, register through its registration link, and show up.",
      "No prior coding experience is needed; mentors are there to help with a first build.",
      "Come solo or with friends. Team rules can differ per event, so check the event page.",
      "Full guide: https://butwalhacks.com/join",
    ].join("\n"),
  },
  {
    id: "cost",
    source: "/join, /events/cyberutsav-lumbini",
    content: [
      "Butwal Hacks events are free: there is no registration fee. CyberUtsav Lumbini is also free.",
    ].join("\n"),
  },
  {
    id: "eligibility",
    source: "/policies/hackathon-rules, /events/cyberutsav-lumbini",
    content: [
      "Butwal Hacks hackathon rules: you must be at least 13, and anyone aged 13 to 17 needs a parent or guardian's consent, which the event organiser collects. Participants are mainly students, including people who graduated in the last 12 months. Organisers, volunteers, judges and sponsors may not compete.",
      "An event's own announcement can set different rules. CyberUtsav Lumbini is for high school, A-Levels students and recent graduates, in teams of 3.",
      "Rules: https://butwalhacks.com/policies/hackathon-rules",
    ].join("\n"),
  },
  {
    id: "events",
    source: "/events",
    content: [
      "Butwal Hacks runs free student hackathons, workshops and meetups in Lumbini Province.",
      "Upcoming and past events are listed at https://butwalhacks.com/events, each with its own registration link.",
    ].join("\n"),
  },
  {
    id: "cyberutsav",
    source: "/events/cyberutsav-lumbini, owner",
    content: [
      "CyberUtsav Lumbini is a free 3-day student hackathon on 15-17 January 2027 (9 AM to 6 PM Nepal time), co-hosted by Butwal Hacks. It is the Lumbini chapter of the CyberUtsav series.",
      "Venue: Lumbini World School, Tillottama-13, Madhawaliya, Butwal. Up to 150 participants, teams of 3, for high school, A-Levels students and recent graduates.",
      "Register at https://registration.cyberutsav.com/butwal. Bring your laptop, charger and basic essentials.",
      "Whether meals are provided to participants has not been announced. To check, email contact@butwalhacks.com.",
      "Format: online workshops, then the Butwal round where teams build and pitch to a jury, then the Grand Finale in Kathmandu. Tracks: Cybersecurity, AI/ML, IoT and Hardware, Web Development, Social Impact, Open Innovation.",
      "The Butwal event is a selection round: exactly 1 team, the winning team, goes to the Grand Finale in Kathmandu. Prizes are awarded at the Grand Finale, not in Butwal.",
      "Details: https://butwalhacks.com/events/cyberutsav-lumbini",
    ].join("\n"),
  },
  {
    id: "certificates",
    source: "home page, /credentials, certificate pages",
    content: [
      "Butwal Hacks issues signed certificates that anyone can check, using the verification link or ID on the certificate. They show on your public Hacker ID profile.",
      "To ask whether a particular event gives certificates, email contact@butwalhacks.com.",
      "If a certificate you expect is missing or wrong, email contact@butwalhacks.com.",
    ].join("\n"),
  },
  {
    id: "chapters",
    source: "owner",
    content: [
      "Butwal Hacks has no chapters, at any school or college, and you cannot start one.",
      "To take part, join an event: https://butwalhacks.com/events. How to join: https://butwalhacks.com/join",
    ].join("\n"),
  },
  {
    id: "support",
    source: "/partners, /support, owner",
    content: [
      "Butwal Hacks is looking for sponsors for CyberUtsav Lumbini (15-17 January 2027). Sponsors can give cash, prizes or services such as printing, internet or mentors.",
      "Butwal Hacks does not ask sponsors for food, meals, catering or drinks.",
      "Email sponsor@butwalhacks.com and the team will send you the sponsor proposal. Sponsors get their brand shown at the event and on social media.",
      "There are no salaries. Money goes to running events, and anything left over is kept as a reserve for the next one.",
      "Supporters and collaborators are listed at https://butwalhacks.com/partners",
    ].join("\n"),
  },
  {
    id: "volunteer",
    source: "/contact, home FAQ",
    content: [
      "You can volunteer by mentoring, helping organise events, or contributing code on GitHub.",
      "Use the contact form at https://butwalhacks.com/contact (topic: Volunteering) and say what you are good at and how much time you can give.",
    ].join("\n"),
  },
  {
    id: "account",
    source: "/contact, /policies/privacy",
    content: [
      "Sign-in and your dashboard are on https://app.butwalhacks.com.",
      "If you cannot sign in or something is wrong with your account, email contact@butwalhacks.com.",
      "To see, correct or delete your personal data, email tech@butwalhacks.com. Never send your password to anyone.",
      "Privacy Policy: https://butwalhacks.com/policies/privacy",
    ].join("\n"),
  },
  {
    id: "safety",
    source: "/policies/code-of-conduct, /policies/cheating-response, /contact",
    content: [
      "Every event and online space follows the Code of Conduct: https://butwalhacks.com/policies/code-of-conduct",
      "Report harassment, bad behaviour or suspected cheating to conduct@butwalhacks.com. Reports are handled discreetly and you can ask to stay anonymous. Please do not accuse anyone publicly.",
      "Participants aged 13 to 17 need a parent or guardian's consent.",
      "Report website security problems to tech@butwalhacks.com.",
    ].join("\n"),
  },
  {
    id: "contact",
    source: "/contact, site footer",
    content: [
      "General questions, sponsorship and press: contact@butwalhacks.com, or the form at https://butwalhacks.com/contact",
      "Privacy, data requests and security: tech@butwalhacks.com. Code of conduct and cheating reports: conduct@butwalhacks.com.",
      "Butwal Hacks has no office; the team meets at events across Rupandehi and Lumbini Province.",
      "Social: https://www.instagram.com/butwalhacks/ and https://www.linkedin.com/company/butwalhacks/",
    ].join("\n"),
  },
];
