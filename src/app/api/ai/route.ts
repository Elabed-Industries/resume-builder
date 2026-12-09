import { NextResponse } from "next/server";
import type { AiRequestBody, Resume } from "@/lib/types";

const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions";
const DEFAULT_MODEL = "mistral-small-latest";

interface MistralChoice {
  message?: { content?: string };
}

interface MistralResponse {
  choices?: MistralChoice[];
}

function systemPrompt(): string {
  return [
    "You are an expert resume writer and career coach.",
    "You write concise, factual, achievement-oriented resume content.",
    "Never invent employers, dates, degrees, or credentials the user did not provide.",
    "Follow the requested output format exactly, with no markdown fences.",
  ].join(" ");
}

async function callMistral(
  userContent: string,
  json: boolean
): Promise<string> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) {
    throw new Error(
      "MISTRAL_API_KEY is not configured. Add it to .env.local (see README)."
    );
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
    throw new Error(`Mistral API error (${res.status}): ${detail.slice(0, 300)}`);
  }
  const data = (await res.json()) as MistralResponse;
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Mistral API returned an empty response.");
  }
  return content;
}

function parseJsonObject<T>(raw: string): T {
  let text = raw.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fenced) text = fenced[1];
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  const parsed = JSON.parse(text) as T;
  return parsed;
}

function resumeDigest(resume: Resume | undefined): string {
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

const RESUME_JSON_SHAPE = `{
  "personal": { "fullName": "", "title": "", "email": "", "phone": "", "location": "", "website": "", "linkedin": "", "github": "" },
  "summary": "2-3 sentence professional summary",
  "experience": [ { "company": "", "role": "", "location": "", "startDate": "YYYY-MM", "endDate": "YYYY-MM or empty for current", "bullets": ["achievement bullet", "..."] } ],
  "education": [ { "school": "", "degree": "", "location": "", "startDate": "YYYY-MM", "endDate": "YYYY-MM", "details": "" } ],
  "projects": [ { "name": "", "description": "", "link": "", "tech": "" } ],
  "skills": ["skill", "..."]
}`;

function resumeKeys(resume: Resume): Resume {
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

export async function POST(request: Request) {
  let body: AiRequestBody;
  try {
    body = (await request.json()) as AiRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  try {
    if (body.action === "summary") {
      const content = await callMistral(
        [
          `Write a professional resume summary (2-3 sentences, first person implied, no labels) for this candidate:`,
          resumeDigest(body.resume),
          `Respond with the summary text only.`,
        ].join("\n\n"),
        false
      );
      return NextResponse.json({ text: content.trim() });
    }

    if (body.action === "bullets") {
      const bullets = body.bullets ?? [];
      if (!bullets.length) {
        return NextResponse.json(
          { error: "No bullet points provided." },
          { status: 400 }
        );
      }
      const content = await callMistral(
        [
          `Rewrite the following resume bullet points for the role of ${
            body.role || "the position described"
          }${body.company ? ` at ${body.company}` : ""}.`,
          `Rules: strong action verbs, concrete achievements, keep facts intact, do not add invented metrics, at most 2 sentences each.`,
          `Current bullets:`,
          ...bullets.map((b) => `- ${b}`),
          body.jobDescription
            ? `Tailor them toward this job description:\n${body.jobDescription}`
            : "",
          `Respond with JSON: { "bullets": ["...", "..."] } with the same number of bullets.`,
        ]
          .filter(Boolean)
          .join("\n\n"),
        true
      );
      const parsed = parseJsonObject<{ bullets: string[] }>(content);
      if (!Array.isArray(parsed.bullets) || parsed.bullets.length === 0) {
        throw new Error("AI response was missing bullets.");
      }
      return NextResponse.json({ bullets: parsed.bullets });
    }

    if (body.action === "tailor") {
      if (!body.jobDescription?.trim()) {
        return NextResponse.json(
          { error: "Paste a job description to tailor against." },
          { status: 400 }
        );
      }
      const content = await callMistral(
        [
          `Tailor this resume toward the job description below.`,
          `Rules: keep every fact true to the original resume, reorder and rephrase emphasis, incorporate relevant keywords, keep dates in "YYYY-MM" format.`,
          `Resume:`,
          resumeDigest(body.resume),
          `Job description:`,
          body.jobDescription,
          `Respond with JSON exactly in this shape (no extra keys, empty strings when unknown, omit nothing):`,
          RESUME_JSON_SHAPE,
        ].join("\n\n"),
        true
      );
      const parsed = parseJsonObject<Resume>(content);
      return NextResponse.json({
        resume: resumeKeys(parsed),
      });
    }

    if (body.action === "generate") {
      if (!body.notes?.trim()) {
        return NextResponse.json(
          { error: "Describe your background first." },
          { status: 400 }
        );
      }
      const content = await callMistral(
        [
          `Build a complete resume from the candidate's rough notes below.`,
          `Rules: use only facts present in the notes, write strong achievement bullets (invent no metrics or employers), dates in "YYYY-MM" format where possible.`,
          `Notes:`,
          body.notes,
          `Respond with JSON exactly in this shape:`,
          RESUME_JSON_SHAPE,
        ].join("\n\n"),
        true
      );
      const parsed = parseJsonObject<Resume>(content);
      return NextResponse.json({
        resume: resumeKeys(parsed),
      });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "AI request failed.";
    const status = message.includes("MISTRAL_API_KEY") ? 501 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
