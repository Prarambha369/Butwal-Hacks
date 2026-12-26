import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { withRateLimit } from "@/lib/rate-limiter";
import { generatePitch } from "@/lib/ai/pitch-generator";
import { auth0 } from "@/lib/auth0";
import { PITCH_GENERATOR_ENABLED } from "@/lib/constants";
import { z } from "zod";

/**
 * POST /api/ai/pitch-generator
 *
 * Generates a Devpost-style project pitch using Groq Llama.
 * Accepts project details and returns a compelling pitch description.
 *
 * Request body: { title, description, techStack, teamSize?, category?, githubUrl?, demoUrl? }
 * Response: { pitch: string, model: string }
 */
const text = (max: number) => z.string().trim().max(max);

// Every field goes into a paid model prompt, so each one is capped.
const PitchSchema = z.object({
  title: text(200).min(2),
  description: text(5000).min(10),
  techStack: z.array(text(60)).max(30).default([]),
  teamSize: z.number().int().min(1).max(100).optional(),
  category: text(100).optional(),
  githubUrl: text(500).optional(),
  demoUrl: text(500).optional(),
});

export const POST = withRateLimit(async (req: NextRequest) => {
  if (!PITCH_GENERATOR_ENABLED) {
    return NextResponse.json(
      { error: "Writing a pitch with AI is turned off for now. Please describe your project in your own words." },
      { status: 503 },
    );
  }
  try {
    const session = await auth0.getSession();
    if (!session?.user) {
      return NextResponse.json({ error: "Sign in to generate a pitch" }, { status: 401 });
    }
    const parsed = PitchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "title (2 to 200 characters) and description (10 to 5000 characters) are required" },
        { status: 400 },
      );
    }
    const body = parsed.data;

    const result = await generatePitch({ ...body, techStack: body.techStack.filter(Boolean) });

    logger.info("[pitch-generator] Pitch generated", {
      title: body.title,
      model: result.model,
      pitch_length: result.pitch.length,
    });

    return NextResponse.json(result);
  } catch (err) {
    logger.error("[pitch-generator] Failed to generate pitch", {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: "Failed to generate pitch" },
      { status: 500 }
    );
  }
});
