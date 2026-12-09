import { NextResponse } from "next/server";
import {
  callMistral,
  MissingApiKeyError,
  parseJsonObject,
  RESUME_JSON_SHAPE,
  resumeDigest,
  resumeKeys,
  tailorResume,
} from "@/lib/mistral";
import type { AiRequestBody, Resume } from "@/lib/types";

function errorResponse(err: unknown) {
  const message = err instanceof Error ? err.message : "AI request failed.";
  const status = err instanceof MissingApiKeyError ? 501 : 502;
  return NextResponse.json({ error: message }, { status });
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
          }${body.company ? ` at ${body.company}` : ""}`,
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
      const tailored = await tailorResume(
        body.resume as Resume,
        body.jobDescription
      );
      return NextResponse.json({ resume: tailored });
    }

    if (body.action === "application") {
      const job = body.job;
      if (!job?.title?.trim() || !job.description?.trim()) {
        return NextResponse.json(
          { error: "Job title and description are required." },
          { status: 400 }
        );
      }
      const content = await callMistral(
        [
          `The candidate wants to apply to the job below. Evaluate fit and draft their application package.`,
          `Candidate resume:`,
          resumeDigest(body.resume),
          `Job:`,
          `Title: ${job.title}`,
          `Company: ${job.company || "unknown"}`,
          `Description (may be truncated):`,
          job.description.slice(0, 6000),
          `Rules for the cover letter: 3-4 short paragraphs, plain text only, no letterhead, no addresses, no date, no placeholder brackets. Highlight the strongest matching experience from the resume, keep every claim true to the resume, end with a call to action.`,
          `Rules for keywords: list up to 8 important skills or requirements from the job description the resume should emphasize.`,
          `matchScore: integer 0-100 estimating how well the resume matches the job, based only on provided facts.`,
          `Respond with JSON exactly:`,
          `{ "coverLetter": "...", "matchScore": 0, "keywords": ["...", "..."] }`,
        ].join("\n\n"),
        true
      );
      const parsed = parseJsonObject<{
        coverLetter?: string;
        matchScore?: number;
        keywords?: string[];
      }>(content);
      if (!parsed.coverLetter) {
        throw new Error("AI response was missing a cover letter.");
      }
      return NextResponse.json({
        coverLetter: parsed.coverLetter.trim(),
        matchScore:
          typeof parsed.matchScore === "number"
            ? Math.max(0, Math.min(100, Math.round(parsed.matchScore)))
            : null,
        keywords: Array.isArray(parsed.keywords)
          ? parsed.keywords.slice(0, 8)
          : [],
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
    return errorResponse(err);
  }
}
