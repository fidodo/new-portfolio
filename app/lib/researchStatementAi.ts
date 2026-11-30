// app/lib/researchStatementAi.ts
// Drafts a research statement / statement of purpose for an academic or
// research-oriented posting — distinct from coverLetterAi.ts's industry
// cover letter. Same no-invented-facts guardrail, plus: never claim
// publications, a research-focused degree, or prior doctoral work that
// isn't in the facts. personalMotivation is real text the admin writes
// themselves about why this specific role interests them — the model
// organizes/polishes it rather than inventing motivation from nothing.
import Groq from "groq-sdk";
import { GoogleGenAI } from "@google/genai";

const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

interface CurrentResumeData {
  experience: { title: string; company: string; period: string; description: string }[];
  skills: { category: string; name: string; level: string }[];
  certifications: { name: string; issuer: string; status: string }[];
}

export interface ResearchStatementRequest {
  role: string;
  company: string;
  jobDescription: string;
  personalMotivation: string;
}

function buildPrompt(request: ResearchStatementRequest, current: CurrentResumeData): string {
  return `You write a research statement / statement of purpose for Ayokunle Ogunfidodo, a full-stack developer applying to an academic or research-oriented position, based ONLY on the background facts given below. Never invent employers, dates, metrics, skills, publications, a research-focused degree, or prior doctoral/academic research work that aren't present in the facts. It's fine and expected to frame real industry/project experience as relevant preparation for research work — that's the point of this letter — but don't overstate it as something it isn't.

ROLE APPLYING FOR: ${request.role}
${request.company ? `INSTITUTION / RESEARCH GROUP: ${request.company}` : ""}
${request.jobDescription ? `POSTING / RESEARCH AREA DESCRIPTION:\n${request.jobDescription}` : ""}

${request.personalMotivation ? `THE APPLICANT'S OWN NOTES ON WHY THIS INTERESTS THEM (use this as the real source of personal motivation — organize and polish it, don't replace it with invented motivation):\n${request.personalMotivation}` : "The applicant didn't provide separate personal-motivation notes — ground the motivation in the real facts below instead of inventing a personal narrative."}

BACKGROUND FACTS (experience):
${current.experience.map((e) => `- ${e.title} at ${e.company} (${e.period}): ${e.description}`).join("\n")}

BACKGROUND FACTS (skills):
${current.skills.map((s) => `- ${s.name} (${s.category}, ${s.level})`).join("\n")}

BACKGROUND FACTS (certifications):
${current.certifications.map((c) => `- ${c.name} — ${c.issuer} (${c.status})`).join("\n")}

Write a concise research statement (4-5 short paragraphs, no more than ~450 words) in the register academic/research applications expect — more reflective and motivation-driven than a standard industry cover letter, but still concrete and evidence-based. Cover: what draws him to this specific research area, which real experience/skills prepare him for it, and how he'd approach contributing to the group's work. Open by naming the research area or position. Plain prose only — no markdown, no placeholder brackets, no headers or bullet lists. Sign off with "Ayokunle Ogunfidodo".`;
}

export async function generateResearchStatement(
  request: ResearchStatementRequest,
  current: CurrentResumeData,
): Promise<string> {
  const prompt = buildPrompt(request, current);

  try {
    console.log("📝 Research statement: attempting Gemini...");
    const response = await gemini.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: { temperature: 0.4, maxOutputTokens: 1280 },
    });
    const text = response.text?.trim();
    if (!text) throw new Error("Empty response");
    console.log("✅ Gemini produced a research statement draft");
    return text;
  } catch (error: any) {
    console.log(`❌ Gemini failed: ${error.message || "Unknown error"}`);
  }

  try {
    console.log("📝 Research statement: attempting Groq (fallback)...");
    const response = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
      max_completion_tokens: 1280,
    });
    const text = response.choices[0].message.content?.trim();
    if (!text) throw new Error("Empty response");
    console.log("✅ Groq produced a research statement draft");
    return text;
  } catch (error: any) {
    console.log(`❌ Groq failed: ${error.message || "Unknown error"}`);
  }

  throw new Error(
    "Could not generate a research statement draft — both Gemini and Groq failed or returned empty output.",
  );
}
