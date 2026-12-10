import type { TemplateId, Resume } from "@/lib/types";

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

type HeaderLayout = "left" | "center" | "banner";
type SectionStyle = "color" | "underline" | "plain" | "bar" | "thick" | "italic" | "mono";
type SkillStyle = "chips" | "inline";

interface TemplateStyle {
  font: "sans" | "serif";
  header: HeaderLayout;
  section: SectionStyle;
  skills: SkillStyle;
  dense?: boolean;
  nameUppercase?: boolean;
  nameTracking?: string;
  titleItalic?: boolean;
}

export const TEMPLATE_STYLES: Record<TemplateId, TemplateStyle> = {
  modern:    { font: "sans",  header: "left",   section: "color",     skills: "chips" },
  classic:   { font: "serif", header: "center", section: "underline", skills: "inline" },
  minimal:   { font: "sans",  header: "left",   section: "plain",     skills: "inline", dense: false, nameTracking: "-0.01em" },
  executive: { font: "serif", header: "banner", section: "thick",     skills: "inline", nameUppercase: true, nameTracking: "0.06em" },
  elegant:   { font: "serif", header: "center", section: "italic",    skills: "inline", nameTracking: "0.14em", titleItalic: true },
  compact:   { font: "sans",  header: "left",   section: "plain",     skills: "chips",  dense: true },
  technical: { font: "sans",  header: "left",   section: "mono",      skills: "chips" },
  creative:  { font: "sans",  header: "left",   section: "bar",       skills: "chips",  nameTracking: "-0.02em" },
  academic:  { font: "serif", header: "center", section: "underline", skills: "inline", titleItalic: true },
  bold:      { font: "sans",  header: "left",   section: "thick",     skills: "chips",  nameUppercase: true },
};

export const TEMPLATE_META: { id: TemplateId; name: string; hint: string }[] = [
  { id: "modern", name: "Modern", hint: "Clean sans with colored accents" },
  { id: "classic", name: "Classic", hint: "Timeless serif, centered" },
  { id: "minimal", name: "Minimal", hint: "Quiet, whitespace-first" },
  { id: "executive", name: "Executive", hint: "Dark banner, senior presence" },
  { id: "elegant", name: "Elegant", hint: "Serif grace, letter-spaced" },
  { id: "compact", name: "Compact", hint: "Fits more on one page" },
  { id: "technical", name: "Technical", hint: "Monospace flavor for engineers" },
  { id: "creative", name: "Creative", hint: "Bold bars, expressive" },
  { id: "academic", name: "Academic", hint: "Scholarly serif, italic titles" },
  { id: "bold", name: "Bold", hint: "Loud name, thick rules" },
];

function SectionTitle({
  children,
  accent,
  style,
}: {
  children: string;
  accent: string;
  style: SectionStyle;
}) {
  if (style === "underline" || style === "thick") {
    return (
      <h2
        className={`mb-1 border-b pb-0.5 text-[11pt] font-semibold uppercase tracking-widest text-gray-900 ${
          style === "thick" ? "border-b-2" : ""
        }`}
        style={{ borderColor: accent }}
      >
        {children}
      </h2>
    );
  }
  if (style === "bar") {
    return (
      <h2 className="mb-1.5 flex items-center gap-2 text-[11pt] font-bold uppercase tracking-wider text-gray-900">
        <span className="inline-block h-3.5 w-1 rounded-sm" style={{ backgroundColor: accent }} />
        {children}
      </h2>
    );
  }
  if (style === "italic") {
    return (
      <h2 className="mb-1.5 text-center text-[11.5pt] italic tracking-wide text-gray-800">
        {children}
        <span className="mt-0.5 block h-px w-10 mx-auto" style={{ backgroundColor: accent }} />
      </h2>
    );
  }
  if (style === "mono") {
    return (
      <h2
        className="mb-1.5 font-mono text-[10.5pt] font-bold uppercase tracking-widest"
        style={{ color: accent }}
      >
        {"// "}
        {children}
      </h2>
    );
  }
  if (style === "plain") {
    return (
      <h2 className="mb-1.5 border-b border-gray-200 pb-1 text-[10.5pt] font-bold uppercase tracking-widest text-gray-800">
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
  const style = TEMPLATE_STYLES[resume.template] ?? TEMPLATE_STYLES.modern;
  const accent = resume.accent || "#2563eb";
  const contact = contactItems(resume);
  const hasProjects = resume.projects.length > 0;
  const hasEducation = resume.education.length > 0;
  const hasExperience = resume.experience.length > 0;
  const sectionGap = style.dense ? "mb-3" : "mb-4";
  const entryGap = style.dense ? "space-y-2" : "space-y-3";

  const name = resume.personal.fullName || "Your Name";

  const header = (() => {
    if (style.header === "banner") {
      return (
        <header className="-mx-14 -mt-12 mb-6 px-14 py-7" style={{ backgroundColor: accent }}>
          <h1
            className={`text-[23pt] font-bold leading-tight text-white ${style.nameUppercase ? "uppercase" : ""}`}
            style={{ letterSpacing: style.nameTracking }}
          >
            {name}
          </h1>
          {resume.personal.title && (
            <p className={`text-[12pt] text-white/90 ${style.titleItalic ? "italic" : ""}`}>
              {resume.personal.title}
            </p>
          )}
          {contact.length > 0 && (
            <p className="mt-1 text-[9pt] text-white/80">{contact.join("  •  ")}</p>
          )}
        </header>
      );
    }
    const centered = style.header === "center";
    return (
      <header className={`mb-6 ${centered ? "text-center" : ""}`}>
        <h1
          className={`font-bold leading-tight text-gray-900 ${style.nameUppercase ? "uppercase" : ""}`}
          style={{
            letterSpacing: style.nameTracking,
            fontSize: style.nameUppercase ? "20pt" : "24pt",
          }}
        >
          {name}
        </h1>
        {resume.personal.title && (
          <p
            className={`text-[12pt] ${style.titleItalic ? "italic" : "font-medium"} ${
              centered ? "text-gray-700" : ""
            }`}
            style={centered || style.titleItalic ? { color: centered ? accent : undefined } : { color: accent }}
          >
            {resume.personal.title}
          </p>
        )}
        {contact.length > 0 && (
          <p className={`text-[9pt] text-gray-600 ${centered ? "mt-1" : "mt-2"}`}>
            {contact.join("  •  ")}
          </p>
        )}
      </header>
    );
  })();

  return (
    <div
      className={`resume-sheet mx-auto w-[794px] bg-white px-14 py-12 text-[10pt] leading-relaxed text-gray-900 shadow-lg ${
        style.font === "serif" ? "font-serif" : "font-sans"
      }`}
      style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
    >
      {header}

      {resume.summary && (
        <section className={sectionGap}>
          <SectionTitle accent={accent} style={style.section}>
            Summary
          </SectionTitle>
          <p className={`whitespace-pre-line ${style.section === "italic" ? "text-center text-gray-700" : ""}`}>
            {resume.summary}
          </p>
        </section>
      )}

      {hasExperience && (
        <section className={sectionGap}>
          <SectionTitle accent={accent} style={style.section}>
            Experience
          </SectionTitle>
          <div className={entryGap}>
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
        <section className={sectionGap}>
          <SectionTitle accent={accent} style={style.section}>
            Projects
          </SectionTitle>
          <div className={entryGap}>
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
        <section className={sectionGap}>
          <SectionTitle accent={accent} style={style.section}>
            Education
          </SectionTitle>
          <div className={entryGap}>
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
                  <span className={`shrink-0 text-[9pt] text-gray-600 ${style.titleItalic ? "italic" : ""}`}>
                    {dateRange(ed.startDate, ed.endDate)}
                  </span>
                </div>
                {ed.details && (
                  <p className={`text-gray-700 ${style.titleItalic ? "italic" : ""}`}>{ed.details}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {resume.skills.length > 0 && (
        <section className="mb-2">
          <SectionTitle accent={accent} style={style.section}>
            Skills
          </SectionTitle>
          {style.skills === "inline" ? (
            <p>{resume.skills.join("  •  ")}</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {resume.skills.map((skill) => (
                <span
                  key={skill}
                  className={`rounded-full px-2.5 py-0.5 text-[9pt] ${style.section === "mono" ? "font-mono" : ""}`}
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
