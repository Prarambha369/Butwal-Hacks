/**
 * Mr. Ballu's slash commands on Discord: the list that
 * scripts/register-discord-commands.mjs registers, and the text that
 * /api/discord/interactions answers with.
 *
 * Every fact is published on https://cyberutsavlumbini.butwalhacks.com.
 * When that page changes, change this file and run the script again.
 *
 * No "@/" imports here: the script reads this file with plain Node.
 */

export const CONDUCT_EMAIL = "conduct@butwalhacks.com";

/** Discord refuses more than 4,000. */
export const REPORT_MAX_LENGTH = 1500;

const START = Date.parse("2027-01-15T09:00:00+05:45") / 1000;

/** Question (the choice shown in Discord, at most 100 characters) and answer. */
const FAQ: Record<string, string> = {
  "What is CyberUtsav Lumbini?":
    "CyberUtsav Lumbini is a free, 3-day student hackathon in Butwal, Nepal, from 15 to 17 January 2027. It is the Lumbini Provincial Chapter of CyberUtsav, organized by Tech Gurkha Digital Services, and is co-organized by Butwal Hacks. It is a selection round: the winning team goes straight to the Grand Finale in Kathmandu.",
  "Is it free to participate?": "Yes. There is no registration fee.",
  "Who can participate?":
    "High school, A-Level and Bachelor's students, and recent graduates. Every team must have exactly 3 members.",
  "When and where is it?":
    "15 to 17 January 2027, at Lumbini World School, Tilottama-13, Madhawaliya, Butwal, Lumbini Province, Nepal.",
  "How long is the hackathon?":
    "3 days, on site. You build for 6 hours on Day 1 and 7 hours on Day 2. Judging and the results are on Day 3.",
  "Is food provided?": "Yes. High tea and lunch are served on all three days.",
  "What should I bring?":
    "Your own laptop (required) and charger, any hardware your project needs, and your usual personal things.",
  "Is there internet and power at the venue?":
    "Yes. WiFi Nepal provides the internet at the venue, and power strips are provided.",
  "How many people can join?": "Up to 150 people, which is 50 teams of 3.",
  "What are the tracks?":
    "There are 6: Cybersecurity, AI/ML, IoT & Hardware, Web Development, Social Impact, and Open Innovation.",
  "What does the winning team get?":
    "A place in the CyberUtsav Grand Finale in Kathmandu, on 19 to 21 February 2027. No prizes are given at the Butwal round. The national organizers plan to sponsor the winning team's trip to Kathmandu, including travel and accommodation.",
  "What is not announced yet?":
    "The dates of the online workshops, and whether you can join without a full team. Write to contact@butwalhacks.com to ask.",
  "Is it the same as CyberUtsav 3.0?":
    "No. CyberUtsav 3.0 is the current edition of the national series. CyberUtsav Lumbini is one provincial chapter of it, held in Butwal.",
};

/** https://docs.discord.com/developers/interactions/application-commands */
export const COMMANDS = [
  { name: "countdown", description: "Time left until CyberUtsav Lumbini starts" },
  { name: "register", description: "How to register your team, and what to have ready" },
  {
    name: "faq",
    description: "Answers to common questions about CyberUtsav Lumbini",
    options: [
      {
        type: 3, // text
        name: "question",
        description: "Pick a question",
        required: true,
        choices: Object.keys(FAQ).map((question) => ({ name: question, value: question })),
      },
    ],
  },
  { name: "schedule", description: "What happens on each of the three days" },
  { name: "rules", description: "The short rules and the Code of Conduct" },
  { name: "report", description: "Tell the moderators about a problem, in private" },
];

/** The answer to every command except /report, which opens a form. Undefined for an unknown command or question. */
export function answerFor(command: string | undefined, question?: string): string | undefined {
  switch (command) {
    case "countdown":
      return `CyberUtsav Lumbini ${Date.now() / 1000 < START ? "starts" : "started"} <t:${START}:R>.
Check-in: <t:${START}:F>, which is 9:00 AM on Friday 15 January 2027 in Nepal.`;
    case "register":
      return `Register for free: https://registration.cyberutsav.com/butwal

Register as a team of 3: one team leader and two members. Have your team name, project idea and track ready, and each member's name, phone number, email, school, grade and age.
There is no fixed closing date. Registration stays open until all 150 places are full.`;
    case "faq":
      return question !== undefined && Object.hasOwn(FAQ, question) ? `**${question}**\n${FAQ[question]}` : undefined;
    case "schedule":
      return `**Day 1, Friday 15 January**
- 9:00 Registration and check-in
- 9:30 Opening ceremony
- 10:30 High tea
- 11:00 to 17:00 Building, with lunch at 13:00

**Day 2, Saturday 16 January**
- 9:00 Check-in
- 9:30 High tea
- 10:00 to 17:00 Building, with lunch at 13:00

**Day 3, Sunday 17 January**
- 9:00 Check-in
- 9:30 High tea
- 10:00 to 16:00 Judging, with lunch at 13:00
- 16:00 Networking break
- 16:30 to 17:30 The winning team is announced

All times are Nepal time. Place: Lumbini World School, Tilottama-13, Madhawaliya, Butwal.`;
    case "rules":
      return `- Every team has exactly 3 members.
- Bring your own laptop.
- Everyone under 18 needs a parent's or guardian's approval.
- Discrimination, harassment and abusive behaviour are not tolerated.
- Follow the Code of Conduct during the whole event: https://www.butwalhacks.com/policies/code-of-conduct

To report a problem, use /report or write to ${CONDUCT_EMAIL}.`;
  }
}
