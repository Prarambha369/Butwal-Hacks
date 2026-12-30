import { describe, expect, it } from "vitest";
import {
  formatHackdayIssueDate,
  formatHackdayNameLine,
  formatHackdayTeam,
  getHackdayCopy,
  isElevenLabsAward,
  renderHackday2026Certificate,
  selectHackdayBackground,
} from "@/lib/certificates/hackday-2026";

function pdfHeader(bytes: Uint8Array) {
  return String.fromCharCode(...bytes.slice(0, 5));
}

function imageObjectCount(bytes: Uint8Array) {
  return Buffer.from(bytes).toString("latin1").match(/\/Subtype \/Image\b/g)?.length ?? 0;
}

describe("hackday-2026 certificate helpers", () => {
  it("chooses participant copy when award is empty and achievement copy when set", () => {
    const participant = getHackdayCopy(null);
    expect(participant.title).toBe("CERTIFICATE OF PARTICIPATION");
    expect(participant.leadParts.map((p) => p.text).join("")).toBe(
      "has been a very competitive participant at HackDay Butwal, a one-day web-based",
    );

    const winner = getHackdayCopy("1st Prize");
    expect(winner.title).toBe("CERTIFICATE OF ACHIEVEMENT");
    expect(winner.leadParts.map((p) => p.text).join("")).toBe(
      "has won 1st Prize at HackDay Butwal, a one-day web-based",
    );
    expect(winner.leadParts[1]).toEqual({ text: "1st Prize", bold: true });
  });

  it("uses the ElevenLabs background only for 1st Prize and Best Project Built with ElevenLabs", () => {
    expect(isElevenLabsAward("1st Prize")).toBe(true);
    expect(isElevenLabsAward("Best Project Built with ElevenLabs")).toBe(true);
    expect(isElevenLabsAward("Best Use of Gemini API")).toBe(false);
    expect(isElevenLabsAward("2nd Prize")).toBe(false);
    expect(isElevenLabsAward(null)).toBe(false);
    expect(isElevenLabsAward("")).toBe(false);

    expect(selectHackdayBackground("1st Prize")).toBe("bg-elevenlabs.pdf");
    expect(selectHackdayBackground("Best Project Built with ElevenLabs")).toBe("bg-elevenlabs.pdf");
    expect(selectHackdayBackground("Best Use of Gemini API")).toBe("bg-standard.pdf");
    expect(selectHackdayBackground(undefined)).toBe("bg-standard.pdf");
  });

  it("does not double the word Team when the stored team name already starts with it", () => {
    expect(formatHackdayTeam("Team Aurora")).toBe("Team Aurora");
    expect(formatHackdayTeam("team aurora")).toBe("team aurora");
    expect(formatHackdayTeam("North Star")).toBe("Team North Star");
    expect(formatHackdayTeam("  ")).toBe("");
    expect(formatHackdayNameLine("Aarav Karki", "Team Aurora")).toBe("Aarav Karki - Team Aurora");
    expect(formatHackdayNameLine("Aarav Karki", "North Star")).toBe("Aarav Karki - Team North Star");
    expect(formatHackdayNameLine("Aarav Karki", null)).toBe("Aarav Karki");
  });

  it("formats issue dates in Nepal time", () => {
    expect(formatHackdayIssueDate("2026-01-16T18:30:00Z")).toBe("January 17, 2026");
    expect(formatHackdayIssueDate("2026-01-17T06:00:00Z")).toBe("January 17, 2026");
  });
});

describe("renderHackday2026Certificate", () => {
  it("renders participant and winner PDFs with expected backgrounds and zero warnings", async () => {
    const participant = await renderHackday2026Certificate({
      fullName: "Aarav Karki",
      teamName: "Team Aurora",
      award: null,
      certificateNumber: "BH-HD26-7K4QXM",
      issueDate: "2026-01-17T06:00:00Z",
      verifyUrl: "https://www.butwalhacks.com/verify/BH-HD26-7K4QXM",
    });
    expect(pdfHeader(participant.bytes)).toBe("%PDF-");
    expect(participant.background).toBe("bg-standard.pdf");
    expect(participant.title).toBe("CERTIFICATE OF PARTICIPATION");
    expect(participant.warnings).toEqual([]);
    expect(participant.nameFontSizePx).toBe(46);

    const winner = await renderHackday2026Certificate({
      fullName: "Meera Gurung",
      teamName: "Riverbank",
      award: "1st Prize",
      certificateNumber: "BH-HD26-M2XTR8",
      issueDate: "2026-01-17T06:00:00Z",
      verifyUrl: "https://www.butwalhacks.com/verify/BH-HD26-M2XTR8",
    });
    expect(pdfHeader(winner.bytes)).toBe("%PDF-");
    expect(winner.background).toBe("bg-elevenlabs.pdf");
    expect(winner.title).toBe("CERTIFICATE OF ACHIEVEMENT");
    expect(winner.nameLine).toBe("Meera Gurung - Team Riverbank");
    expect(winner.warnings).toEqual([]);
  });

  it("shrinks long names (38+ chars) to fit inside 680px", async () => {
    const long = await renderHackday2026Certificate({
      fullName: "Rameshwar Bahadur Adhikari",
      teamName: "Digital Dreamers",
      award: null,
      certificateNumber: "BH-HD26-3JNEW7",
      issueDate: "2026-01-17T06:00:00Z",
      verifyUrl: "https://www.butwalhacks.com/verify/BH-HD26-3JNEW7",
    });
    expect(long.nameLine.length).toBeGreaterThanOrEqual(38);
    expect(long.nameFontSizePx).toBeLessThan(46);
    expect(long.warnings).toEqual([]);
  });

  it("prints a Nepali name using Devanagari shaping with no warnings", async () => {
    const english = await renderHackday2026Certificate({
      fullName: "Kiran Thapa",
      teamName: "Cloud Nine",
      award: null,
      certificateNumber: "BH-HD26-9RWCF5",
      issueDate: "2026-01-17T06:00:00Z",
      verifyUrl: "https://www.butwalhacks.com/verify/BH-HD26-9RWCF5",
    });
    const nepali = await renderHackday2026Certificate({
      fullName: "किरण थापा",
      teamName: "Cloud Nine",
      award: null,
      certificateNumber: "BH-HD26-9RWCF5",
      issueDate: "2026-01-17T06:00:00Z",
      verifyUrl: "https://www.butwalhacks.com/verify/BH-HD26-9RWCF5",
    });
    expect(pdfHeader(nepali.bytes)).toBe("%PDF-");
    expect(nepali.warnings).toEqual([]);
    expect(imageObjectCount(nepali.bytes)).toBeGreaterThan(imageObjectCount(english.bytes));
  });
});
