/**
 * Butwal Hacks knowledge for MrBallu: the one place these facts are written.
 *
 * - `ORG_OVERVIEW` goes into every system prompt.
 * - `ORG_DOCS` is matched by keyword, so the bot answers even when the vector
 *   knowledge base is empty or down.
 * - `scripts/seed-knowledge-base.mjs` imports both and embeds them, so this file
 *   must stay free of imports.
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
  /** Questions visitors ask, in English, Nepali and romanised Nepali. */
  ask: readonly string[];
  /** A doc matches when any word of the question starts with one of these. */
  keywords: readonly string[];
  source: string;
  content: string;
}

export const ORG_DOCS: readonly OrgDoc[] = [
  {
    id: "about",
    ask: ["What is Butwal Hacks?", "बुटवल ह्याक्स के हो?", "Butwal Hacks k ho?"],
    keywords: ["butwal hacks k ho", "butwal hacks ke ho", "butwalhacks k ho", "butwal hacks के हो", "बुटवल ह्याक्स", "barema", "बारेमा", "registered", "nonprofit", "non profit", "ngo", "दर्ता भएको"],
    source: "/about, home FAQ, owner",
    content: [
      "Butwal Hacks is a youth-led, student-run nonprofit in Butwal, Nepal that runs free hackathons, workshops and project-based learning for students.",
      "Is it registered? Formal registration in Nepal is underway.",
    ].join("\n"),
  },
  {
    id: "founders",
    ask: ["Who founded Butwal Hacks?", "बुटवल ह्याक्स कसले सुरु गर्‍यो?", "Butwal Hacks kasle banako?"],
    keywords: ["founder", "founded", "co founder", "who started", "who runs", "who made butwal", "kasle banako", "kasle suru", "kasle chala", "संस्थापक", "कसले सुरु", "कसले बनाएको", "कसले चला"],
    source: "/about, owner",
    content: [
      "Prarambha Bashyal founded Butwal Hacks in 2025. Rabin Chudali and Hardik Chapagain later joined as co-founders.",
    ].join("\n"),
  },
  {
    id: "history",
    ask: ["What events have you run before?", "पहिले कुन कुन कार्यक्रम भए?", "Pahile kun event bhayo?"],
    keywords: ["history", "timeline", "run before", "have you run", "daydream", "hackday", "gemini", "mlh", "first event", "past event", "previous event", "pahile", "पहिले", "पहिलो"],
    source: "/about, /events, /partners/major-league-hacking",
    content: [
      "First event: Daydream Butwal, a hackathon on 10-12 October 2025 at Arambha Resort, Butwal.",
      "Then HackDay Butwal on 17 January 2026 at Lumbini World School: a free, beginner-friendly one-day hackathon and an official MLH (Major League Hacking) Member Event, with Google Gemini as main event partner. Teams submitted 16 projects.",
    ].join("\n"),
  },
  {
    id: "police",
    ask: ["Do you work with the police?", "प्रहरीसँग तपाईंहरूको के सम्बन्ध छ?", "Police sanga ke sambandha cha?"],
    keywords: ["police", "hack4safety", "hack 4 safety", "prahari", "प्रहरी"],
    source: "/partners/lumbini-province-police, owner",
    content: [
      "The Lumbini Province Police personally invited Prarambha Bashyal and Rabin Chudali onto the core organising team of Hack4Safety, a police event with organisers from several groups.",
      "That invitation was to the two of them personally. Hack4Safety is the police's own event, and the police do not sponsor or partner with Butwal Hacks. The website lists them as a collaborator.",
    ].join("\n"),
  },
  {
    id: "hack-club",
    ask: ["Are you part of Hack Club?", "के तपाईंहरू Hack Club हो?", "Hack Club Butwal k bhayo?"],
    keywords: ["hack club", "hackclub", "parent organi", "part of another", "affiliat", "ह्याक क्लब"],
    source: "owner",
    content: [
      "Hack Club Butwal was a separate club, not Butwal Hacks, and it has since disbanded.",
    ].join("\n"),
  },
  {
    id: "join",
    ask: ["How do I join?", "म कसरी सामेल हुने?", "Kasari join garne?", "Do I need coding experience?"],
    keywords: ["join", "sign up", "signup", "participat", "get involved", "involved", "attend", "beginner", "member", "team", "coding experience", "experience", "kasari join", "kasari jod", "kasari bhag", "bhag lina", "सामेल", "जोडि", "सहभागी", "भाग लि", "टिम", "कोडिङ"],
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
    ask: ["Is it free? How much does it cost?", "के यो निःशुल्क हो? कति पैसा लाग्छ?", "Kati paisa lagcha?"],
    keywords: ["cost", "price", "fee", "free", "pay", "charge", "how much", "kati paisa", "paisa lag", "shulka", "nishulka", "शुल्क", "निःशुल्क", "पैसा लाग", "कति पैसा"],
    source: "/join, /events/cyberutsav-lumbini",
    content: [
      "Butwal Hacks events are free: there is no registration fee. CyberUtsav Lumbini is also free.",
    ].join("\n"),
  },
  {
    id: "eligibility",
    ask: ["Who can take part? Is there an age limit?", "कसले भाग लिन सक्छ? उमेर कति चाहिन्छ?", "Kasle bhag lina milcha? Umer kati?"],
    keywords: ["who can", "take part", "eligib", "age limit", "how old", "my age", "years old", "under 18", "college student", "school student", "kasle", "umer", "barsa", "कसले भाग", "कसले सामेल", "उमेर", "वर्ष"],
    source: "/policies/hackathon-rules, /events/cyberutsav-lumbini",
    content: [
      "Butwal Hacks hackathon rules: you must be at least 13, and anyone aged 13 to 17 needs a parent or guardian's consent, which the event organiser collects. Participants are mainly students, including people who graduated in the last 12 months. Organisers, volunteers, judges and sponsors may not compete.",
      "An event's own announcement can set different rules. CyberUtsav Lumbini is for high school, A-Levels students and recent graduates, in teams of 3.",
      "Rules: https://butwalhacks.com/policies/hackathon-rules",
    ].join("\n"),
  },
  {
    id: "events",
    ask: ["What events are coming up?", "आउने कार्यक्रम के के छन्?", "Aaune event kun ho?"],
    keywords: ["event", "hackathon", "workshop", "meetup", "upcoming", "next", "aaune", "kahile", "कार्यक्रम", "ह्याकाथन", "आउने", "कार्यशाला"],
    source: "/events",
    content: [
      "Butwal Hacks runs free student hackathons, workshops and meetups in Lumbini Province.",
      "Upcoming and past events are listed at https://butwalhacks.com/events, each with its own registration link.",
    ].join("\n"),
  },
  {
    id: "cyberutsav",
    ask: ["When and where is CyberUtsav Lumbini?", "How do I register and what should I bring?", "Are there prizes at CyberUtsav?", "साइबरउत्सव कहिले र कहाँ हुन्छ?", "CyberUtsav ko registration kasari garne?"],
    keywords: ["cyberutsav", "cyber utsav", "utsav", "grand finale", "prize", "track", "venue", "bring", "register", "registration", "darta", "puraskar", "साइबरउत्सव", "साइबर उत्सव", "उत्सव", "दर्ता", "पुरस्कार", "ल्याउ"],
    source: "/events/cyberutsav-lumbini, owner",
    content: [
      "CyberUtsav Lumbini is a free 3-day student hackathon on 15-17 January 2027 (9 AM to 6 PM Nepal time), co-hosted by Butwal Hacks. It is the Lumbini chapter of the CyberUtsav series.",
      "Venue: Lumbini World School, Tillottama-13, Madhawaliya, Butwal. Up to 150 participants, teams of 3, for high school, A-Levels students and recent graduates.",
      "Register at https://registration.cyberutsav.com/butwal. Bring your laptop, charger and basic essentials.",
      "Whether meals are provided to participants has not been announced. To check, email contact@butwalhacks.com.",
      "Format: online workshops, then the Butwal round where teams build and pitch to a jury, then the Grand Finale in Kathmandu. Tracks: Cybersecurity, AI/ML, IoT and Hardware, Web Development, Social Impact, Open Innovation.",
      "The Butwal event is a selection round: winning teams go to the Grand Finale, and prizes are awarded there, not in Butwal.",
      "Details: https://butwalhacks.com/events/cyberutsav-lumbini",
    ].join("\n"),
  },
  {
    id: "certificates",
    ask: ["Do I get a certificate? How do I verify one?", "के प्रमाणपत्र पाइन्छ?", "Certificate kasari paune?"],
    keywords: ["certificate", "certification", "credential", "verify", "pramanpatra", "praman patra", "प्रमाणपत्र", "सर्टिफिकेट"],
    source: "home page, /credentials, certificate pages",
    content: [
      "Butwal Hacks issues signed certificates that anyone can check, using the verification link or ID on the certificate. They show on your public Hacker ID profile.",
      "To ask whether a particular event gives certificates, email contact@butwalhacks.com.",
      "If a certificate you expect is missing or wrong, email contact@butwalhacks.com.",
    ].join("\n"),
  },
  {
    id: "chapters",
    ask: ["Do you have chapters?", "तपाईंहरूको च्याप्टर छ?", "Mero school ma chapter cha?"],
    keywords: ["chapter", "club", "च्याप्टर", "अध्याय"],
    source: "owner",
    content: [
      "Butwal Hacks has no chapters, at any school or college, and you cannot start one.",
      "To take part, join an event: https://butwalhacks.com/events. How to join: https://butwalhacks.com/join",
    ].join("\n"),
  },
  {
    id: "support",
    ask: ["How can my organisation sponsor?", "प्रायोजक कसरी बन्ने?", "Sponsor kasari garne?"],
    keywords: ["sponsor", "partner", "donat", "fund", "support", "money", "open collective", "contribut", "prayojak", "sahayog", "प्रायोजक", "प्रायोजन", "सहयोग", "दान"],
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
    ask: ["How can I volunteer or mentor?", "म स्वयंसेवक कसरी बन्ने?", "Volunteer kasari banne?"],
    keywords: ["volunteer", "mentor", "judge", "organiser", "organizer", "contribute on github", "swayamsewak", "स्वयंसेवक", "मेन्टर", "निर्णायक"],
    source: "/contact, home FAQ",
    content: [
      "You can volunteer by mentoring, helping organise events, or contributing code on GitHub.",
      "Use the contact form at https://butwalhacks.com/contact (topic: Volunteering) and say what you are good at and how much time you can give.",
    ].join("\n"),
  },
  {
    id: "account",
    ask: ["I cannot sign in. How do I delete my account?", "मेरो अकाउन्टमा लगइन भएन।", "Login bhayena, k garne?"],
    keywords: ["account", "sign in", "signin", "log in", "login", "password", "dashboard", "profile", "my data", "delete", "लगइन", "अकाउन्ट", "खाता", "पासवर्ड"],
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
    ask: ["Is it safe? How do I report a problem?", "कसैले दुर्व्यवहार गरे कहाँ उजुरी गर्ने?", "Report kasari garne? Safe cha?"],
    keywords: ["safe", "harass", "bully", "report", "complain", "conduct", "cheat", "abuse", "vulnerab", "security", "guardian", "parent", "suraksha", "ujuri", "सुरक्षा", "सुरक्षित", "उजुरी", "दुर्व्यवहार", "अभिभावक"],
    source: "/policies/code-of-conduct, /policies/cheating-response, /contact",
    content: [
      "Every event and online space follows the Code of Conduct: https://butwalhacks.com/policies/code-of-conduct",
      "Report harassment, bad behaviour or suspected cheating to conduct@butwalhacks.com. Reports are handled discreetly and you can ask to stay anonymous. Please do not accuse anyone publicly.",
      "Participants aged 13 to 17 need a parent or guardian's consent.",
      "Report security problems to tech@butwalhacks.com.",
    ].join("\n"),
  },
  {
    id: "contact",
    ask: ["How do I contact you? Where are you located?", "सम्पर्क कसरी गर्ने? तपाईंहरू कहाँ हुनुहुन्छ?", "Contact kasari garne? Office kaha cha?"],
    keywords: ["contact", "email", "mail", "reach", "phone", "office", "address", "location", "where are you", "instagram", "linkedin", "social", "press", "sampark", "kaha cha", "सम्पर्क", "इमेल", "कार्यालय", "ठेगाना", "कहाँ"],
    source: "/contact, site footer",
    content: [
      "General questions, sponsorship and press: contact@butwalhacks.com, or the form at https://butwalhacks.com/contact",
      "Privacy, data requests and security: tech@butwalhacks.com. Code of conduct and cheating reports: conduct@butwalhacks.com.",
      "Butwal Hacks has no office; the team meets at events across Rupandehi and Lumbini Province.",
      "Social: https://www.instagram.com/butwalhacks/ and https://www.linkedin.com/company/butwalhacks/",
    ].join("\n"),
  },
];

/**
 * Questions that ask about the organisation as a whole ("what is Butwal
 * Hacks?", "tell me about Butwal Hacks"). They are answered from ORG_OVERVIEW,
 * so they count as a match even though no ORG_DOCS entry is about them.
 *
 * Merely naming the organisation is not enough: "what does Butwal Hacks'
 * privacy policy say about cookies?" is not answered by the overview, and must
 * still reach the no-match refusal when retrieval finds nothing.
 */
const ORG_NAME = String.raw`(butwal\s*hacks?|you\s+guys|your\s+(org|organi[sz]ation|community))`;
const OVERVIEW_PATTERNS: readonly RegExp[] = [
  new RegExp(String.raw`^${ORG_NAME}[\s!.?]*$`),
  new RegExp(String.raw`\b(what|who)('s|\s+is|\s+are)\s+(the\s+)?${ORG_NAME}[\s!.?]*$`),
  new RegExp(String.raw`\b(tell\s+me\s+(more\s+)?about|about|explain|describe)\s+${ORG_NAME}[\s!.?]*$`),
  new RegExp(String.raw`\bwhat\s+(does|do)\s+${ORG_NAME}\s+do\b`),
  new RegExp(String.raw`\b${ORG_NAME}('s|’s)?\s+(mission|purpose|goal|vision|values)\b`),
  /\bwhat('s|\s+is)\s+(the|your)\s+(mission|purpose)\b/,
];

export interface KeywordMatch {
  /** The question asks about the organisation itself. */
  overview: boolean;
  docs: OrgDoc[];
}

/** Lower-cased words separated by single spaces, so keywords match at word starts. */
function words(text: string): string {
  return ` ${text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()}`;
}

/** Match a question against the built-in knowledge. Deterministic and offline. */
export function matchOrgKnowledge(question: string): KeywordMatch {
  const text = words(question);
  const docs = ORG_DOCS.filter((doc) => doc.keywords.some((k) => text.includes(words(k))));
  const overview = OVERVIEW_PATTERNS.some((p) => p.test(question.toLowerCase()));
  return { overview, docs };
}
