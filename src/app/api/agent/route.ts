import { NextResponse } from "next/server";
import { MissingApiKeyError } from "@/lib/mistral";
import { buildApplication, buildScholarshipApplication } from "@/lib/agent";
import type { AgentRequestBody } from "@/lib/types";

const MAX_ITEMS = 5;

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

  const isScholarship = body.kind === "scholarship";
  const jobs = isScholarship
    ? []
    : (body.jobs ?? []).filter((j) => j.title?.trim() && j.description?.trim());
  const scholarships = isScholarship
    ? (body.scholarships ?? []).filter(
        (s) => s.title?.trim() && s.description?.trim()
      )
    : [];

  if (!jobs.length && !scholarships.length) {
    return NextResponse.json(
      {
        error: isScholarship
          ? "Select at least one scholarship."
          : "Select at least one job with a description.",
      },
      { status: 400 }
    );
  }
  if (jobs.length + scholarships.length > MAX_ITEMS) {
    return NextResponse.json(
      { error: `Select at most ${MAX_ITEMS} per run.` },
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

  for (const scholarship of scholarships) {
    try {
      applications.push(
        await buildScholarshipApplication(body.resume, scholarship)
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "AI request failed.";
      if (err instanceof MissingApiKeyError) {
        return NextResponse.json({ error: message }, { status: 501 });
      }
      errors.push({ title: scholarship.title, error: message });
    }
  }

  return NextResponse.json({ applications, errors });
}
