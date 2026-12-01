// app/api/admin/phd-topic/route.ts
// Small, cheap "Generate a PhD topic" endpoint for the research-interest box
// in the PhD Application Assistant — shares the lightweight refine-tier rate
// limit with phd-research-question since it's the same kind of short,
// repeatable call.
import { PrismaClient } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdmin } from "../../../lib/adminSession";
import { generatePhdTopic } from "../../../lib/phdFitAnalysis";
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
      { error: "Too many generation requests. Try again later." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  try {
    const { currentTopic, field } = await request.json();

    let fieldValid: FieldId | "" = "";
    if (typeof field === "string" && field) {
      if (!KNOWN_FIELD_IDS.includes(field as FieldId)) {
        return NextResponse.json({ error: "Unknown research field" }, { status: 400 });
      }
      fieldValid = field as FieldId;
    }
    const currentTopicTrimmed =
      typeof currentTopic === "string" ? currentTopic.trim().slice(0, 1000) : "";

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

    const topic = await generatePhdTopic(currentTopicTrimmed, fieldValid, {
      experience,
      skills,
      certifications,
    });

    if (!topic) {
      return NextResponse.json(
        { error: "Could not generate a topic — both Gemini and Groq failed or returned empty output." },
        { status: 502 },
      );
    }

    return NextResponse.json({ topic });
  } catch (error) {
    console.error("Error generating PhD topic:", error);
    return NextResponse.json({ error: "Failed to generate PhD topic" }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
