import { NextResponse } from "next/server";
import {
  callMistral,
  MissingApiKeyError,
  parseJsonObject,
  resumeDigest,
  tailorResume,
} from "@/lib/mistral";
import type { AgentRequestBody, Application, Job, Resume } from "@/lib/types";

const MAX_JOBS = 5;

interface ApplicationPackage {
  coverLetter?: string;
  matchScore?: number;
  keywords?: string[];
}

async function buildApplication(
  resume: Resume,
  job: Job
): Promise<Application> {
  const description = job.description.slice(0, 6000);
  const tailored = await tailorResume(resume, description);
  const content = await callMistral(
    [
      `The candidate wants to apply to the job below. Evaluate fit and draft their application package.`,
      `Candidate resume:`,
      resumeDigest(tailored),
      `Job:`,
      `Title: ${job.title}`,
      `Company: ${job.company || "unknown"}`,
      `Description (may be truncated):`,
      description,
      `Rules for the cover letter: 3-4 short paragraphs, plain text only, no letterhead, no addresses, no date, no placeholder brackets. Highlight the strongest matching experience from the resume, keep every claim true to the resume, end with a call to action.`,
      `Rules for keywords: list up to 8 important skills or requirements from the job description the resume should emphasize.`,
      `matchScore: integer 0-100 estimating how well the resume matches the job, based only on provided facts.`,
      `Respond with JSON exactly:`,
      `{ "coverLetter": "...", "matchScore": 0, "keywords": ["...", "..."] }`,
    ].join("\n\n"),
    true
  );
  const parsed = parseJsonObject<ApplicationPackage>(content);
  if (!parsed.coverLetter) {
    throw new Error("AI response was missing a cover letter.");
  }
  return {
    id: Math.random().toString(36).slice(2, 10),
    jobId: job.id,
    title: job.title,
    company: job.company,
    url: job.url,
    source: job.source,
    matchScore:
      typeof parsed.matchScore === "number"
        ? Math.max(0, Math.min(100, Math.round(parsed.matchScore)))
        : null,
    keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 8) : [],
    resume: tailored,
    coverLetter: parsed.coverLetter.trim(),
    createdAt: new Date().toISOString(),
  };
}

export async function POST(request: Request) {
  let body: AgentRequestBody;
  try {
    body = (await request.json()) as AgentRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.resume) {
    return NextResponse.json({ error: "Resume is required." }, { status: 400 });
  }
  const jobs = (body.jobs ?? []).filter(
    (j) => j.title?.trim() && j.description?.trim()
  );
  if (!jobs.length) {
    return NextResponse.json(
      { error: "Select at least one job with a description." },
      { status: 400 }
    );
  }
  if (jobs.length > MAX_JOBS) {
    return NextResponse.json(
      { error: `Select at most ${MAX_JOBS} jobs per run.` },
      { status: 400 }
    );
  }

  const applications: Application[] = [];
  const errors: { title: string; error: string }[] = [];

  for (const job of jobs) {
    try {
      applications.push(await buildApplication(body.resume, job));
    } catch (err) {
      const message = err instanceof Error ? err.message : "AI request failed.";
      if (err instanceof MissingApiKeyError) {
        return NextResponse.json({ error: message }, { status: 501 });
      }
      errors.push({ title: job.title, error: message });
    }
  }

  return NextResponse.json({ applications, errors });
}
