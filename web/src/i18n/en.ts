/** English UI strings — the reference dictionary. Every other locale must have the same keys. */
export const en = {
  app: {
    name: "NIGHTFALL",
    tagline: "One intelligence. Multiple workspaces.",
    milestone: "Foundation build · M0",
  },
  nav: {
    dashboard: "Dashboard",
    workspaces: "Workspaces",
    assistant: "Assistant",
    library: "Library",
    settings: "Settings",
    designSystem: "Design system",
    openMenu: "Open navigation",
    closeMenu: "Close navigation",
    primary: "Primary",
  },
  switcher: {
    label: "Workspace",
    none: "No workspace yet",
    hint: "Workspaces arrive in M2",
  },
  status: {
    available: "Available",
    planned: "Planned",
    comingIn: "Coming in {milestone}",
    notSignedIn: "Not signed in",
  },
  dashboard: {
    greeting: "Good to see you.",
    intro:
      "This is the NIGHTFALL foundation. The interface, design system and navigation are in place; accounts, workspaces and AI are built next, one milestone at a time.",
    workspacesTitle: "Your workspaces",
    workspacesEmpty: "You have no workspaces yet.",
    workspacesEmptyHint:
      "Each workspace keeps its own documents, tasks, conversations and AI instructions — isolated by default.",
    templatesTitle: "Workspace templates",
    roadmapTitle: "Build progress",
    contextTitle: "Privacy by default",
    contextBody:
      "The assistant will only see the active workspace unless you explicitly connect others for a conversation.",
  },
  workspaces: {
    title: "Workspaces",
    intro: "Create a separate space for each part of your life. Nothing is shared between them unless you allow it.",
    create: "Create workspace",
    templates: "Templates",
  },
  assistant: {
    title: "Assistant",
    body: "Workspace-aware AI chat with cited answers from your own documents. A monthly spending cap is enforced before every request.",
  },
  library: {
    title: "Library",
    body: "Upload lecture notes, papers and past exams once. Search them and ask questions with page-level citations.",
  },
  settings: {
    title: "Settings",
    body: "Profile, language, sessions, AI model and monthly budget.",
    language: "Language",
    aiModel: "Default AI model",
    budget: "Monthly AI budget",
  },
  roadmap: {
    m0: "Foundation & design system",
    m1: "Accounts & sign-in",
    m2: "Workspaces & isolation",
    m3: "AI assistant & usage limits",
    m4: "University: courses & deadlines",
    m5: "Documents & search",
    m6: "Cited tutoring",
    m7: "Notes, flashcards & quizzes",
    m8: "Study planner",
  },
  notFound: {
    title: "Page not found",
    body: "This page doesn't exist, or you don't have access to it.",
    back: "Back to dashboard",
  },
} as const;

/** Same shape as `en`, but any string values (so translations type-check). */
type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };
export type Dictionary = Widen<typeof en>;
