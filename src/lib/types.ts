export type TemplateId =
  | "classic"
  | "modern"
  | "minimal"
  | "executive"
  | "elegant"
  | "compact"
  | "technical"
  | "creative"
  | "academic"
  | "bold";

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

export type AiAction = "summary" | "bullets" | "tailor" | "generate" | "application";

export interface Job {
  id: string;
  source: string;
  title: string;
  company: string;
  location: string;
  url: string;
  description: string;
  postedAt: string;
  tags: string[];
  postingId?: string;
  contactEmail?: string;
}

export interface Scholarship {
  id: string;
  source: string;
  title: string;
  provider: string;
  deadline: string;
  funding: string;
  url: string;
  description: string;
  postedAt: string;
}

export type ApplicationKind = "job" | "scholarship";

export interface Application {
  id: string;
  kind: ApplicationKind;
  jobId: string;
  title: string;
  company: string;
  url: string;
  source: string;
  deadline?: string;
  matchScore: number | null;
  keywords: string[];
  resume: Resume;
  coverLetter: string;
  documents?: string[];
  createdAt: string;
  failed?: boolean;
  postingId?: string;
  contactEmail?: string;
  applied?: boolean;
  appliedAt?: string;
}

export interface FormAnswer {
  question: string;
  answer: string;
}

export interface Submission {
  id: string;
  applicationId: string;
  postingId: string;
  employerEmail: string;
  kind: ApplicationKind;
  title: string;
  company: string;
  candidateName: string;
  candidateEmail: string;
  coverLetter: string;
  answers: FormAnswer[];
  createdAt: string;
}

export interface ApplyRequestBody {
  application: Application;
  confirmations: {
    reviewed: boolean;
    suitable: boolean;
    accurate: boolean;
  };
}

export interface ApplyResponse {
  mode: "platform" | "external";
  submissionId?: string;
  answers: FormAnswer[];
  email: { to?: string; subject: string; body: string };
  mailto?: string;
}

export interface AiRequestBody {
  action: AiAction;
  resume?: Resume;
  notes?: string;
  jobDescription?: string;
  bullets?: string[];
  role?: string;
  company?: string;
  job?: { title: string; company: string; description: string; url: string };
}

export interface AgentRequestBody {
  resume: Resume;
  jobs: Job[];
  kind?: ApplicationKind;
  scholarships?: Scholarship[];
}

export interface WatchResponse {
  applications: Application[];
  errors: { title: string; error: string }[];
  sourceErrors: string[];
  seenIds: string[];
  checked: number;
  fresh: number;
}
