import { NextResponse } from "next/server";
import { buildApplication } from "@/lib/agent";
import { fetchAllJobs } from "@/lib/jobs";
import { MissingApiKeyError } from "@/lib/mistral";
import { heuristicScore, MAX_PER_CYCLE, type Preferences } from "@/lib/matcher";
import type { Application, Resume } from "@/lib/types";

interface WatchRequestBody {
  resume: Resume;
  preferences: Preferences;
  seenIds?: string[];
}

interface WatchResponseBody {
  applications: Application[];
  errors: { title: string; error: string }[];
  sourceErrors: string[];
  seenIds: string[];
  checked: number;
  fresh: number;
}

export async function POST(request: Request) {
  let body: WatchRequestBody;
  try {
    body = (await request.json()) as WatchRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.resume) {
    return NextResponse.json({ error: "Resume is required." }, { status: 400 });
  }

  const query = (body.preferences?.query || "").trim().slice(0, 100);
  const minScore = Math.min(
    100,
    Math.max(0, Number(body.preferences?.minScore) || 0)
  );
  const maxPerCycle = Math.min(
    MAX_PER_CYCLE,
    Math.max(1, Math.round(Number(body.preferences?.maxPerCycle) || 1))
  );
  const seen = new Set(body.seenIds ?? []);

  const { jobs, errors: sourceErrors } = await fetchAllJobs(
    query,
    {},
    body.preferences?.companies
  );

  const fresh = jobs.filter(
    (j) => !seen.has(j.id) && j.description.trim().length > 150
  );
  const scored = fresh
    .map((job) => ({ job, score: heuristicScore(body.resume, job, query) }))
    .sort((a, b) => b.score - a.score);

  const shortlist = scored
    .filter((s) => s.score >= minScore)
    .slice(0, maxPerCycle);

  const applications: Application[] = [];
  const errors: { title: string; error: string }[] = [];

  for (const { job } of shortlist) {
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

  return NextResponse.json({
    applications,
    errors,
    sourceErrors,
    seenIds: jobs.map((j) => j.id),
    checked: jobs.length,
    fresh: fresh.length,
  } satisfies WatchResponseBody);
}
