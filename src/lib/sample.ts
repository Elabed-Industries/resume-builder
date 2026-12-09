import type { Resume } from "./types";

export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

export const SAMPLE_RESUME: Resume = {
  personal: {
    fullName: "Alex Martin",
    title: "Senior Frontend Engineer",
    email: "alex.martin@example.com",
    phone: "+1 (555) 010-2030",
    location: "San Francisco, CA",
    website: "alexmartin.dev",
    linkedin: "linkedin.com/in/alexmartin",
    github: "github.com/alexmartin",
  },
  summary:
    "Frontend engineer with 7 years of experience building performant web applications in React and TypeScript. Led design-system and performance initiatives that cut page load times in half across products used by 2M+ users.",
  experience: [
    {
      id: uid(),
      company: "Acme Cloud",
      role: "Senior Frontend Engineer",
      location: "San Francisco, CA",
      startDate: "2021-03",
      endDate: "",
      bullets: [
        "Led the migration of a 400k-line frontend codebase to TypeScript and Next.js, reducing build times by 35%.",
        "Built a shared design system adopted by 4 product teams, cutting UI development time by roughly 40%.",
        "Introduced Core Web Vitals monitoring and drove optimizations that improved LCP from 4.2s to 1.6s.",
      ],
    },
    {
      id: uid(),
      company: "BrightApps",
      role: "Frontend Engineer",
      location: "Remote",
      startDate: "2018-06",
      endDate: "2021-02",
      bullets: [
        "Shipped customer-facing dashboard features in React used daily by 100k+ users.",
        "Wrote end-to-end tests with Playwright, reducing production regressions by 60%.",
      ],
    },
  ],
  education: [
    {
      id: uid(),
      school: "University of California, Berkeley",
      degree: "B.S.",
      location: "Berkeley, CA",
      startDate: "2014-08",
      endDate: "2018-05",
      details: "Computer Science, GPA 3.8",
    },
  ],
  projects: [
    {
      id: uid(),
      name: "ChartKit",
      description: "Open-source React charting library with accessible defaults.",
      link: "github.com/alexmartin/chartkit",
      tech: "React, TypeScript, D3",
    },
  ],
  skills: [
    "TypeScript",
    "React",
    "Next.js",
    "Node.js",
    "Tailwind CSS",
    "Testing (Playwright, Vitest)",
    "CI/CD",
  ],
  template: "modern",
  accent: "#2563eb",
};

export const EMPTY_RESUME: Resume = {
  personal: {
    fullName: "",
    title: "",
    email: "",
    phone: "",
    location: "",
    website: "",
    linkedin: "",
    github: "",
  },
  summary: "",
  experience: [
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
  education: [],
  projects: [],
  skills: [],
  template: "modern",
  accent: "#2563eb",
};
