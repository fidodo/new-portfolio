// app/lib/resumeTailorAi.ts
// Tailors resume content toward a specific role/job posting. Unlike
// resumeAi.ts (which proposes permanent DB changes for human approval),
// this never touches the DB — it reframes the existing Experience/Skill
// rows for one PDF download. Same no-invented-facts guardrail as
// resumeAi.ts: the model may only reorder/reword what's already there.
import Groq from "groq-sdk";
import { GoogleGenAI } from "@google/genai";

const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

interface CurrentResumeData {
  experience: { id: string; title: string; company: string; period: string; description: string }[];
  skills: { id: string; name: string; category: string }[];
  certifications: { name: string; issuer: string; status: string }[];
}

export interface TailorRequest {
  role: string;
  company: string;
  jobDescription: string;
}

export interface TailoredContent {
  summary: string;
  skillsOrder: string[];
  experienceNotes: Record<string, string>;
}

function buildPrompt(request: TailorRequest, current: CurrentResumeData): string {
  return `You tailor a resume for Ayokunle Ogunfidodo toward a specific role, using ONLY the real background facts given below. Never invent skills, employers, dates, or achievements that aren't present in the facts — you may only reorder, select, and reword what's already true.

ROLE: ${request.role}
${request.company ? `COMPANY: ${request.company}` : ""}
${request.jobDescription ? `JOB POSTING:\n${request.jobDescription}` : ""}

CURRENT SKILLS (name — category):
${current.skills.map((s) => `- ${s.name} — ${s.category}`).join("\n")}

CURRENT EXPERIENCE (id: title at company, period — description):
${current.experience.map((e) => `- ${e.id}: ${e.title} at ${e.company}, ${e.period} — ${e.description}`).join("\n")}

Respond with ONLY a JSON object of this exact shape, no prose, no markdown fences:
{
  "summary": "2-3 sentence professional summary angled toward this role, using only real facts above",
  "skillsOrder": ["skill names from the list above, most relevant to this role first — omit ones that aren't relevant, but don't invent new ones"],
  "experienceNotes": { "<experience id>": "a rewritten one-paragraph version of that entry's description, same facts, emphasis shifted toward this role's language — include only entries worth rewriting" }
}`;
}

function extractJson(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  return JSON.parse(trimmed);
}

function validateTailoredContent(
  parsed: unknown,
  current: CurrentResumeData,
): TailoredContent | null {
  if (!parsed || typeof parsed !== "object") return null;
  const { summary, skillsOrder, experienceNotes } = parsed as any;

  if (typeof summary !== "string" || !summary.trim()) return null;

  const validSkillNames = new Set(current.skills.map((s) => s.name));
  const cleanSkillsOrder = Array.isArray(skillsOrder)
    ? skillsOrder.filter((name: unknown) => typeof name === "string" && validSkillNames.has(name))
    : [];

  const validExperienceIds = new Set(current.experience.map((e) => e.id));
  const cleanExperienceNotes: Record<string, string> = {};
  if (experienceNotes && typeof experienceNotes === "object") {
    for (const [id, note] of Object.entries(experienceNotes)) {
      if (validExperienceIds.has(id) && typeof note === "string" && note.trim()) {
        cleanExperienceNotes[id] = note;
      }
    }
  }

  return { summary, skillsOrder: cleanSkillsOrder, experienceNotes: cleanExperienceNotes };
}

/** Returns null (not a throw) on failure — the caller falls back to the untailored resume rather than blocking the download. */
export async function tailorResumeContent(
  request: TailorRequest,
  current: CurrentResumeData,
): Promise<TailoredContent | null> {
  const prompt = buildPrompt(request, current);

  try {
    console.log("📝 Resume tailor: attempting Gemini...");
    const response = await gemini.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: { temperature: 0.3, maxOutputTokens: 1536, responseMimeType: "application/json" },
    });
    const text = response.text?.trim();
    if (!text) throw new Error("Empty response");
    const result = validateTailoredContent(extractJson(text), current);
    if (result) {
      console.log("✅ Gemini produced tailored resume content");
      return result;
    }
    throw new Error("Model output didn't validate");
  } catch (error: any) {
    console.log(`❌ Gemini failed: ${error.message || "Unknown error"}`);
  }

  try {
    console.log("📝 Resume tailor: attempting Groq (fallback)...");
    const response = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      max_completion_tokens: 1536,
      response_format: { type: "json_object" },
    });
    const text = response.choices[0].message.content?.trim();
    if (!text) throw new Error("Empty response");
    const result = validateTailoredContent(extractJson(text), current);
    if (result) {
      console.log("✅ Groq produced tailored resume content");
      return result;
    }
    throw new Error("Model output didn't validate");
  } catch (error: any) {
    console.log(`❌ Groq failed: ${error.message || "Unknown error"}`);
  }

  // Both failed or returned nothing usable — the caller renders the
  // untailored resume instead of guessing at tailored content.
  return null;
}
