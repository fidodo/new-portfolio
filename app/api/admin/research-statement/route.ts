// app/api/admin/research-statement/route.ts
import { PrismaClient } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdmin } from "../../../lib/adminSession";
import { generateResearchStatement } from "../../../lib/researchStatementAi";
import { fetchJobPostingText } from "../../../lib/fetchJobPosting";
import { checkRateLimit } from "../../../lib/rateLimit";

const globalForPrisma = global as unknown as { prisma: PrismaClient };
const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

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
    const { role, company, jobUrl, jobDescription, personalMotivation } = await request.json();
    if (!role || typeof role !== "string" || !role.trim()) {
      return NextResponse.json({ error: "role is required" }, { status: 400 });
    }

    const manualDescription =
      typeof jobDescription === "string" ? jobDescription.trim().slice(0, 8000) : "";
    let combinedDescription = manualDescription;
    let jobUrlWarning: string | undefined;

    if (typeof jobUrl === "string" && jobUrl.trim()) {
      try {
        const fetchedText = await fetchJobPostingText(jobUrl.trim());
        combinedDescription = manualDescription
          ? `${fetchedText}\n\n---\n\nADDITIONAL NOTES FROM THE ADMIN:\n${manualDescription}`
          : fetchedText;
      } catch (error: any) {
        console.error("Job posting fetch failed:", error);
        jobUrlWarning =
          error.message ||
          "Couldn't read that job posting URL — generated from the role/description only.";
      }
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

    let statement: string;
    try {
      statement = await generateResearchStatement(
        {
          role: role.trim(),
          company: typeof company === "string" ? company.trim() : "",
          jobDescription: combinedDescription,
          personalMotivation:
            typeof personalMotivation === "string" ? personalMotivation.trim() : "",
        },
        { experience, skills, certifications },
      );
    } catch (error: any) {
      console.error("Research statement generation failed:", error);
      return NextResponse.json(
        { error: error.message || "Failed to generate research statement" },
        { status: 502 },
      );
    }

    return NextResponse.json({ statement, jobUrlWarning });
  } catch (error) {
    console.error("Error generating research statement:", error);
    return NextResponse.json(
      { error: "Failed to generate research statement" },
      { status: 500 },
    );
  } finally {
    await prisma.$disconnect();
  }
}
