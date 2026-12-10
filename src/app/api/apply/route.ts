import { NextResponse } from "next/server";
import { buildEmailDraft, buildFormAnswers, buildMailto } from "@/lib/apply";
import { saveSubmission } from "@/lib/store";
import type { ApplyRequestBody, ApplyResponse } from "@/lib/types";
import type { SubmissionRecord } from "@/lib/store";

export async function POST(request: Request) {
  let body: ApplyRequestBody;
  try {
    body = (await request.json()) as ApplyRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const app = body.application;
  const c = body.confirmations ?? { reviewed: false, suitable: false, accurate: false };
  if (!app?.id || !app.resume) {
    return NextResponse.json({ error: "Application package is required." }, { status: 400 });
  }
  if (!c.reviewed || !c.suitable || !c.accurate) {
    return NextResponse.json(
      {
        error:
          "The applier agent needs your explicit confirmation: review the package, confirm the role suits your profile, and confirm the facts are accurate.",
      },
      { status: 400 }
    );
  }

  const answers = buildFormAnswers(app.resume, app);
  const email = buildEmailDraft(app, answers);
  const isPlatformPosting = Boolean(app.postingId && app.contactEmail);

  let submissionId: string | undefined;
  if (isPlatformPosting) {
    const now = new Date().toISOString();
    submissionId = Math.random().toString(36).slice(2, 10);
    const record: SubmissionRecord = {
      id: submissionId,
      applicationId: app.id,
      postingId: app.postingId!,
      employerEmail: app.contactEmail!,
      kind: app.kind === "scholarship" ? "scholarship" : "job",
      title: app.title,
      company: app.company,
      candidateName: answers[0]?.answer || "Candidate",
      candidateEmail: answers[1]?.answer || "",
      coverLetter: app.coverLetter,
      answers,
      createdAt: now,
    };
    await saveSubmission(record);
  }

  const response: ApplyResponse = {
    mode: isPlatformPosting ? "platform" : "external",
    submissionId,
    answers,
    email,
  };
  if (!isPlatformPosting && app.contactEmail) {
    response.mailto = buildMailto(app.contactEmail, email.subject, email.body);
  }
  return NextResponse.json(response);
}
