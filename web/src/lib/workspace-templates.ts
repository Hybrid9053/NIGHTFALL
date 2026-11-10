/**
 * Workspace template registry (docs/PRODUCT_REQUIREMENTS.md §4, §7).
 * Pure configuration — no user data. Only `university` and `blank` are in MVP scope;
 * the rest are listed as planned so the architecture is designed for them from day one.
 */
export type TemplateKey =
  | "university"
  | "blank"
  | "developer"
  | "business"
  | "research"
  | "creator"
  | "personal";

export type TemplateStatus = "mvp" | "planned";

export interface WorkspaceTemplate {
  key: TemplateKey;
  /** Bump when the template's default structure changes; stored on each workspace. */
  version: number;
  status: TemplateStatus;
  /** Milestone in which the template becomes usable. */
  milestone: string;
  icon: "graduation" | "square" | "code" | "briefcase" | "flask" | "video" | "user";
  name: { en: string; sw: string };
  description: { en: string; sw: string };
  /** Modules enabled for the workspace. Core modules exist in every workspace. */
  modules: ReadonlyArray<"tasks" | "notes" | "documents" | "assistant" | "courses" | "assessments" | "flashcards" | "quizzes" | "planner" | "projects">;
}

const CORE = ["tasks", "notes", "documents", "assistant"] as const;

export const workspaceTemplates: readonly WorkspaceTemplate[] = [
  {
    key: "university",
    version: 1,
    status: "mvp",
    milestone: "M4",
    icon: "graduation",
    name: { en: "University", sw: "Chuo Kikuu" },
    description: {
      en: "Courses, lecture libraries, deadlines, cited tutoring, flashcards, quizzes and a study plan.",
      sw: "Kozi, maktaba za mihadhara, tarehe za mwisho, ufundishaji wenye marejeo, kadi, majaribio na mpango wa masomo.",
    },
    modules: [...CORE, "courses", "assessments", "flashcards", "quizzes", "planner"],
  },
  {
    key: "blank",
    version: 1,
    status: "mvp",
    milestone: "M2",
    icon: "square",
    name: { en: "Blank", sw: "Tupu" },
    description: {
      en: "A clean workspace with tasks, notes, documents and the assistant. Shape it your way.",
      sw: "Eneo safi lenye kazi, maelezo, nyaraka na msaidizi. Liunde upendavyo.",
    },
    modules: [...CORE, "projects"],
  },
  {
    key: "developer",
    version: 1,
    status: "planned",
    milestone: "Phase 6",
    icon: "code",
    name: { en: "Developer", sw: "Msanidi programu" },
    description: { en: "Projects, technical notes and code-aware assistance.", sw: "Miradi, maelezo ya kiufundi na msaada wa msimbo." },
    modules: [...CORE, "projects"],
  },
  {
    key: "business",
    version: 1,
    status: "planned",
    milestone: "Phase 6",
    icon: "briefcase",
    name: { en: "Business", sw: "Biashara" },
    description: { en: "Clients, plans, proposals and operations.", sw: "Wateja, mipango, mapendekezo na shughuli." },
    modules: [...CORE, "projects"],
  },
  {
    key: "research",
    version: 1,
    status: "planned",
    milestone: "Phase 6",
    icon: "flask",
    name: { en: "Research", sw: "Utafiti" },
    description: { en: "Papers, literature notes and experiments.", sw: "Makala, maelezo ya machapisho na majaribio." },
    modules: [...CORE, "projects"],
  },
  {
    key: "creator",
    version: 1,
    status: "planned",
    milestone: "Phase 6",
    icon: "video",
    name: { en: "Creator Studio", sw: "Studio ya Mbunifu" },
    description: { en: "Content ideas, scripts and publishing schedule.", sw: "Mawazo ya maudhui, hati na ratiba ya uchapishaji." },
    modules: [...CORE, "projects", "planner"],
  },
  {
    key: "personal",
    version: 1,
    status: "planned",
    milestone: "Phase 6",
    icon: "user",
    name: { en: "Personal", sw: "Binafsi" },
    description: { en: "Life admin, goals and ideas.", sw: "Mambo ya maisha, malengo na mawazo." },
    modules: [...CORE],
  },
];

export function getTemplate(key: TemplateKey): WorkspaceTemplate {
  const t = workspaceTemplates.find((x) => x.key === key);
  if (!t) throw new Error(`Unknown workspace template: ${key}`);
  return t;
}
