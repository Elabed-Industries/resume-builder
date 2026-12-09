"use client";

import type { AiRequestBody, Education, Experience, Project, Resume } from "@/lib/types";
import { uid } from "@/lib/sample";
import { Button, Field, TextArea, TextInput } from "./ui";

interface EditorProps {
  resume: Resume;
  update: (updater: (draft: Resume) => Resume) => void;
  callAi: <T>(body: AiRequestBody) => Promise<T>;
}

function ItemCard({
  title,
  onRemove,
  children,
}: {
  title: string;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </span>
        <Button variant="danger" onClick={onRemove}>
          Remove
        </Button>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

export default function Editor({ resume, update, callAi }: EditorProps) {
  const setPersonal = (key: keyof Resume["personal"], value: string) =>
    update((draft) => ({
      ...draft,
      personal: { ...draft.personal, [key]: value },
    }));

  async function generateSummary() {
    const { text } = await callAi<{ text: string }>({ action: "summary", resume });
    update((draft) => ({ ...draft, summary: text }));
  }

  const setExperience = (id: string, patch: Partial<Experience>) =>
    update((draft) => ({
      ...draft,
      experience: draft.experience.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));

  const setEducation = (id: string, patch: Partial<Education>) =>
    update((draft) => ({
      ...draft,
      education: draft.education.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));

  const setProject = (id: string, patch: Partial<Project>) =>
    update((draft) => ({
      ...draft,
      projects: draft.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-800">
          Personal details
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Full name">
            <TextInput
              value={resume.personal.fullName}
              onChange={(v) => setPersonal("fullName", v)}
              placeholder="Alex Martin"
            />
          </Field>
          <Field label="Job title">
            <TextInput
              value={resume.personal.title}
              onChange={(v) => setPersonal("title", v)}
              placeholder="Senior Frontend Engineer"
            />
          </Field>
          <Field label="Email">
            <TextInput
              type="email"
              value={resume.personal.email}
              onChange={(v) => setPersonal("email", v)}
              placeholder="alex@example.com"
            />
          </Field>
          <Field label="Phone">
            <TextInput
              value={resume.personal.phone}
              onChange={(v) => setPersonal("phone", v)}
              placeholder="+1 (555) 010-2030"
            />
          </Field>
          <Field label="Location">
            <TextInput
              value={resume.personal.location}
              onChange={(v) => setPersonal("location", v)}
              placeholder="San Francisco, CA"
            />
          </Field>
          <Field label="Website">
            <TextInput
              value={resume.personal.website}
              onChange={(v) => setPersonal("website", v)}
              placeholder="yoursite.dev"
            />
          </Field>
          <Field label="LinkedIn">
            <TextInput
              value={resume.personal.linkedin}
              onChange={(v) => setPersonal("linkedin", v)}
              placeholder="linkedin.com/in/you"
            />
          </Field>
          <Field label="GitHub">
            <TextInput
              value={resume.personal.github}
              onChange={(v) => setPersonal("github", v)}
              placeholder="github.com/you"
            />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
            Summary
          </h3>
          <Button variant="secondary" onClick={generateSummary}>
            ✨ Generate with AI
          </Button>
        </div>
        <TextArea
          value={resume.summary}
          onChange={(v) => update((draft) => ({ ...draft, summary: v }))}
          placeholder="2-3 sentences about who you are, your strongest skills, and the impact you've had. Or let AI draft it for you."
          rows={4}
        />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
            Experience
          </h3>
          <Button
            onClick={() =>
              update((draft) => ({
                ...draft,
                experience: [
                  ...draft.experience,
                  {
                    id: uid(),
                    company: "",
                    role: "",
                    location: "",
                    startDate: "",
                    endDate: "",
                    bullets: [""],
                  },
                ],
              }))
            }
          >
            + Add
          </Button>
        </div>
        <div className="space-y-3">
          {resume.experience.map((xp) => (
            <ItemCard
              key={xp.id}
              title={xp.role || xp.company || "New role"}
              onRemove={() =>
                update((draft) => ({
                  ...draft,
                  experience: draft.experience.filter((e) => e.id !== xp.id),
                }))
              }
            >
              <div className="grid grid-cols-2 gap-2">
                <Field label="Role">
                  <TextInput
                    value={xp.role}
                    onChange={(v) => setExperience(xp.id, { role: v })}
                    placeholder="Frontend Engineer"
                  />
                </Field>
                <Field label="Company">
                  <TextInput
                    value={xp.company}
                    onChange={(v) => setExperience(xp.id, { company: v })}
                    placeholder="Acme Inc."
                  />
                </Field>
                <Field label="Location">
                  <TextInput
                    value={xp.location}
                    onChange={(v) => setExperience(xp.id, { location: v })}
                    placeholder="Remote"
                  />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Start">
                    <TextInput
                      type="month"
                      value={xp.startDate}
                      onChange={(v) => setExperience(xp.id, { startDate: v })}
                    />
                  </Field>
                  <Field label="End">
                    <TextInput
                      type="month"
                      value={xp.endDate}
                      onChange={(v) => setExperience(xp.id, { endDate: v })}
                    />
                  </Field>
                </div>
              </div>
              <Field label="Bullet points (one per line)">
                <TextArea
                  rows={4}
                  value={xp.bullets.join("\n")}
                  onChange={(v) =>
                    setExperience(xp.id, { bullets: v.split("\n") })
                  }
                  placeholder="Led the migration of... Reduced build times by..."
                />
              </Field>
              <Button
                variant="secondary"
                disabled={xp.bullets.filter(Boolean).length === 0}
                onClick={async () => {
                  const { bullets } = await callAi<{ bullets: string[] }>({
                    action: "bullets",
                    bullets: xp.bullets.filter(Boolean),
                    role: xp.role,
                    company: xp.company,
                  });
                  update((draft) => ({
                    ...draft,
                    experience: draft.experience.map((e) =>
                      e.id === xp.id ? { ...e, bullets } : e
                    ),
                  }));
                }}
              >
                ✨ Improve bullets with AI
              </Button>
            </ItemCard>
          ))}
          {resume.experience.length === 0 && (
            <p className="text-sm text-slate-500">No experience entries yet.</p>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
            Education
          </h3>
          <Button
            onClick={() =>
              update((draft) => ({
                ...draft,
                education: [
                  ...draft.education,
                  {
                    id: uid(),
                    school: "",
                    degree: "",
                    location: "",
                    startDate: "",
                    endDate: "",
                    details: "",
                  },
                ],
              }))
            }
          >
            + Add
          </Button>
        </div>
        <div className="space-y-3">
          {resume.education.map((ed) => (
            <ItemCard
              key={ed.id}
              title={ed.school || "New education"}
              onRemove={() =>
                update((draft) => ({
                  ...draft,
                  education: draft.education.filter((e) => e.id !== ed.id),
                }))
              }
            >
              <div className="grid grid-cols-2 gap-2">
                <Field label="School">
                  <TextInput
                    value={ed.school}
                    onChange={(v) => setEducation(ed.id, { school: v })}
                  />
                </Field>
                <Field label="Degree">
                  <TextInput
                    value={ed.degree}
                    onChange={(v) => setEducation(ed.id, { degree: v })}
                    placeholder="B.S. Computer Science"
                  />
                </Field>
                <Field label="Location">
                  <TextInput
                    value={ed.location}
                    onChange={(v) => setEducation(ed.id, { location: v })}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Start">
                    <TextInput
                      type="month"
                      value={ed.startDate}
                      onChange={(v) => setEducation(ed.id, { startDate: v })}
                    />
                  </Field>
                  <Field label="End">
                    <TextInput
                      type="month"
                      value={ed.endDate}
                      onChange={(v) => setEducation(ed.id, { endDate: v })}
                    />
                  </Field>
                </div>
              </div>
              <Field label="Details (optional)">
                <TextInput
                  value={ed.details}
                  onChange={(v) => setEducation(ed.id, { details: v })}
                  placeholder="GPA, honors, relevant coursework"
                />
              </Field>
            </ItemCard>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
            Projects
          </h3>
          <Button
            onClick={() =>
              update((draft) => ({
                ...draft,
                projects: [
                  ...draft.projects,
                  { id: uid(), name: "", description: "", link: "", tech: "" },
                ],
              }))
            }
          >
            + Add
          </Button>
        </div>
        <div className="space-y-3">
          {resume.projects.map((p) => (
            <ItemCard
              key={p.id}
              title={p.name || "New project"}
              onRemove={() =>
                update((draft) => ({
                  ...draft,
                  projects: draft.projects.filter((x) => x.id !== p.id),
                }))
              }
            >
              <div className="grid grid-cols-2 gap-2">
                <Field label="Name">
                  <TextInput
                    value={p.name}
                    onChange={(v) => setProject(p.id, { name: v })}
                  />
                </Field>
                <Field label="Tech">
                  <TextInput
                    value={p.tech}
                    onChange={(v) => setProject(p.id, { tech: v })}
                    placeholder="React, Node, Postgres"
                  />
                </Field>
              </div>
              <Field label="Description">
                <TextArea
                  rows={2}
                  value={p.description}
                  onChange={(v) => setProject(p.id, { description: v })}
                />
              </Field>
              <Field label="Link">
                <TextInput
                  value={p.link}
                  onChange={(v) => setProject(p.id, { link: v })}
                  placeholder="github.com/you/project"
                />
              </Field>
            </ItemCard>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-800">
          Skills
        </h3>
        <Field label="Comma-separated">
          <TextInput
            value={resume.skills.join(", ")}
            onChange={(v) =>
              update((draft) => ({
                ...draft,
                skills: v
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              }))
            }
            placeholder="TypeScript, React, SQL, Figma"
          />
        </Field>
      </section>
    </div>
  );
}
