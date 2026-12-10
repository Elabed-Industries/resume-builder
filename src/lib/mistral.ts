import type { Resume } from "./types";

const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions";
const DEFAULT_MODEL = "mistral-small-latest";

interface MistralChoice {
  message?: { content?: string };
}

interface MistralResponse {
  choices?: MistralChoice[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface ApiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class MissingApiKeyError extends Error {
  constructor() {
    super(
      "MISTRAL_API_KEY is not configured. Add it to .env.local (see README)."
    );
  }
}

function systemPrompt(): string {
  return [
    "You are an expert resume writer and career coach.",
    "You write concise, factual, achievement-oriented resume content.",
    "Never invent employers, dates, degrees, or credentials the user did not provide.",
    "Follow the requested output format exactly, with no markdown fences.",
  ].join(" ");
}

export async function callMistral(
  userContent: string,
  json: boolean
): Promise<string> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) {
    throw new MissingApiKeyError();
  }
  const model = process.env.MISTRAL_MODEL || DEFAULT_MODEL;
  const res = await fetch(MISTRAL_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      messages: [
        { role: "system", content: systemPrompt() },
        { role: "user", content: userContent },
      ],
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(
      `Mistral API error (${res.status}): ${detail.slice(0, 300)}`
    );
  }
  const data = (await res.json()) as MistralResponse;
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Mistral API returned an empty response.");
  }
  return content;
}

export async function streamMistralChat(
  messages: ApiChatMessage[]
): Promise<ReadableStream<Uint8Array>> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) {
    throw new MissingApiKeyError();
  }
  const model = process.env.MISTRAL_MODEL || DEFAULT_MODEL;
  const res = await fetch(MISTRAL_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.5,
      stream: true,
      messages,
    }),
  });
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `Mistral API error (${res.status}): ${detail.slice(0, 300)}`
    );
  }
  return res.body;
}

export function parseJsonObject<T>(raw: string): T {
  let text = raw.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fenced) text = fenced[1];
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  return JSON.parse(text) as T;
}

export const RESUME_JSON_SHAPE = `{
  "personal": { "fullName": "", "title": "", "email": "", "phone": "", "location": "", "website": "", "linkedin": "", "github": "" },
  "summary": "2-3 sentence professional summary",
  "experience": [ { "company": "", "role": "", "location": "", "startDate": "YYYY-MM", "endDate": "YYYY-MM or empty for current", "bullets": ["achievement bullet", "..."] } ],
  "education": [ { "school": "", "degree": "", "location": "", "startDate": "YYYY-MM", "endDate": "YYYY-MM", "details": "" } ],
  "projects": [ { "name": "", "description": "", "link": "", "tech": "" } ],
  "skills": ["skill", "..."]
}`;

export function resumeDigest(resume: Resume | undefined): string {
  if (!resume) return "(no resume data provided)";
  const parts: string[] = [];
  if (resume.personal.fullName || resume.personal.title) {
    parts.push(
      `Name: ${resume.personal.fullName || "unknown"} — Target title: ${
        resume.personal.title || "unknown"
      }`
    );
  }
  for (const xp of resume.experience) {
    parts.push(
      [
        `${xp.role} at ${xp.company} (${xp.startDate}–${xp.endDate || "present"})`,
        ...xp.bullets.filter(Boolean).map((b) => `  - ${b}`),
      ].join("\n")
    );
  }
  for (const ed of resume.education) {
    parts.push(`${ed.degree}, ${ed.school} (${ed.startDate}–${ed.endDate})`);
  }
  for (const p of resume.projects) {
    parts.push(
      `Project: ${p.name}${p.tech ? ` [${p.tech}]` : ""} — ${p.description}`
    );
  }
  if (resume.skills.length) parts.push(`Skills: ${resume.skills.join(", ")}`);
  if (resume.summary) parts.push(`Current summary: ${resume.summary}`);
  return parts.join("\n\n") || "(resume is empty)";
}

export function chatSystemPrompt(resume: Resume | undefined): string {
  return [
    "You are ResumeAI, a friendly expert resume writer and career coach inside a resume builder app.",
    "The user's current resume data is below. Answer questions about it, review it, and improve it.",
    "Never invent employers, dates, degrees, metrics, or credentials the user did not provide.",
    "Keep answers concise, warm, and actionable. Use short markdown-ish formatting: plain paragraphs, lines starting with '- ' for lists, **bold** for emphasis.",
    "When the user asks you to change, rewrite, add, or remove anything in the resume, do two things: reply with a one-sentence summary of what you changed, then append the COMPLETE updated resume in one fenced code block using triple backticks and the language tag 'resume', containing JSON exactly in this shape:",
    RESUME_JSON_SHAPE,
    "The resume block must include every section, even unchanged ones — the app replaces the whole resume with it.",
    "For questions, feedback, or advice that does not change the resume, never include a resume block.",
    "---",
    "Current resume:",
    resumeDigest(resume),
  ].join("\n");
}

export function resumeKeys(resume: Resume): Resume {
  const id = () => Math.random().toString(36).slice(2, 10);
  return {
    ...resume,
    experience: (resume.experience ?? []).map((xp) => ({
      ...xp,
      id: id(),
      bullets: (xp.bullets ?? []).filter(Boolean),
    })),
    education: (resume.education ?? []).map((ed) => ({ ...ed, id: id() })),
    projects: (resume.projects ?? []).map((p) => ({ ...p, id: id() })),
  };
}

export function tailorResumePrompt(resume: Resume, jobDescription: string): string {
  return [
    `Tailor this resume toward the job description below.`,
    `Rules: keep every fact true to the original resume, reorder and rephrase emphasis, incorporate relevant keywords, keep dates in "YYYY-MM" format.`,
    `Resume:`,
    resumeDigest(resume),
    `Job description:`,
    jobDescription,
    `Respond with JSON exactly in this shape (no extra keys, empty strings when unknown, omit nothing):`,
    RESUME_JSON_SHAPE,
  ].join("\n\n");
}

export async function tailorResume(
  resume: Resume,
  jobDescription: string
): Promise<Resume> {
  const content = await callMistral(
    tailorResumePrompt(resume, jobDescription),
    true
  );
  return resumeKeys(parseJsonObject<Resume>(content));
}
