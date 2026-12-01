// app/api/admin/phd-research-question/route.ts
// Lightweight, cheap refine-one-question endpoint powering the PhD
// Application Assistant's edit-feedback-regenerate loop. Deliberately on
// its own rate-limit key (higher ceiling than the heavier generators) since
// a single research question may legitimately be refined several times in
// a row — sharing the main "admin-ai-generate" budget would let a short
// refine loop lock out the heavier analysis call.
import { PrismaClient } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdmin } from "../../../lib/adminSession";
import { refinePhdResearchQuestion } from "../../../lib/phdFitAnalysis";
import { checkRateLimit } from "../../../lib/rateLimit";
import { RESEARCH_FIELDS, FieldId } from "../../../lib/phdProgrammeData";

const globalForPrisma = global as unknown as { prisma: PrismaClient };
const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

const KNOWN_FIELD_IDS: FieldId[] = RESEARCH_FIELDS.map((f) => f.id);

export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const rate = checkRateLimit("admin-ai-refine", 30);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many refine requests. Try again later." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  try {
    const { currentQuestion, feedback, field } = await request.json();

    if (typeof currentQuestion !== "string" || !currentQuestion.trim()) {
      return NextResponse.json({ error: "currentQuestion is required" }, { status: 400 });
    }
    if (typeof field !== "string" || !KNOWN_FIELD_IDS.includes(field as FieldId)) {
      return NextResponse.json({ error: "Unknown research field" }, { status: 400 });
    }

    const questionTrimmed = currentQuestion.trim().slice(0, 1000);
    const feedbackTrimmed = typeof feedback === "string" ? feedback.trim().slice(0, 1000) : "";

    const [experience, skills, certifications] = await Promise.all([
      prisma.experienceEntry.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.skillEntry.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.certificationEntry.findMany({ orderBy: { sortOrder: "asc" } }),
    ]);

    if (experience.length === 0 && skills.length === 0 && certifications.length === 0) {
      return NextResponse.json(
        { error: "No profile data yet — add Experience/Skills/Certifications first." },
        { status: 409 },
      );
    }

    const question = await refinePhdResearchQuestion(
      questionTrimmed,
      feedbackTrimmed,
      field as FieldId,
      { experience, skills, certifications },
    );

    if (!question) {
      return NextResponse.json(
        { error: "Could not refine the question — both Gemini and Groq failed or returned empty output." },
        { status: 502 },
      );
    }

    return NextResponse.json({ question });
  } catch (error) {
    console.error("Error refining PhD research question:", error);
    return NextResponse.json({ error: "Failed to refine research question" }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
