// app/api/admin/phd-fit-analysis/route.ts
import { PrismaClient } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdmin } from "../../../lib/adminSession";
import { analyzePhdFit } from "../../../lib/phdFitAnalysis";
import { checkRateLimit } from "../../../lib/rateLimit";
import {
  ADMISSION_CRITERIA,
  RESEARCH_FIELDS,
  RESEARCH_PLAN_SECTIONS,
  FieldId,
} from "../../../lib/phdProgrammeData";

const globalForPrisma = global as unknown as { prisma: PrismaClient };
const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

const KNOWN_FIELD_IDS: FieldId[] = RESEARCH_FIELDS.map((f) => f.id);

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  return NextResponse.json({
    admissionCriteria: ADMISSION_CRITERIA,
    researchFields: RESEARCH_FIELDS,
    researchPlanSections: RESEARCH_PLAN_SECTIONS,
  });
}

export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const rate = checkRateLimit("admin-ai-generate");
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many generation requests. Try again later." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  try {
    const { researchInterest, preferredField } = await request.json();

    const interestTrimmed =
      typeof researchInterest === "string" ? researchInterest.trim().slice(0, 2000) : "";

    let preferredFieldValid: FieldId | "" = "";
    if (typeof preferredField === "string" && preferredField) {
      if (!KNOWN_FIELD_IDS.includes(preferredField as FieldId)) {
        return NextResponse.json({ error: "Unknown research field" }, { status: 400 });
      }
      preferredFieldValid = preferredField as FieldId;
    }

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

    const analysis = await analyzePhdFit(
      { researchInterest: interestTrimmed, preferredField: preferredFieldValid },
      { experience, skills, certifications },
    );

    if (!analysis) {
      return NextResponse.json(
        { error: "Could not generate a PhD fit analysis — both Gemini and Groq failed or returned empty output." },
        { status: 502 },
      );
    }

    return NextResponse.json({ analysis });
  } catch (error) {
    console.error("Error generating PhD fit analysis:", error);
    return NextResponse.json({ error: "Failed to generate PhD fit analysis" }, { status: 500 });
  } finally {
    await prisma.$disconnect();
  }
}
