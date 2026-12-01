// app/lib/phdFitAnalysis.ts
// PhD Application Assistant for Tampere University's Doctoral Programme of
// Humans and Technologies (DPHAT) — compares the applicant's real
// Experience/Skills/Certifications plus their actual Tampere MSc
// (thesis + coursework, from phdApplicantBackground.ts) against the
// programme's admission criteria, three research fields, and 15
// responsible supervisors (all from phdProgrammeData.ts), advisory only.
//
// Same no-invented-facts discipline as resumeFitAnalysis.ts, plus one extra
// rule specific to this tool: suggestedSupervisors names real external
// people, so the model may ONLY choose from the exact candidate list it's
// given for the resolved field — never invent or recall a name from
// training data. Validation re-checks this in code rather than trusting
// the prompt alone.
import Groq from "groq-sdk";
import { GoogleGenAI } from "@google/genai";
import {
  ADMISSION_CRITERIA,
  RESEARCH_FIELDS,
  RESEARCH_PLAN_SECTIONS,
  SUPERVISOR_CONTACT_QUESTIONS,
  PERSONAL_ONLY_QUESTION_INDICES,
  getSupervisorCandidates,
  FieldId,
} from "./phdProgrammeData";
import { APPLICANT_EDUCATION } from "./phdApplicantBackground";

const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const FIELD_IDS: FieldId[] = RESEARCH_FIELDS.map((f) => f.id);

interface CurrentResumeData {
  experience: { title: string; company: string; period: string; description: string }[];
  skills: { category: string; name: string; level: string }[];
  certifications: { name: string; issuer: string; status: string }[];
}

export interface PhdFitRequest {
  researchInterest: string;
  preferredField?: FieldId | "";
}

export interface PhdFitAnalysis {
  fieldComparison: { field: FieldId; strengths: string[]; gaps: string[] }[];
  recommendedField: FieldId;
  admissionCriteriaAssessment: { criterion: string; assessment: string }[];
  suggestedSupervisors: { name: string; title: string; profileUrl?: string; reasoning: string }[];
  suggestedResearchQuestions: {
    field: FieldId;
    question: string;
    relatedSupervisors: string[];
    rationale: string;
  }[];
  researchPlanGuidance: { section: string; guidance: string }[];
  preContactReflection: { question: string; draft: string; needsPersonalInput: boolean }[];
  otherSuggestions: string[];
  warnings: string[];
}

function resolveField(modelField: unknown, preferredField?: FieldId | ""): FieldId {
  if (typeof modelField === "string" && FIELD_IDS.includes(modelField as FieldId)) {
    return modelField as FieldId;
  }
  if (preferredField && FIELD_IDS.includes(preferredField)) return preferredField;
  return FIELD_IDS[0];
}

function buildBackgroundBlock(current: CurrentResumeData): string {
  const courseworkLines = Object.entries(APPLICANT_EDUCATION.relevantCoursework)
    .map(([field, courses]) => `  - ${field}: ${courses.join("; ")}`)
    .join("\n");

  return `DEGREES:
${APPLICANT_EDUCATION.degrees.map((d) => `- ${d.degree} — ${d.detail}`).join("\n")}
${APPLICANT_EDUCATION.priorCreditedStudy}

MASTER'S THESIS: "${APPLICANT_EDUCATION.thesis.title}" (${APPLICANT_EDUCATION.thesis.programme}, ${APPLICANT_EDUCATION.thesis.year})

RELEVANT COURSEWORK BY FIELD:
${courseworkLines}

PROFESSIONAL EXPERIENCE:
${current.experience.map((e) => `- ${e.title} at ${e.company} (${e.period}): ${e.description}`).join("\n")}

SKILLS:
${current.skills.map((s) => `- ${s.name} (${s.category}, ${s.level})`).join("\n")}

CERTIFICATIONS:
${current.certifications.map((c) => `- ${c.name} — ${c.issuer} (${c.status})`).join("\n")}`;
}

function buildPrompt(request: PhdFitRequest, current: CurrentResumeData): string {
  const background = buildBackgroundBlock(current);
  const fieldsBlock = RESEARCH_FIELDS.map(
    (f) => `- id: "${f.id}" — ${f.name}. Scope: ${f.scope} Topics: ${f.topics.join("; ")}`,
  ).join("\n");

  const draftableQuestions = SUPERVISOR_CONTACT_QUESTIONS.filter(
    (_, i) => !PERSONAL_ONLY_QUESTION_INDICES.includes(i),
  );

  // Supervisor candidates are listed per field so the model can pick names
  // only from the pool matching whichever field it (or the admin) resolves
  // to; include every field's pool since the model picks recommendedField.
  const supervisorPoolsBlock = RESEARCH_FIELDS.map((f) => {
    const candidates = getSupervisorCandidates(f.id);
    return `  ${f.id}: ${candidates.map((s) => `${s.name} (${s.title}${s.researchGroup ? `, ${s.researchGroup}` : ""} — ${s.topics.join(", ")})`).join(" | ")}`;
  }).join("\n");

  return `You are an honest, specific research-fit advisor helping Ayokunle Ogunfidodo prepare a real application to Tampere University's Doctoral Programme of Humans and Technologies (DPHAT). Use ONLY the real facts given below. Never invent employers, dates, skills, publications, courses, or credentials. Never invent or recall a supervisor name from your own training data — you may ONLY name people from the exact candidate lists given below, per field.

STRICT STYLE RULES (this is advisory writing for a real application, not marketing copy):
- Ban generic filler: never write phrases like "passionate about", "rapidly evolving field", "cutting-edge", "thrive in", or similar. Every claim must name a specific real course, the thesis, a specific skill, or a specific project from the facts below.
- If the applicant's stated research interest genuinely does not fit a field well, say so plainly in that field's gaps or in otherSuggestions — do not force-fit it into whichever field is closest.
- Research questions: 1-2 sentences each, concrete and answerable, explicitly building on the real thesis topic, coursework, or built projects (e.g. the thesis on ICT4D road-safety education, or a built RAG/chatbot system) — not a generic restatement of the field's scope.
- Rationale/assessment text: 2-3 sentences max, each one grounded in a named fact.
- otherSuggestions: concrete, actionable items tied to the real facts (e.g. "write up the RAG pipeline's retrieval evaluation as a short technical note — doubles as a writing sample"), never generic career advice.

APPLICANT'S REAL BACKGROUND:
${background}

APPLICANT'S STATED RESEARCH INTEREST (may be blank): ${request.researchInterest || "(not provided — infer the best-fitting field from the background facts above)"}
${request.preferredField ? `APPLICANT'S PREFERRED FIELD (if it genuinely fits, prioritize it; if it doesn't, say so honestly instead of forcing it): "${request.preferredField}"` : ""}

DPHAT RESEARCH FIELDS:
${fieldsBlock}

ADMISSION CRITERIA (academic aptitude is assessed against these — do not comment on language proficiency, it's out of scope):
${ADMISSION_CRITERIA.map((c) => `- ${c}`).join("\n")}

REQUIRED RESEARCH PLAN SECTIONS:
${RESEARCH_PLAN_SECTIONS.map((s) => `- ${s.title}: ${s.guidance}`).join("\n")}

SUPERVISOR CANDIDATES BY FIELD (choose ONLY from these exact names, for the field you select per question/recommendation; if none genuinely fit, return an empty list for that field rather than inventing one):
${supervisorPoolsBlock}

SUPERVISOR PRE-CONTACT QUESTIONS TO DRAFT (answer ONLY these ${draftableQuestions.length}, in this exact order — do not answer the others, they are intentionally excluded because they're personal/logistical and only the applicant can answer them honestly):
${draftableQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n")}

Respond with ONLY a JSON object of this exact shape, no prose, no markdown fences:
{
  "fieldComparison": [
    { "field": "human-technology-interaction", "strengths": ["..."], "gaps": ["..."] },
    { "field": "information-studies", "strengths": ["..."], "gaps": ["..."] },
    { "field": "games-and-gamification", "strengths": ["..."], "gaps": ["..."] }
  ],
  "recommendedField": "one of the three field ids",
  "admissionCriteriaAssessment": [ { "criterion": "...", "assessment": "..." }, ... one per admission criterion above ],
  "suggestedSupervisors": [ { "name": "exact name from the recommended field's candidate list", "reasoning": "..." } ],
  "suggestedResearchQuestions": [
    { "field": "human-technology-interaction", "question": "...", "relatedSupervisors": ["names from that field's candidate list"], "rationale": "..." },
    { "field": "information-studies", "question": "...", "relatedSupervisors": [...], "rationale": "..." },
    { "field": "games-and-gamification", "question": "...", "relatedSupervisors": [...], "rationale": "..." }
  ],
  "researchPlanGuidance": [ { "section": "exact section title from above", "guidance": "..." }, ... one per section above ],
  "preContactReflection": [ { "question": "exact question text", "draft": "..." }, ... exactly ${draftableQuestions.length}, in the given order ],
  "otherSuggestions": ["..."]
}`;
}

function extractJson(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  return JSON.parse(trimmed);
}

function asStringList(value: unknown): string[] | null {
  return Array.isArray(value) && value.every((v) => typeof v === "string" && v.trim())
    ? value.map((v: string) => v.trim())
    : null;
}

/**
 * Validates each section of the raw model output independently. A section
 * that doesn't validate is replaced with a safe empty value and its name is
 * recorded in `warnings`, rather than rejecting the entire response — one
 * flaky subsection shouldn't discard an otherwise-good analysis.
 */
function validatePhdFitAnalysis(
  parsed: unknown,
  preferredField: FieldId | "" | undefined,
): PhdFitAnalysis | null {
  if (!parsed || typeof parsed !== "object") return null;
  const raw = parsed as Record<string, unknown>;
  const warnings: string[] = [];

  // fieldComparison
  let fieldComparison: PhdFitAnalysis["fieldComparison"] = [];
  if (Array.isArray(raw.fieldComparison)) {
    const byField = new Map<FieldId, { field: FieldId; strengths: string[]; gaps: string[] }>();
    for (const entry of raw.fieldComparison) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      if (typeof e.field !== "string" || !FIELD_IDS.includes(e.field as FieldId)) continue;
      const strengths = asStringList(e.strengths) || [];
      const gaps = asStringList(e.gaps) || [];
      byField.set(e.field as FieldId, { field: e.field as FieldId, strengths, gaps });
    }
    if (byField.size === FIELD_IDS.length) {
      fieldComparison = FIELD_IDS.map((id) => byField.get(id)!);
    }
  }
  if (fieldComparison.length === 0) warnings.push("fieldComparison");

  // recommendedField
  const recommendedField = resolveField(raw.recommendedField, preferredField);

  // admissionCriteriaAssessment
  let admissionCriteriaAssessment: PhdFitAnalysis["admissionCriteriaAssessment"] = [];
  if (Array.isArray(raw.admissionCriteriaAssessment)) {
    admissionCriteriaAssessment = raw.admissionCriteriaAssessment
      .filter(
        (e): e is { criterion: string; assessment: string } =>
          !!e &&
          typeof e === "object" &&
          typeof (e as any).criterion === "string" &&
          typeof (e as any).assessment === "string",
      )
      .map((e) => ({ criterion: e.criterion.trim(), assessment: e.assessment.trim() }));
  }
  if (admissionCriteriaAssessment.length === 0) warnings.push("admissionCriteriaAssessment");

  // suggestedSupervisors — filter to the resolved field's real candidate pool
  const candidatePool = getSupervisorCandidates(recommendedField);
  const candidateByName = new Map(candidatePool.map((s) => [s.name.toLowerCase(), s]));
  let suggestedSupervisors: PhdFitAnalysis["suggestedSupervisors"] = [];
  if (Array.isArray(raw.suggestedSupervisors)) {
    suggestedSupervisors = raw.suggestedSupervisors
      .filter(
        (e): e is { name: string; reasoning: string } =>
          !!e &&
          typeof e === "object" &&
          typeof (e as any).name === "string" &&
          candidateByName.has((e as any).name.trim().toLowerCase()),
      )
      .map((e) => {
        const match = candidateByName.get(e.name.trim().toLowerCase())!;
        return {
          name: match.name,
          title: match.title,
          profileUrl: match.profileUrl,
          reasoning: typeof e.reasoning === "string" ? e.reasoning.trim() : "",
        };
      });
  }
  if (suggestedSupervisors.length === 0 && candidatePool.length > 0) {
    suggestedSupervisors = candidatePool.slice(0, 2).map((s) => ({
      name: s.name,
      title: s.title,
      profileUrl: s.profileUrl,
      reasoning: `Matches the ${recommendedField.replace(/-/g, " ")} focus area (${s.topics.slice(0, 2).join(", ")}).`,
    }));
    warnings.push("suggestedSupervisors");
  }

  // suggestedResearchQuestions — exactly one per field, each validated
  // against that field's own candidate pool
  let suggestedResearchQuestions: PhdFitAnalysis["suggestedResearchQuestions"] = [];
  if (Array.isArray(raw.suggestedResearchQuestions)) {
    const byField = new Map<FieldId, PhdFitAnalysis["suggestedResearchQuestions"][number]>();
    for (const entry of raw.suggestedResearchQuestions) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      if (typeof e.field !== "string" || !FIELD_IDS.includes(e.field as FieldId)) continue;
      if (typeof e.question !== "string" || !e.question.trim()) continue;
      const fieldId = e.field as FieldId;
      const pool = new Set(getSupervisorCandidates(fieldId).map((s) => s.name.toLowerCase()));
      const related = (asStringList(e.relatedSupervisors) || []).filter((n) => pool.has(n.toLowerCase()));
      byField.set(fieldId, {
        field: fieldId,
        question: e.question.trim(),
        relatedSupervisors: related,
        rationale: typeof e.rationale === "string" ? e.rationale.trim() : "",
      });
    }
    if (byField.size === FIELD_IDS.length) {
      suggestedResearchQuestions = FIELD_IDS.map((id) => byField.get(id)!);
    }
  }
  if (suggestedResearchQuestions.length === 0) warnings.push("suggestedResearchQuestions");

  // researchPlanGuidance
  let researchPlanGuidance: PhdFitAnalysis["researchPlanGuidance"] = [];
  if (Array.isArray(raw.researchPlanGuidance)) {
    researchPlanGuidance = raw.researchPlanGuidance
      .filter(
        (e): e is { section: string; guidance: string } =>
          !!e &&
          typeof e === "object" &&
          typeof (e as any).section === "string" &&
          typeof (e as any).guidance === "string",
      )
      .map((e) => ({ section: e.section.trim(), guidance: e.guidance.trim() }));
  }
  if (researchPlanGuidance.length === 0) warnings.push("researchPlanGuidance");

  // preContactReflection — merge model drafts (for draftable questions only)
  // with hardcoded empty entries for the personal-only questions, in the
  // original question order. The personal-only slots are NEVER filled from
  // model output, regardless of what the model returned.
  const draftByQuestionText = new Map<string, string>();
  if (Array.isArray(raw.preContactReflection)) {
    for (const entry of raw.preContactReflection) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      if (typeof e.question === "string" && typeof e.draft === "string") {
        draftByQuestionText.set(e.question.trim(), e.draft.trim());
      }
    }
  }
  const preContactReflection: PhdFitAnalysis["preContactReflection"] = SUPERVISOR_CONTACT_QUESTIONS.map(
    (question, i) => {
      if (PERSONAL_ONLY_QUESTION_INDICES.includes(i)) {
        return { question, draft: "", needsPersonalInput: true };
      }
      const draft = draftByQuestionText.get(question) || "";
      if (!draft) warnings.push("preContactReflection");
      return { question, draft, needsPersonalInput: false };
    },
  );

  // otherSuggestions
  const otherSuggestions = asStringList(raw.otherSuggestions) || [];
  if (otherSuggestions.length === 0) warnings.push("otherSuggestions");

  // Total failure: nothing useful came back at all.
  if (
    fieldComparison.length === 0 &&
    admissionCriteriaAssessment.length === 0 &&
    suggestedResearchQuestions.length === 0 &&
    researchPlanGuidance.length === 0 &&
    otherSuggestions.length === 0
  ) {
    return null;
  }

  return {
    fieldComparison,
    recommendedField,
    admissionCriteriaAssessment,
    suggestedSupervisors,
    suggestedResearchQuestions,
    researchPlanGuidance,
    preContactReflection,
    otherSuggestions,
    warnings: Array.from(new Set(warnings)),
  };
}

export async function analyzePhdFit(
  request: PhdFitRequest,
  current: CurrentResumeData,
): Promise<PhdFitAnalysis | null> {
  const prompt = buildPrompt(request, current);

  try {
    console.log("🎓 PhD fit analysis: attempting Gemini...");
    const response = await gemini.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: { temperature: 0.3, maxOutputTokens: 4096, responseMimeType: "application/json" },
    });
    const text = response.text?.trim();
    if (!text) throw new Error("Empty response");
    const result = validatePhdFitAnalysis(extractJson(text), request.preferredField);
    if (result) {
      console.log(`✅ Gemini produced PhD fit analysis${result.warnings.length ? ` (warnings: ${result.warnings.join(", ")})` : ""}`);
      return result;
    }
    throw new Error("Model output didn't validate");
  } catch (error: any) {
    console.log(`❌ Gemini failed: ${error.message || "Unknown error"}`);
  }

  try {
    console.log("🎓 PhD fit analysis: attempting Groq (fallback)...");
    const response = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      max_completion_tokens: 4096,
      response_format: { type: "json_object" },
    });
    const text = response.choices[0].message.content?.trim();
    if (!text) throw new Error("Empty response");
    const result = validatePhdFitAnalysis(extractJson(text), request.preferredField);
    if (result) {
      console.log(`✅ Groq produced PhD fit analysis${result.warnings.length ? ` (warnings: ${result.warnings.join(", ")})` : ""}`);
      return result;
    }
    throw new Error("Model output didn't validate");
  } catch (error: any) {
    console.log(`❌ Groq failed: ${error.message || "Unknown error"}`);
  }

  return null;
}

function buildRefinePrompt(
  currentQuestion: string,
  feedback: string,
  field: FieldId,
  current: CurrentResumeData,
): string {
  const fieldMeta = RESEARCH_FIELDS.find((f) => f.id === field);
  return `You refine a single PhD research question for Tampere University's DPHAT programme, field "${fieldMeta?.name || field}". Stay grounded in the applicant's real background below — never invent new facts, employers, skills, or credentials to justify the question. Keep it to 1-2 sentences, concrete and answerable. No preamble, no quotation marks, no markdown — return ONLY the refined question text.

APPLICANT'S REAL BACKGROUND:
${buildBackgroundBlock(current)}

CURRENT QUESTION:
${currentQuestion}

FEEDBACK TO APPLY:
${feedback || "(no specific feedback given — tighten and sharpen the question generally)"}`;
}

function buildTopicPrompt(
  currentTopic: string,
  field: FieldId | "",
  current: CurrentResumeData,
): string {
  const fieldMeta = field ? RESEARCH_FIELDS.find((f) => f.id === field) : undefined;
  const fieldsBlock = RESEARCH_FIELDS.map(
    (f) => `- ${f.name}: ${f.scope} Topics: ${f.topics.join("; ")}`,
  ).join("\n");
  const supervisorTopicsBlock = (fieldMeta ? [fieldMeta.id] : FIELD_IDS)
    .map((id) => {
      const candidates = getSupervisorCandidates(id);
      return `  ${id}: ${candidates.map((s) => s.topics.join(", ")).join(" | ")}`;
    })
    .join("\n");

  return `You propose a concise PhD dissertation topic (a working title, not a full research question) for Ayokunle Ogunfidodo's application to Tampere University's DPHAT programme${fieldMeta ? ` (field: ${fieldMeta.name})` : ""}. Ground it in his real background below — never invent new employers, skills, or credentials. You may also draw on general, widely known current directions in AI/HCI/information studies/games research (e.g. large language models, retrieval-augmented generation, agentic systems, generative AI) as broad context for relevance — but do not invent specific recent studies, statistics, or claim a named publication exists.

A good topic is specific and a plausible match for at least one listed supervisor's real stated topics below — not a generic restatement of the field's scope.

APPLICANT'S REAL BACKGROUND:
${buildBackgroundBlock(current)}

DPHAT RESEARCH FIELDS:
${fieldsBlock}

SUPERVISOR TOPICS BY FIELD (match the proposed topic's direction to at least one of these):
${supervisorTopicsBlock}

${currentTopic ? `CURRENT DRAFT TOPIC TO REFINE/SHARPEN:\n${currentTopic}` : "No draft yet — propose a fresh one."}

Return ONLY the topic text, one short phrase or sentence (under 20 words), no preamble, no quotation marks, no markdown.`;
}

export async function generatePhdTopic(
  currentTopic: string,
  field: FieldId | "",
  current: CurrentResumeData,
): Promise<string | null> {
  const prompt = buildTopicPrompt(currentTopic, field, current);

  try {
    const response = await gemini.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: { temperature: 0.5, maxOutputTokens: 150 },
    });
    const text = response.text?.trim();
    if (text) return text.replace(/^["']|["']$/g, "");
  } catch (error: any) {
    console.log(`❌ Gemini topic generation failed: ${error.message || "Unknown error"}`);
  }

  try {
    const response = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.5,
      max_completion_tokens: 150,
    });
    const text = response.choices[0].message.content?.trim();
    if (text) return text.replace(/^["']|["']$/g, "");
  } catch (error: any) {
    console.log(`❌ Groq topic generation failed: ${error.message || "Unknown error"}`);
  }

  return null;
}

export async function refinePhdResearchQuestion(
  currentQuestion: string,
  feedback: string,
  field: FieldId,
  current: CurrentResumeData,
): Promise<string | null> {
  const prompt = buildRefinePrompt(currentQuestion, feedback, field, current);

  try {
    const response = await gemini.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: { temperature: 0.3, maxOutputTokens: 300 },
    });
    const text = response.text?.trim();
    if (text) return text.replace(/^["']|["']$/g, "");
  } catch (error: any) {
    console.log(`❌ Gemini refine failed: ${error.message || "Unknown error"}`);
  }

  try {
    const response = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      max_completion_tokens: 300,
    });
    const text = response.choices[0].message.content?.trim();
    if (text) return text.replace(/^["']|["']$/g, "");
  } catch (error: any) {
    console.log(`❌ Groq refine failed: ${error.message || "Unknown error"}`);
  }

  return null;
}
