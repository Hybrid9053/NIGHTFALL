import { MODELS, uid, type Attachment, type Course, type ModelId, type PracticeQuestion, type Settings, type Workspace } from "./data";

/* ------------------------------------------------------------------ *
 * Local simulations. Deterministic text generators — no network,
 * no AI provider. Clearly labelled as simulated in the UI.
 * ------------------------------------------------------------------ */

function pick<T>(list: T[], seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

export function simulatedReply(input: {
  text: string;
  workspace: Workspace;
  model: ModelId;
  attachments?: Attachment[];
  length: Settings["ai"]["responseLength"];
  memories: string[];
}): string {
  const { text, workspace, model, attachments, length, memories } = input;
  const q = text.toLowerCase();
  const tone = workspace.personality.tone;
  const parts: string[] = [];

  const opener: Record<typeof tone, string[]> = {
    balanced: ["Here's a clear way to approach it.", "Good question — here's what I'd suggest.", "Let's break this down."],
    concise: ["In short:", "Quick answer:", "Key points:"],
    warm: ["Happy to help with this!", "You're on the right track — let's go step by step.", "Great thing to ask about."],
    socratic: ["Let's reason through it together.", "Before I answer fully, consider this.", "Let's build this up from what you know."],
  };
  parts.push(pick(opener[tone], text));

  if (attachments?.length) {
    parts.push(
      `I've noted ${attachments.length === 1 ? `“${attachments[0].name}”` : `${attachments.length} files`}. In this prototype file contents are not read — a real version would cite passages from ${attachments.length === 1 ? "it" : "them"}.`,
    );
  }

  if (/summar|tl;?dr|recap/.test(q)) {
    parts.push("**Summary**\n• The main idea in one sentence\n• Two or three supporting points\n• What it means for you next");
  } else if (/plan|schedule|week|organi[sz]e/.test(q)) {
    parts.push("**A simple plan**\n• Today — pick the single most important thing and do it first\n• Tomorrow — review and fill the gaps\n• This week — one longer focused session, then a short review");
  } else if (/explain|what is|what are|how does|why/.test(q)) {
    parts.push("**The idea**\nStart with a concrete example, then name the pattern. Once the example feels obvious, the definition usually does too.\n\n• Example first\n• Then the rule\n• Then one practice question");
  } else if (/quiz|question|test me|practice/.test(q)) {
    parts.push("**Practice**\n1. State the definition in your own words.\n2. Give one example and one non-example.\n3. Solve a small problem without notes, then check.");
  } else if (/email|reply|message|draft/.test(q)) {
    parts.push("**Draft**\nHi —\n\nThanks for your message. I've looked at this and can get back to you with details by Thursday. Let me know if anything changes before then.\n\nBest regards");
  } else if (/hello|hi|hey|habari|mambo/.test(q)) {
    parts.push(`I'm ${workspace.personality.name}, your assistant in the ${workspace.name} workspace. What would you like to do today?`);
  } else {
    parts.push("• What you're asking, restated simply\n• The most useful next step\n• One thing to watch out for");
  }

  if (length === "detailed" || model === "deep") {
    parts.push("**Going deeper**\nI'd check assumptions first, compare two possible approaches, and pick the one that is easier to verify.");
  }
  if (memories.length && length !== "short") {
    parts.push(`_Using memory:_ ${memories[0]}`);
  }
  if (tone === "socratic") parts.push("What do you think the first step should be?");
  if (length === "short") return parts.slice(0, 2).join("\n\n");
  return parts.join("\n\n") + `\n\n— ${MODELS[model].label} · simulated`;
}

export function titleFrom(text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "New conversation";
  const t = clean.length > 42 ? `${clean.slice(0, 40).trim()}…` : clean;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function simulatedNotes(course: Course) {
  const docs = course.documents.filter((d) => d.status === "ready");
  const remaining = course.topics.filter((t) => !t.done);
  return {
    generatedAt: Date.now(),
    sections: [
      {
        heading: "What this course covers",
        points: course.topics.map((t) => `${t.name}${t.done ? " — revised" : ""}`),
      },
      {
        heading: "Focus next",
        points: remaining.length
          ? remaining.map((t) => `${t.name}: re-read the lecture slides, then do three practice problems.`)
          : ["All topics revised — move on to timed past papers."],
      },
      {
        heading: "From your documents",
        points: docs.length
          ? docs.map((d) => `${d.name} (${d.pages} pages) — key definitions and worked examples would be extracted here.`)
          : ["Upload lecture documents to include them in your notes."],
      },
    ],
  };
}

export function simulatedQuestions(course: Course): PracticeQuestion[] {
  const bank: Record<string, [string, string[], number][]> = {
    default: [
      ["Which study method usually improves long-term recall the most?", ["Re-reading notes", "Active recall practice", "Highlighting", "Copying slides"], 1],
      ["Before an exam, the best use of the last day is…", ["Learning new topics", "Light review and rest", "An all-night session", "Skipping meals"], 1],
    ],
  };
  const topicQs: [string, string[], number][] = course.topics.slice(0, 3).map((t) => [
    `Which statement best describes “${t.name}”?`,
    [`A core idea of ${course.name} covered under ${t.name}`, "An unrelated topic from another course", "Only relevant in lab work", "Not examined this semester"],
    0,
  ]);
  return [...topicQs, ...bank.default].map(([question, options, answer]) => ({ id: uid("q"), question, options, answer }));
}
