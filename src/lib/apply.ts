import type { Application, FormAnswer, Resume } from "@/lib/types";

function yearsOfExperience(resume: Resume): string {
  const dates = resume.experience
    .flatMap((xp) => [xp.startDate, xp.endDate])
    .filter((d) => /^\d{4}-\d{2}/.test(d))
    .map((d) => new Date(`${d}-01T00:00:00Z`).getTime())
    .filter((t) => !Number.isNaN(t));
  if (!dates.length) return "Entry level";
  const earliest = Math.min(...dates);
  const ends = resume.experience
    .map((xp) => xp.endDate)
    .filter((d) => /^\d{4}-\d{2}/.test(d))
    .map((d) => new Date(`${d}-01T00:00:00Z`).getTime())
    .filter((t) => !Number.isNaN(t));
  const latest = ends.length ? Math.max(...ends) : Date.now();
  const years = Math.max(0, Math.round(((latest - earliest) / (365.25 * 24 * 3600 * 1000)) * 10) / 10);
  return years <= 0 ? "Entry level" : `${years}+ years`;
}

function availability(resume: Resume): string {
  const current = resume.experience.find((xp) => !xp.endDate);
  if (!current) return "Available immediately";
  return `Currently at ${current.company} — ${current.endDate || "open to discussing a start date"}`;
}

export function buildFormAnswers(
  resume: Resume,
  application: Application
): FormAnswer[] {
  const answers: FormAnswer[] = [
    { question: "Full name", answer: resume.personal.fullName || "—" },
    { question: "Email", answer: resume.personal.email || "—" },
    { question: "Phone", answer: resume.personal.phone || "—" },
    { question: "Location", answer: resume.personal.location || "—" },
    { question: "Current / target title", answer: resume.personal.title || "—" },
    { question: "Years of experience", answer: yearsOfExperience(resume) },
    {
      question: "Key skills",
      answer: resume.skills.slice(0, 10).join(", ") || "—",
    },
    {
      question: "Most relevant experience",
      answer:
        resume.experience
          .slice(0, 2)
          .map(
            (xp) =>
              `${xp.role} at ${xp.company} (${xp.startDate}–${xp.endDate || "present"})`
          )
          .join("; ") || "—",
    },
    {
      question: "Why are you a good fit?",
      answer:
        [resume.summary, application.keywords.length ? `Strengths matched to this role: ${application.keywords.join(", ")}.` : ""]
          .filter(Boolean)
          .join(" ") || "—",
    },
    { question: "Notice period / availability", answer: availability(resume) },
  ];
  if (resume.personal.linkedin) {
    answers.push({ question: "LinkedIn", answer: resume.personal.linkedin });
  }
  if (resume.personal.website || resume.personal.github) {
    answers.push({
      question: "Portfolio / GitHub",
      answer: [resume.personal.website, resume.personal.github]
        .filter(Boolean)
        .join(" · "),
    });
  }
  return answers;
}

export function buildEmailDraft(
  application: Application,
  answers: FormAnswer[]
): { subject: string; body: string } {
  const name = answers.find((a) => a.question === "Full name")?.answer || "Candidate";
  const isScholarship = application.kind === "scholarship";
  const subject = isScholarship
    ? `Application: ${application.title} — ${name}`
    : `Application for ${application.title} — ${name}`;
  const body = [
    `Hello,`,
    ``,
    `I am applying for the ${application.title} ${isScholarship ? "scholarship" : "position"}${
      application.company ? ` at ${application.company}` : ""
    }. My tailored ${isScholarship ? "academic CV" : "resume"} and ${
      isScholarship ? "motivation letter" : "cover letter"
    } are below.`,
    ``,
    application.coverLetter,
    ``,
    `— ${name}`,
    answers.find((a) => a.question === "Email")?.answer || "",
  ]
    .join("\n")
    .trim();
  return { subject, body };
}

export function buildMailto(
  to: string,
  subject: string,
  body: string
): string {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
