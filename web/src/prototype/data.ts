import type { IconName } from "./icons";

/* ------------------------------------------------------------------ *
 * Prototype data model. Everything here lives in the browser
 * (localStorage). Nothing is sent to Supabase or any AI provider.
 * ------------------------------------------------------------------ */

export type Tone = "balanced" | "concise" | "warm" | "socratic";
export type ModelId = "swift" | "core" | "deep";

export interface Workspace {
  id: string;
  name: string;
  icon: IconName;
  color: string;
  description: string;
  personality: { name: string; tone: Tone };
  instructions: string;
  model: ModelId;
  tools: string[];
  privacy: "private" | "shared-memory";
  createdAt: number;
}

export interface Attachment {
  name: string;
  size: number;
  type: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: number;
  model?: ModelId;
  attachments?: Attachment[];
  feedback?: "up" | "down";
  pinned?: boolean;
}

export interface Conversation {
  id: string;
  workspaceId: string;
  title: string;
  messages: Message[];
  updatedAt: number;
}

export interface Memory {
  id: string;
  text: string;
  category: "preference" | "fact" | "goal" | "context";
  workspaceId: string;
  /** "none" = owner only · "all" = every workspace · or a list of workspace ids */
  sharing: "none" | "all" | string[];
  createdAt: number;
}

export interface Integration {
  id: string;
  name: string;
  category: "Productivity" | "Communication" | "Files" | "Study" | "Developer";
  description: string;
  icon: IconName;
  connected: boolean;
  /** "live-in-app" = exists in the real NIGHTFALL app today (not wired into this prototype). */
  availability: "simulated" | "live-in-app";
  permissions: string[];
}

export interface CourseDoc {
  id: string;
  name: string;
  size: number;
  type: string;
  addedAt: number;
  status: "processing" | "ready" | "failed";
  pages: number;
}

export interface PracticeQuestion {
  id: string;
  question: string;
  options: string[];
  answer: number;
  chosen?: number;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  lecturer: string;
  color: string;
  examDate: string;
  topics: { id: string; name: string; done: boolean }[];
  documents: CourseDoc[];
  notes?: { generatedAt: number; sections: { heading: string; points: string[] }[] };
  questions?: PracticeQuestion[];
}

export interface Activity {
  id: string;
  at: number;
  workspaceId: string;
  kind: "chat" | "workspace" | "memory" | "tool" | "course" | "document" | "settings";
  title: string;
  detail: string;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  at: number;
  read: boolean;
  to: string;
}

export interface Settings {
  profile: { name: string; email: string; university: string; bio: string };
  appearance: { accent: "silver" | "ice" | "sage" | "amber"; density: "comfortable" | "compact"; textSize: "default" | "large"; reduceMotion: boolean };
  notifications: { reminders: boolean; studyDigest: boolean; aiUpdates: boolean; email: boolean; quietHours: boolean; quietStart: string; quietEnd: string };
  privacy: { memoryEnabled: boolean; saveHistory: boolean; analytics: boolean; retention: "30" | "90" | "365" | "forever" };
  permissions: { crossWorkspaceMemory: boolean; toolsNeedConfirm: boolean; allowFileAccess: boolean };
  ai: { defaultModel: ModelId; responseLength: "short" | "medium" | "detailed"; creativity: number; voice: "aurora" | "ember" | "tide"; autoTitle: boolean };
}

export interface State {
  version: 1;
  activeWorkspaceId: string;
  activeConversationId: string | null;
  sidebarCollapsed: boolean;
  workspaces: Workspace[];
  conversations: Conversation[];
  memories: Memory[];
  integrations: Integration[];
  courses: Course[];
  activity: Activity[];
  notifications: Notification[];
  settings: Settings;
}

export const MODELS: Record<ModelId, { label: string; blurb: string }> = {
  swift: { label: "Swift", blurb: "Fast, everyday answers" },
  core: { label: "Core", blurb: "Balanced quality and speed" },
  deep: { label: "Deep", blurb: "Careful step-by-step reasoning" },
};

export const TONES: Record<Tone, { label: string; blurb: string }> = {
  balanced: { label: "Balanced", blurb: "Clear and friendly" },
  concise: { label: "Concise", blurb: "Short, to the point" },
  warm: { label: "Warm", blurb: "Encouraging and patient" },
  socratic: { label: "Socratic", blurb: "Guides you with questions" },
};

export const WORKSPACE_COLORS = ["#c0c0c0", "#9fb7c9", "#9fc5a8", "#d6b98c", "#d4a0a0", "#b0a6d4"];

export const ACCENTS: Record<Settings["appearance"]["accent"], string> = {
  silver: "#c0c0c0",
  ice: "#9fb7c9",
  sage: "#9fc5a8",
  amber: "#d6b98c",
};

const now = Date.now();
const m = 60_000;
const h = 60 * m;
const d = 24 * h;

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
}

export function seedState(): State {
  const ws: Workspace[] = [
    {
      id: "ws_personal",
      name: "Personal",
      icon: "home",
      color: "#c0c0c0",
      description: "Everyday life, plans and ideas.",
      personality: { name: "Nyx", tone: "balanced" },
      instructions: "Keep answers practical. Use metric units and East Africa Time.",
      model: "core",
      tools: ["calendar", "tasks", "weather"],
      privacy: "shared-memory",
      createdAt: now - 40 * d,
    },
    {
      id: "ws_university",
      name: "University",
      icon: "graduation",
      color: "#9fb7c9",
      description: "Courses, lecture notes and exam preparation.",
      personality: { name: "Tutor", tone: "socratic" },
      instructions: "Explain step by step. Check my understanding with a question at the end.",
      model: "deep",
      tools: ["drive", "tasks", "calendar"],
      privacy: "private",
      createdAt: now - 30 * d,
    },
    {
      id: "ws_work",
      name: "Freelance",
      icon: "briefcase",
      color: "#d6b98c",
      description: "Client projects, invoices and proposals.",
      personality: { name: "Atlas", tone: "concise" },
      instructions: "Professional tone. Bullet points for action items.",
      model: "swift",
      tools: ["gmail", "drive", "slack"],
      privacy: "private",
      createdAt: now - 12 * d,
    },
  ];

  const conversations: Conversation[] = [
    {
      id: "c_1",
      workspaceId: "ws_university",
      title: "Eigenvalues, explained simply",
      updatedAt: now - 2 * h,
      messages: [
        { id: "m1", role: "user", text: "Can you explain eigenvalues like I'm new to linear algebra?", at: now - 2 * h - 3 * m },
        {
          id: "m2",
          role: "assistant",
          model: "deep",
          at: now - 2 * h,
          text:
            "Think of a matrix as a machine that stretches and turns arrows.\n\nMost arrows change direction when they go through it. A few special arrows only get longer or shorter — those are **eigenvectors**. The amount they stretch by is the **eigenvalue**.\n\n• λ = 2 → the arrow doubles in length\n• λ = 0.5 → it shrinks by half\n• λ = −1 → it flips around\n\nQuick check: if a matrix leaves an arrow exactly as it was, what is its eigenvalue?",
        },
      ],
    },
    {
      id: "c_2",
      workspaceId: "ws_personal",
      title: "Weekend in Zanzibar",
      updatedAt: now - 26 * h,
      messages: [
        { id: "m3", role: "user", text: "Plan a relaxed 2-day weekend in Stone Town.", at: now - 26 * h - 2 * m },
        {
          id: "m4",
          role: "assistant",
          model: "core",
          at: now - 26 * h,
          text:
            "Here's a slow-paced plan:\n\n**Saturday** — morning walk through Stone Town's alleys, lunch at Forodhani, sunset dhow cruise.\n**Sunday** — spice farm tour, afternoon at Nakupenda sandbank, early dinner on a rooftop.\n\nWant me to add travel times from the ferry?",
        },
      ],
    },
    {
      id: "c_3",
      workspaceId: "ws_work",
      title: "Proposal outline for Kilima Coffee",
      updatedAt: now - 3 * d,
      messages: [
        { id: "m5", role: "user", text: "Outline a website proposal for a coffee roaster.", at: now - 3 * d - m },
        {
          id: "m6",
          role: "assistant",
          model: "swift",
          at: now - 3 * d,
          text: "• Goals: online orders, wholesale enquiries\n• Scope: 6 pages + shop\n• Timeline: 5 weeks\n• Budget: three tiers\n• Next step: discovery call",
        },
      ],
    },
  ];

  const memories: Memory[] = [
    { id: "mem_1", text: "Prefers explanations with a short example first.", category: "preference", workspaceId: "ws_personal", sharing: "all", createdAt: now - 20 * d },
    { id: "mem_2", text: "Studying BSc Computer Science, year 2, at the University of Dar es Salaam.", category: "fact", workspaceId: "ws_university", sharing: ["ws_personal"], createdAt: now - 18 * d },
    { id: "mem_3", text: "Linear Algebra exam is on 18 December.", category: "goal", workspaceId: "ws_university", sharing: "none", createdAt: now - 6 * d },
    { id: "mem_4", text: "Freelance hourly rate is quoted in USD.", category: "context", workspaceId: "ws_work", sharing: "none", createdAt: now - 9 * d },
    { id: "mem_5", text: "Vegetarian — avoid meat in food suggestions.", category: "preference", workspaceId: "ws_personal", sharing: "all", createdAt: now - 25 * d },
  ];

  const integrations: Integration[] = [
    { id: "tasks", name: "NIGHTFALL Tasks", category: "Productivity", description: "Tasks, reminders and deadlines from your NIGHTFALL account.", icon: "check", connected: true, availability: "live-in-app", permissions: ["Read your tasks", "Add tasks when you confirm"] },
    { id: "calendar", name: "Calendar", category: "Productivity", description: "See your schedule and suggest free time.", icon: "calendar", connected: true, availability: "simulated", permissions: ["Read events", "Create events when you confirm"] },
    { id: "weather", name: "Weather", category: "Productivity", description: "Local forecasts for planning your day.", icon: "sun", connected: true, availability: "simulated", permissions: ["Use your approximate city"] },
    { id: "gmail", name: "Email", category: "Communication", description: "Draft replies and summarise long threads.", icon: "mail", connected: false, availability: "simulated", permissions: ["Read messages", "Create drafts (never sends)"] },
    { id: "slack", name: "Team chat", category: "Communication", description: "Catch up on channels you follow.", icon: "chat", connected: false, availability: "simulated", permissions: ["Read channels you choose"] },
    { id: "drive", name: "Cloud drive", category: "Files", description: "Search and cite your documents.", icon: "file", connected: true, availability: "simulated", permissions: ["Read files you pick"] },
    { id: "notion", name: "Notes", category: "Files", description: "Bring in pages from your notes app.", icon: "book", connected: false, availability: "simulated", permissions: ["Read pages you share"] },
    { id: "scholar", name: "Library search", category: "Study", description: "Find papers and textbook chapters.", icon: "library", connected: false, availability: "simulated", permissions: ["Search public catalogues"] },
    { id: "flashcards", name: "Flashcards", category: "Study", description: "Turn revision notes into spaced-repetition cards.", icon: "star", connected: false, availability: "simulated", permissions: ["Create decks"] },
    { id: "github", name: "Code host", category: "Developer", description: "Read repositories and explain code.", icon: "code", connected: false, availability: "simulated", permissions: ["Read repositories you choose"] },
  ];

  const courses: Course[] = [
    {
      id: "co_1",
      code: "MT 211",
      name: "Linear Algebra",
      lecturer: "Dr. A. Mushi",
      color: "#9fb7c9",
      examDate: "2026-12-18",
      topics: [
        { id: "t1", name: "Vectors and spaces", done: true },
        { id: "t2", name: "Matrices and determinants", done: true },
        { id: "t3", name: "Eigenvalues and eigenvectors", done: false },
        { id: "t4", name: "Diagonalisation", done: false },
      ],
      documents: [
        { id: "d1", name: "Lecture 07 — Eigenvalues.pdf", size: 1_840_000, type: "application/pdf", addedAt: now - 4 * d, status: "ready", pages: 22 },
        { id: "d2", name: "Tutorial sheet 5.pdf", size: 420_000, type: "application/pdf", addedAt: now - 2 * d, status: "ready", pages: 4 },
      ],
    },
    {
      id: "co_2",
      code: "CS 231",
      name: "Data Structures",
      lecturer: "Prof. J. Kimaro",
      color: "#9fc5a8",
      examDate: "2027-01-12",
      topics: [
        { id: "t5", name: "Arrays and linked lists", done: true },
        { id: "t6", name: "Stacks and queues", done: true },
        { id: "t7", name: "Trees", done: true },
        { id: "t8", name: "Graphs", done: false },
        { id: "t9", name: "Hashing", done: false },
      ],
      documents: [{ id: "d3", name: "Week 9 — Graph traversal.pptx", size: 3_200_000, type: "application/vnd.openxmlformats-officedocument.presentationml.presentation", addedAt: now - 6 * d, status: "ready", pages: 31 }],
    },
  ];

  const activity: Activity[] = [
    { id: "a1", at: now - 2 * h, workspaceId: "ws_university", kind: "chat", title: "Asked about eigenvalues", detail: "Conversation “Eigenvalues, explained simply” · Deep model" },
    { id: "a2", at: now - 2 * d, workspaceId: "ws_university", kind: "document", title: "Uploaded Tutorial sheet 5.pdf", detail: "Added to MT 211 Linear Algebra · 4 pages" },
    { id: "a3", at: now - 26 * h, workspaceId: "ws_personal", kind: "chat", title: "Planned a weekend in Zanzibar", detail: "Conversation “Weekend in Zanzibar” · Core model" },
    { id: "a4", at: now - 3 * d, workspaceId: "ws_work", kind: "chat", title: "Drafted a proposal outline", detail: "Conversation “Proposal outline for Kilima Coffee”" },
    { id: "a5", at: now - 6 * d, workspaceId: "ws_university", kind: "memory", title: "Saved a memory", detail: "“Linear Algebra exam is on 18 December.”" },
    { id: "a6", at: now - 12 * d, workspaceId: "ws_work", kind: "workspace", title: "Created workspace Freelance", detail: "Personality Atlas · Concise · Swift model" },
  ];

  const notifications: Notification[] = [
    { id: "n1", title: "Exam in 12 days", body: "Linear Algebra — 2 topics left to revise.", at: now - 30 * m, read: false, to: "/university" },
    { id: "n2", title: "Revision notes ready", body: "Simulated notes for Lecture 07 are ready to review.", at: now - 5 * h, read: false, to: "/university" },
    { id: "n3", title: "New memory saved", body: "“Linear Algebra exam is on 18 December.”", at: now - 6 * d, read: true, to: "/memory" },
  ];

  return {
    version: 1,
    activeWorkspaceId: "ws_university",
    activeConversationId: "c_1",
    sidebarCollapsed: false,
    workspaces: ws,
    conversations,
    memories,
    integrations,
    courses,
    activity,
    notifications,
    settings: {
      profile: { name: "Amani Juma", email: "amani@example.com", university: "University of Dar es Salaam", bio: "" },
      appearance: { accent: "silver", density: "comfortable", textSize: "default", reduceMotion: false },
      notifications: { reminders: true, studyDigest: true, aiUpdates: false, email: false, quietHours: true, quietStart: "22:00", quietEnd: "07:00" },
      privacy: { memoryEnabled: true, saveHistory: true, analytics: false, retention: "90" },
      permissions: { crossWorkspaceMemory: true, toolsNeedConfirm: true, allowFileAccess: true },
      ai: { defaultModel: "core", responseLength: "medium", creativity: 40, voice: "aurora", autoTitle: true },
    },
  };
}
