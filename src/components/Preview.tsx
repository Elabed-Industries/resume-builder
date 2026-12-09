import type { Resume } from "@/lib/types";

function formatDate(value: string): string {
  if (!value) return "";
  const [y, m] = value.split("-");
  if (!y) return value;
  if (!m) return y;
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const idx = Number(m) - 1;
  return `${months[idx] ?? m} ${y}`;
}

function dateRange(start: string, end: string): string {
  const s = formatDate(start);
  const e = end ? formatDate(end) : "Present";
  return s ? `${s} — ${e}` : e;
}

function contactItems(resume: Resume): string[] {
  const { email, phone, location, website, linkedin, github } = resume.personal;
  return [location, email, phone, website, linkedin, github].filter(Boolean);
}

function SectionTitle({
  children,
  accent,
  classic,
}: {
  children: string;
  accent: string;
  classic: boolean;
}) {
  if (classic) {
    return (
      <h2
        className="mb-1 border-b pb-0.5 text-[11pt] font-semibold uppercase tracking-widest text-gray-900"
        style={{ borderColor: accent }}
      >
        {children}
      </h2>
    );
  }
  return (
    <h2 className="mb-1.5 text-[11pt] font-bold uppercase tracking-wider" style={{ color: accent }}>
      {children}
    </h2>
  );
}

export default function Preview({ resume }: { resume: Resume }) {
  const classic = resume.template === "classic";
  const accent = resume.accent || "#2563eb";
  const contact = contactItems(resume);
  const hasProjects = resume.projects.length > 0;
  const hasEducation = resume.education.length > 0;
  const hasExperience = resume.experience.length > 0;

  return (
    <div
      className={`resume-sheet mx-auto w-[794px] bg-white px-14 py-12 text-[10pt] leading-relaxed text-gray-900 shadow-lg ${
        classic ? "font-serif" : "font-sans"
      }`}
      style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
    >
      <header className={classic ? "mb-6 text-center" : "mb-6"}>
        <h1 className="text-[24pt] font-bold leading-tight">
          {resume.personal.fullName || "Your Name"}
        </h1>
        {resume.personal.title && (
          <p
            className={`text-[12pt] ${classic ? "text-gray-700" : "font-medium"}`}
            style={classic ? undefined : { color: accent }}
          >
            {resume.personal.title}
          </p>
        )}
        {contact.length > 0 && (
          <p
            className={`mt-1 text-[9pt] text-gray-600 ${classic ? "" : "mt-2"}`}
          >
            {contact.join("  •  ")}
          </p>
        )}
      </header>

      {resume.summary && (
        <section className="mb-4">
          <SectionTitle accent={accent} classic={classic}>
            Summary
          </SectionTitle>
          <p className="whitespace-pre-line">{resume.summary}</p>
        </section>
      )}

      {hasExperience && (
        <section className="mb-4">
          <SectionTitle accent={accent} classic={classic}>
            Experience
          </SectionTitle>
          <div className="space-y-3">
            {resume.experience.map((xp) => (
              <div key={xp.id}>
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-semibold">
                    {xp.role}
                    {xp.company ? `, ${xp.company}` : ""}
                    {xp.location ? (
                      <span className="font-normal text-gray-600"> — {xp.location}</span>
                    ) : null}
                  </p>
                  <span className="shrink-0 text-[9pt] text-gray-600">
                    {dateRange(xp.startDate, xp.endDate)}
                  </span>
                </div>
                {xp.bullets.filter(Boolean).length > 0 && (
                  <ul className="mt-0.5 list-disc space-y-0.5 pl-5">
                    {xp.bullets.filter(Boolean).map((bullet, i) => (
                      <li key={i}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {hasProjects && (
        <section className="mb-4">
          <SectionTitle accent={accent} classic={classic}>
            Projects
          </SectionTitle>
          <div className="space-y-2">
            {resume.projects.map((p) => (
              <div key={p.id}>
                <p className="font-semibold">
                  {p.name}
                  {p.tech ? (
                    <span className="font-normal text-gray-600"> · {p.tech}</span>
                  ) : null}
                  {p.link ? (
                    <span className="font-normal text-gray-600"> — {p.link}</span>
                  ) : null}
                </p>
                {p.description && <p>{p.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {hasEducation && (
        <section className="mb-4">
          <SectionTitle accent={accent} classic={classic}>
            Education
          </SectionTitle>
          <div className="space-y-2">
            {resume.education.map((ed) => (
              <div key={ed.id}>
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-semibold">
                    {ed.school}
                    {ed.degree ? `, ${ed.degree}` : ""}
                    {ed.location ? (
                      <span className="font-normal text-gray-600"> — {ed.location}</span>
                    ) : null}
                  </p>
                  <span className="shrink-0 text-[9pt] text-gray-600">
                    {dateRange(ed.startDate, ed.endDate)}
                  </span>
                </div>
                {ed.details && <p className="text-gray-700">{ed.details}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {resume.skills.length > 0 && (
        <section className="mb-2">
          <SectionTitle accent={accent} classic={classic}>
            Skills
          </SectionTitle>
          {classic ? (
            <p>{resume.skills.join("  •  ")}</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {resume.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full px-2.5 py-0.5 text-[9pt]"
                  style={{ backgroundColor: `${accent}1a`, color: accent }}
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
