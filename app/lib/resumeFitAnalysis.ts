// app/lib/resumeFitAnalysis.ts
// Compares the real Experience/Skill/Certification facts against a specific
// job posting and reports back strengths/gaps/suggestions — an advisory
// read, not a document. Never invents facts; gaps are reported honestly
// rather than papered over. Same Gemini-primary/Groq-fallback pattern as
// resumeTailorAi.ts.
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

export interface FitAnalysis {
  strengths: string[];
  gaps: string[];
  suggestions: string[];
}

function buildPrompt(request: TailorRequest, current: CurrentResumeData): string {
  return `You evaluate how well Ayokunle Ogunfidodo's real background fits a specific job posting, using ONLY the real facts given below. Be honest, not promotional — if something genuinely doesn't match, say so plainly instead of softening it. Never invent skills, employers, dates, achievements, or credentials that aren't present in the facts.

ROLE: ${request.role}
${request.company ? `COMPANY: ${request.company}` : ""}
${request.jobDescription ? `JOB POSTING:\n${request.jobDescription}` : ""}

CURRENT SKILLS (name — category):
${current.skills.map((s) => `- ${s.name} — ${s.category}`).join("\n")}

CURRENT EXPERIENCE (title at company, period — description):
${current.experience.map((e) => `- ${e.title} at ${e.company}, ${e.period} — ${e.description}`).join("\n")}

CURRENT CERTIFICATIONS:
${current.certifications.map((c) => `- ${c.name} (${c.issuer}) — ${c.status}`).join("\n")}

Respond with ONLY a JSON object of this exact shape, no prose, no markdown fences:
{
  "strengths": ["3-6 concrete real matches between the facts above and this posting's requirements"],
  "gaps": ["honest list of requirements this background doesn't clearly satisfy — state plainly, don't soften"],
  "suggestions": ["concrete ways to honestly reframe or emphasize the EXISTING real facts above for this posting — never propose adding a skill, employer, or achievement that isn't already in the facts"]
}`;
}

function extractJson(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  return JSON.parse(trimmed);
}

function validateFitAnalysis(parsed: unknown): FitAnalysis | null {
  if (!parsed || typeof parsed !== "object") return null;
  const { strengths, gaps, suggestions } = parsed as any;

  const asStringList = (value: unknown): string[] | null =>
    Array.isArray(value) && value.every((v) => typeof v === "string" && v.trim())
      ? value.map((v: string) => v.trim())
      : null;

  const cleanStrengths = asStringList(strengths);
  const cleanGaps = asStringList(gaps);
  const cleanSuggestions = asStringList(suggestions);

  if (!cleanStrengths || !cleanGaps || !cleanSuggestions) return null;
  if (cleanStrengths.length === 0 && cleanGaps.length === 0 && cleanSuggestions.length === 0) return null;

  return { strengths: cleanStrengths, gaps: cleanGaps, suggestions: cleanSuggestions };
}

/** Returns null (not a throw) on failure — the caller tells the admin the analysis is unavailable but doesn't block cover-letter/resume generation. */
export async function analyzeResumeFit(
  request: TailorRequest,
  current: CurrentResumeData,
): Promise<FitAnalysis | null> {
  const prompt = buildPrompt(request, current);

  try {
    console.log("🔍 Resume fit analysis: attempting Gemini...");
    const response = await gemini.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: { temperature: 0.3, maxOutputTokens: 1536, responseMimeType: "application/json" },
    });
    const text = response.text?.trim();
    if (!text) throw new Error("Empty response");
    const result = validateFitAnalysis(extractJson(text));
    if (result) {
      console.log("✅ Gemini produced fit analysis");
      return result;
    }
    throw new Error("Model output didn't validate");
  } catch (error: any) {
    console.log(`❌ Gemini failed: ${error.message || "Unknown error"}`);
  }

  try {
    console.log("🔍 Resume fit analysis: attempting Groq (fallback)...");
    const response = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      max_completion_tokens: 1536,
      response_format: { type: "json_object" },
    });
    const text = response.choices[0].message.content?.trim();
    if (!text) throw new Error("Empty response");
    const result = validateFitAnalysis(extractJson(text));
    if (result) {
      console.log("✅ Groq produced fit analysis");
      return result;
    }
    throw new Error("Model output didn't validate");
  } catch (error: any) {
    console.log(`❌ Groq failed: ${error.message || "Unknown error"}`);
  }

  return null;
}
