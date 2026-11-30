// app/api/admin/resume-fit-analysis/route.ts
import { PrismaClient } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdmin } from "../../../lib/adminSession";
import { fetchJobPostingText } from "../../../lib/fetchJobPosting";
import { analyzeResumeFit } from "../../../lib/resumeFitAnalysis";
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
    const { role, company, jobUrl, jobDescription } = await request.json();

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
          "Couldn't read that job posting URL — analyzed without it.";
      }
    }

    const roleTrimmed = typeof role === "string" ? role.trim() : "";
    const companyTrimmed = typeof company === "string" ? company.trim() : "";

    if (!roleTrimmed && !combinedDescription) {
      return NextResponse.json(
        { error: "Add a role or paste/link the job posting first." },
        { status: 400 },
      );
    }

    const [experienceRows, skillRows, certificationRows] = await Promise.all([
      prisma.experienceEntry.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.skillEntry.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.certificationEntry.findMany({ orderBy: { sortOrder: "asc" } }),
    ]);

    if (experienceRows.length === 0 && skillRows.length === 0 && certificationRows.length === 0) {
      return NextResponse.json(
        { error: "No profile data yet — add Experience/Skills/Certifications first." },
        { status: 409 },
      );
    }

    const analysis = await analyzeResumeFit(
      { role: roleTrimmed, company: companyTrimmed, jobDescription: combinedDescription },
      { experience: experienceRows, skills: skillRows, certifications: certificationRows },
    );

    if (!analysis) {
      return NextResponse.json(
        {
          error:
            "Couldn't generate a fit analysis right now — you can still generate the cover letter or tailored resume PDF directly.",
        },
        { status: 422 },
      );
    }

    return NextResponse.json({
      analysis,
      ...(jobUrlWarning ? { jobUrlWarning } : {}),
    });
  } catch (error) {
    console.error("Error generating resume fit analysis:", error);
    return NextResponse.json(
      { error: "Failed to generate fit analysis" },
      { status: 500 },
    );
  } finally {
    await prisma.$disconnect();
  }
}
