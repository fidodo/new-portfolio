// app/api/admin/resume-pdf/route.ts
import { PrismaClient } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireAdmin } from "../../../lib/adminSession";
import { fetchJobPostingText } from "../../../lib/fetchJobPosting";
import { tailorResumeContent } from "../../../lib/resumeTailorAi";
import { generateResumePdfBuffer, type ResumePdfSkillGroup } from "../../../lib/resumePdf";
import { checkRateLimit } from "../../../lib/rateLimit";

const globalForPrisma = global as unknown as { prisma: PrismaClient };
const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

const DEFAULT_SUMMARY =
  "Full-stack developer with 5+ years shipping production React, Next.js, and Node.js platforms, most recently building real-time operational dashboards at STR Global Oy. MSc in Human-Technology Interaction, focused on interfaces that are fast, accessible, and genuinely usable. Currently expanding into AI engineering on top of that full-stack foundation.";

function buildSkillGroups(
  skills: { name: string; category: string; sortOrder: number }[],
  tailoredOrder: string[] | undefined,
): ResumePdfSkillGroup[] {
  if (tailoredOrder && tailoredOrder.length > 0) {
    return [{ category: "Skills", names: tailoredOrder }];
  }

  const groups: ResumePdfSkillGroup[] = [];
  const indexByCategory = new Map<string, number>();
  for (const skill of skills) {
    let idx = indexByCategory.get(skill.category);
    if (idx === undefined) {
      idx = groups.length;
      indexByCategory.set(skill.category, idx);
      groups.push({ category: skill.category, names: [] });
    }
    groups[idx].names.push(skill.name);
  }
  return groups;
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
          "Couldn't read that job posting URL — generated without role-specific tailoring.";
      }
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

    const roleTrimmed = typeof role === "string" ? role.trim() : "";
    const companyTrimmed = typeof company === "string" ? company.trim() : "";

    let tailored: Awaited<ReturnType<typeof tailorResumeContent>> = null;
    let tailorWarning: string | undefined;
    if (roleTrimmed || combinedDescription) {
      tailored = await tailorResumeContent(
        { role: roleTrimmed, company: companyTrimmed, jobDescription: combinedDescription },
        { experience: experienceRows, skills: skillRows, certifications: certificationRows },
      );
      if (!tailored) {
        tailorWarning =
          "Could not tailor the resume for this role — generated your current untailored resume instead.";
      }
    }

    const pdfBuffer = await generateResumePdfBuffer({
      summary: tailored?.summary || DEFAULT_SUMMARY,
      skillGroups: buildSkillGroups(skillRows, tailored?.skillsOrder),
      experience: experienceRows.map((e) => ({
        id: e.id,
        title: e.title,
        company: e.company,
        period: e.period,
        description: tailored?.experienceNotes[e.id] || e.description,
      })),
      certifications: certificationRows.map((c) => ({
        name: c.name,
        issuer: c.issuer,
        status: c.status,
      })),
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="ayokunleogunfidodo-resume.pdf"',
        ...(jobUrlWarning ? { "X-Job-Url-Warning": jobUrlWarning } : {}),
        ...(tailorWarning ? { "X-Tailor-Warning": tailorWarning } : {}),
      },
    });
  } catch (error) {
    console.error("Error generating resume PDF:", error);
    return NextResponse.json(
      { error: "Failed to generate resume PDF" },
      { status: 500 },
    );
  } finally {
    await prisma.$disconnect();
  }
}
