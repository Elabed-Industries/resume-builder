export type TemplateId = "classic" | "modern";

export interface PersonalInfo {
  fullName: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
}

export interface Experience {
  id: string;
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  bullets: string[];
}

export interface Education {
  id: string;
  school: string;
  degree: string;
  location: string;
  startDate: string;
  endDate: string;
  details: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  link: string;
  tech: string;
}

export interface Resume {
  personal: PersonalInfo;
  summary: string;
  experience: Experience[];
  education: Education[];
  projects: Project[];
  skills: string[];
  template: TemplateId;
  accent: string;
}

export type AiAction = "summary" | "bullets" | "tailor" | "generate";

export interface AiRequestBody {
  action: AiAction;
  resume?: Resume;
  notes?: string;
  jobDescription?: string;
  bullets?: string[];
  role?: string;
  company?: string;
}

export interface AiError {
  error: string;
}
