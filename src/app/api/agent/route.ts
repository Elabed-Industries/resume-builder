import { NextResponse } from "next/server";
import { MissingApiKeyError } from "@/lib/mistral";
import { buildApplication } from "@/lib/agent";
import type { AgentRequestBody } from "@/lib/types";

const MAX_JOBS = 5;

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

  const applications = [];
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
