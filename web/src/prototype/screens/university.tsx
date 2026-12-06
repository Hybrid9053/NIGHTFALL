"use client";

import { useMemo, useRef, useState, type DragEvent } from "react";
import { WORKSPACE_COLORS, uid, type Course, type CourseDoc } from "../data";
import { Icon } from "../icons";
import { useNavigate } from "../nav";
import { simulatedNotes, simulatedQuestions } from "../sim";
import { daysUntil, fileSize, timeAgo, useStore } from "../store";
import { Button, ConfirmDialog, Dialog, Empty, Field, IconButton, Menu, PageTitle, Panel, Pill, SearchInput, SimBadge, Skeleton, Tabs, TextInput, cx } from "../ui";

const ACCEPT = [".pdf", ".doc", ".docx", ".ppt", ".pptx", ".txt", ".md", ".png", ".jpg", ".jpeg"];
const MAX_BYTES = 50 * 1024 * 1024;

const progressOf = (c: Course) => (c.topics.length ? Math.round((c.topics.filter((t) => t.done).length / c.topics.length) * 100) : 0);

export function UniversityScreen() {
  const { state } = useStore();
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const course = state.courses.find((c) => c.id === openId) ?? null;

  const t = q.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!t) return null;
    const out: { course: Course; where: string }[] = [];
    state.courses.forEach((c) => {
      if (`${c.code} ${c.name} ${c.lecturer}`.toLowerCase().includes(t)) out.push({ course: c, where: "Course" });
      c.topics.filter((x) => x.name.toLowerCase().includes(t)).forEach((x) => out.push({ course: c, where: `Topic · ${x.name}` }));
      c.documents.filter((d) => d.name.toLowerCase().includes(t)).forEach((d) => out.push({ course: c, where: `Document · ${d.name}` }));
      c.notes?.sections.forEach((s) => s.points.filter((p) => p.toLowerCase().includes(t)).forEach((p) => out.push({ course: c, where: `Notes · ${p.slice(0, 60)}` })));
    });
    return out;
  }, [t, state.courses]);

  if (course) return <CourseDetail course={course} onBack={() => setOpenId(null)} />;

  const docs = state.courses.reduce((n, c) => n + c.documents.length, 0);
  const allTopics = state.courses.flatMap((c) => c.topics);
  const overall = allTopics.length ? Math.round((allTopics.filter((x) => x.done).length / allTopics.length) * 100) : 0;
  const next = [...state.courses].filter((c) => daysUntil(c.examDate) >= 0).sort((a, b) => a.examDate.localeCompare(b.examDate))[0];

  return (
    <div>
      <PageTitle
        title="University"
        description="Your courses, lecture documents and exam preparation in one place."
        actions={
          <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
            New course
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { k: "Courses", v: String(state.courses.length) },
          { k: "Documents", v: String(docs) },
          { k: "Topics revised", v: `${overall}%` },
          { k: "Next exam", v: next ? `${daysUntil(next.examDate)} days` : "—", sub: next?.name },
        ].map((s) => (
          <Panel key={s.k} className="p-4">
            <p className="text-2xl font-light text-white">{s.v}</p>
            <p className="text-[13px] text-text-soft">{s.k}{s.sub ? ` · ${s.sub}` : ""}</p>
          </Panel>
        ))}
      </div>

      <SearchInput value={q} onChange={setQ} placeholder="Search courses, topics, documents and notes" label="Search course content" className="mb-6" />

      {matches ? (
        matches.length === 0 ? (
          <Empty icon="search" title={`Nothing found for “${q}”`} body="Try a topic name, a course code or part of a document name." />
        ) : (
          <ul aria-label="Search results" className="space-y-2">
            {matches.map((m, i) => (
              <li key={i}>
                <button type="button" onClick={() => setOpenId(m.course.id)} className="nf-card flex w-full items-center gap-3 p-4 text-left hover:border-hairline-strong">
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: m.course.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] text-white">{m.course.code} · {m.course.name}</span>
                    <span className="block truncate text-[13px] text-text-soft">{m.where}</span>
                  </span>
                  <Icon name="chevronRight" size={16} className="text-text-soft" />
                </button>
              </li>
            ))}
          </ul>
        )
      ) : state.courses.length === 0 ? (
        <Empty icon="graduation" title="Add your first course" body="Create a course, then upload lecture notes to generate revision notes and practice questions." action={<Button variant="primary" icon="plus" onClick={() => setCreating(true)}>New course</Button>} />
      ) : (
        <ul aria-label="Courses" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {state.courses.map((c) => {
            const pct = progressOf(c);
            const days = daysUntil(c.examDate);
            return (
              <li key={c.id}>
                <button type="button" onClick={() => setOpenId(c.id)} className="nf-card group flex h-full w-full flex-col p-5 text-left transition-colors hover:border-hairline-strong">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-semibold tracking-[0.16em]" style={{ color: c.color }}>{c.code}</span>
                    <Pill tone={days < 0 ? "neutral" : days <= 14 ? "warn" : "neutral"}>{days < 0 ? "Exam passed" : `Exam in ${days} d`}</Pill>
                  </div>
                  <h2 className="mt-3 text-xl font-light text-white">{c.name}</h2>
                  <p className="text-[13px] text-text-soft">{c.lecturer}</p>
                  <div className="mt-6 flex items-center gap-3 text-xs text-text-soft">
                    <span className="flex items-center gap-1.5"><Icon name="file" size={13} />{c.documents.length} docs</span>
                    <span className="flex items-center gap-1.5"><Icon name="list" size={13} />{c.topics.length} topics</span>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-raised" role="progressbar" aria-label={`${c.name} progress`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: c.color }} />
                    </div>
                    <span className="text-xs text-platinum">{pct}%</span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <CourseDialog open={creating} onClose={() => setCreating(false)} onCreated={(id) => setOpenId(id)} />
    </div>
  );
}

function CourseDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { update, toast, log, state } = useStore();
  const [f, setF] = useState({ code: "", name: "", lecturer: "", examDate: "", color: WORKSPACE_COLORS[1] });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const close = () => {
    setF({ code: "", name: "", lecturer: "", examDate: "", color: WORKSPACE_COLORS[1] });
    setErrs({});
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title="New course"
      footer={
        <>
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button variant="primary" type="submit" form="course-form">Create course</Button>
        </>
      }
    >
      <form
        id="course-form"
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          const er: Record<string, string> = {};
          if (f.name.trim().length < 2) er.name = "Enter the course name.";
          if (!f.code.trim()) er.code = "Enter the course code, e.g. CS 101.";
          else if (state.courses.some((c) => c.code.toLowerCase() === f.code.trim().toLowerCase())) er.code = "A course with this code already exists.";
          if (!f.examDate) er.examDate = "Choose the exam date.";
          else if (daysUntil(f.examDate) < 0) er.examDate = "The exam date must be today or later.";
          setErrs(er);
          if (Object.keys(er).length) return;
          const id = uid("co");
          update((s) =>
            void s.courses.push({ id, code: f.code.trim().toUpperCase(), name: f.name.trim(), lecturer: f.lecturer.trim() || "Lecturer not set", color: f.color, examDate: f.examDate, topics: [], documents: [] }),
          );
          log({ kind: "course", title: `Created course ${f.code.trim().toUpperCase()}`, detail: f.name.trim(), workspaceId: state.workspaces.find((w) => w.id === "ws_university")?.id });
          toast(`Course “${f.name.trim()}” created`);
          close();
          onCreated(id);
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[140px_1fr]">
          <Field label="Code" htmlFor="c-code" error={errs.code}>
            <TextInput id="c-code" data-autofocus value={f.code} invalid={!!errs.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="CS 101" />
          </Field>
          <Field label="Course name" htmlFor="c-name" error={errs.name}>
            <TextInput id="c-name" value={f.name} invalid={!!errs.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Introduction to Programming" />
          </Field>
        </div>
        <Field label="Lecturer (optional)" htmlFor="c-lect">
          <TextInput id="c-lect" value={f.lecturer} onChange={(e) => setF({ ...f, lecturer: e.target.value })} />
        </Field>
        <Field label="Exam date" htmlFor="c-exam" error={errs.examDate}>
          <TextInput id="c-exam" type="date" value={f.examDate} invalid={!!errs.examDate} onChange={(e) => setF({ ...f, examDate: e.target.value })} className="[color-scheme:dark]" />
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-platinum">Colour</legend>
          <div className="flex flex-wrap gap-2">
            {WORKSPACE_COLORS.map((c) => (
              <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={f.color === c} onClick={() => setF({ ...f, color: c })} className={cx("grid size-11 place-items-center rounded-full border-2", f.color === c ? "border-white" : "border-transparent")}>
                <span className="size-6 rounded-full" style={{ background: c }} />
              </button>
            ))}
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}

type CTab = "overview" | "documents" | "notes" | "practice";

function CourseDetail({ course, onBack }: { course: Course; onBack: () => void }) {
  const { update, toast, log } = useStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState<CTab>("overview");
  const [deleting, setDeleting] = useState(false);
  const [newTopic, setNewTopic] = useState("");
  const [topicErr, setTopicErr] = useState<string>();
  const [generating, setGenerating] = useState<"notes" | "questions" | null>(null);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pct = progressOf(course);
  const days = daysUntil(course.examDate);

  const edit = (fn: (c: Course) => void) =>
    update((s) => {
      const c = s.courses.find((x) => x.id === course.id);
      if (c) fn(c);
    });

  const addFiles = (list: FileList | null) => {
    if (!list || !list.length) return;
    const ok: CourseDoc[] = [];
    for (const f of Array.from(list)) {
      const ext = `.${f.name.split(".").pop()?.toLowerCase()}`;
      if (!ACCEPT.includes(ext)) {
        toast(`“${f.name}” isn't a supported type. Use PDF, Word, PowerPoint, text or images.`, "danger");
        continue;
      }
      if (f.size > MAX_BYTES) {
        toast(`“${f.name}” is larger than 50 MB.`, "danger");
        continue;
      }
      ok.push({ id: uid("d"), name: f.name, size: f.size, type: f.type || ext, addedAt: Date.now(), status: "processing", pages: Math.max(1, Math.round(f.size / 90_000)) });
    }
    if (fileRef.current) fileRef.current.value = "";
    if (!ok.length) return;
    edit((c) => void c.documents.unshift(...ok));
    ok.forEach((d) => log({ kind: "document", title: `Uploaded ${d.name}`, detail: `Added to ${course.code} ${course.name} · ${fileSize(d.size)}` }));
    toast(ok.length === 1 ? `“${ok[0].name}” uploaded` : `${ok.length} documents uploaded`);
    setTab("documents");
    setTimeout(() => edit((c) => c.documents.forEach((d) => ok.some((o) => o.id === d.id) && (d.status = "ready"))), 1600);
  };

  const generate = (kind: "notes" | "questions") => {
    setGenerating(kind);
    setTimeout(() => {
      edit((c) => {
        if (kind === "notes") c.notes = simulatedNotes(c);
        else c.questions = simulatedQuestions(c);
      });
      setGenerating(null);
      log({ kind: "course", title: kind === "notes" ? `Generated revision notes for ${course.code}` : `Generated practice questions for ${course.code}`, detail: "Simulated — produced locally from course topics" });
      toast(kind === "notes" ? "Revision notes ready (simulated)" : "Practice questions ready (simulated)");
    }, 1400);
  };

  const answered = course.questions?.filter((q) => q.chosen !== undefined) ?? [];
  const correct = answered.filter((q) => q.chosen === q.answer).length;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-4">
        <ol className="flex items-center gap-1.5 text-sm text-text-soft">
          <li>
            <button type="button" onClick={onBack} className="flex items-center gap-1.5 rounded-md px-1 hover:text-platinum">
              <Icon name="arrowLeft" size={15} /> University
            </button>
          </li>
          <li aria-hidden="true"><Icon name="chevronRight" size={14} /></li>
          <li aria-current="page" className="truncate text-platinum">{course.code}</li>
        </ol>
      </nav>
      <PageTitle
        eyebrow={<span className="text-xs font-semibold tracking-[0.18em]" style={{ color: course.color }}>{course.code}</span>}
        title={course.name}
        description={`${course.lecturer} · ${days < 0 ? "Exam passed" : `Exam in ${days} days`} · ${pct}% revised`}
        actions={
          <>
            <Button variant="secondary" icon="chat" onClick={() => { update((s) => { const uni = s.workspaces.find((w) => w.id === "ws_university"); if (uni) s.activeWorkspaceId = uni.id; s.activeConversationId = null; }); navigate(`/assistant?q=${encodeURIComponent(`Help me revise ${course.name}`)}`); }}>
              Ask tutor
            </Button>
            <Button variant="primary" icon="upload" onClick={() => fileRef.current?.click()}>
              Upload
            </Button>
            <Menu
              label="Course actions"
              items={[{ label: "Delete course", icon: "trash", danger: true, onSelect: () => setDeleting(true) }]}
              trigger={({ toggle, ref, props }) => <IconButton ref={ref} icon="more" label="Course actions" onClick={toggle} {...props} />}
            />
          </>
        }
      />
      <input ref={fileRef} type="file" multiple accept={ACCEPT.join(",")} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => addFiles(e.target.files)} data-testid="course-file" />

      <Tabs<CTab>
        label="Course sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "documents", label: "Documents", count: course.documents.length },
          { value: "notes", label: "Revision notes" },
          { value: "practice", label: "Practice" },
        ]}
      />
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-6">
        {tab === "overview" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
            <Panel>
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-text-soft">Topics</h2>
              {course.topics.length === 0 && <p className="mb-3 text-sm text-text-soft">No topics yet. Add the topics from your course outline to track progress.</p>}
              <ul className="divide-y divide-hairline">
                {course.topics.map((t) => (
                  <li key={t.id} className="flex items-center gap-3">
                    <label className="flex min-h-12 flex-1 cursor-pointer items-center gap-3">
                      <input type="checkbox" checked={t.done} onChange={(e) => { edit((c) => { const x = c.topics.find((y) => y.id === t.id); if (x) x.done = e.target.checked; }); toast(e.target.checked ? `“${t.name}” marked as revised` : `“${t.name}” marked as not revised`, "info"); }} className="size-4 accent-[#c0c0c0]" />
                      <span className={cx("text-[15px]", t.done ? "text-text-soft line-through" : "text-platinum")}>{t.name}</span>
                    </label>
                    <IconButton icon="trash" size={15} label={`Remove topic ${t.name}`} onClick={() => edit((c) => void (c.topics = c.topics.filter((x) => x.id !== t.id)))} className="size-9" />
                  </li>
                ))}
              </ul>
              <form
                noValidate
                className="mt-3 flex items-start gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = newTopic.trim();
                  if (n.length < 2) return setTopicErr("Enter a topic name.");
                  setTopicErr(undefined);
                  edit((c) => void c.topics.push({ id: uid("t"), name: n, done: false }));
                  setNewTopic("");
                  toast("Topic added");
                }}
              >
                <div className="flex-1">
                  <label htmlFor="new-topic" className="sr-only">New topic</label>
                  <TextInput id="new-topic" value={newTopic} invalid={!!topicErr} onChange={(e) => setNewTopic(e.target.value)} placeholder="Add a topic, e.g. Recursion" />
                  {topicErr && <p id="new-topic-err" role="alert" className="mt-1 text-[13px] text-danger">{topicErr}</p>}
                </div>
                <Button type="submit" icon="plus">Add</Button>
              </form>
            </Panel>
            <Panel className="flex flex-col items-center text-center">
              <ProgressRing pct={pct} color={course.color} />
              <p className="mt-3 text-sm text-platinum">{course.topics.filter((t) => t.done).length} of {course.topics.length} topics revised</p>
              <p className="mt-1 text-[13px] text-text-soft">{days < 0 ? "Exam date has passed" : `${days} days until the exam`}</p>
              <div className="mt-5 grid grid-cols-1 w-full gap-2">
                <Button variant="secondary" icon="book" onClick={() => setTab("notes")}>Revision notes</Button>
                <Button variant="secondary" icon="target" onClick={() => setTab("practice")}>Practice questions</Button>
              </div>
            </Panel>
          </div>
        )}

        {tab === "documents" && (
          <div className="space-y-4">
            <div
              onDragOver={(e: DragEvent) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e: DragEvent) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
              className={cx("flex flex-col items-center rounded-[var(--radius-lg)] border border-dashed px-6 py-10 text-center transition-colors", drag ? "border-silver bg-surface-raised" : "border-hairline-strong")}
            >
              <Icon name="upload" size={24} className="text-silver" />
              <p className="mt-3 text-[15px] text-platinum">Drop lecture files here</p>
              <p className="mt-1 text-[13px] text-text-soft">PDF, Word, PowerPoint, text or images · up to 50 MB each</p>
              <Button variant="secondary" icon="paperclip" className="mt-4" onClick={() => fileRef.current?.click()}>Choose files</Button>
              <p className="mt-4 flex items-center gap-2 text-xs text-text-soft"><SimBadge label="Simulated processing" /> Files stay on your device; only their name and size are saved.</p>
            </div>
            {course.documents.length === 0 ? (
              <p className="py-6 text-center text-sm text-text-soft">No documents yet.</p>
            ) : (
              <ul aria-label="Documents" className="space-y-2">
                {course.documents.map((d) => (
                  <li key={d.id} className="nf-card flex items-center gap-3 p-3 pl-4">
                    <Icon name="file" size={20} className="shrink-0 text-silver" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] text-platinum">{d.name}</p>
                      <p className="text-xs text-text-soft">{fileSize(d.size)} · {d.pages} pages · {timeAgo(d.addedAt)}</p>
                    </div>
                    {d.status === "processing" ? (
                      <span className="flex items-center gap-2 text-xs text-text-soft" role="status"><span className="nf-spin size-3.5 rounded-full border-2 border-text-soft border-t-transparent" aria-hidden="true" /> Processing…</span>
                    ) : (
                      <Pill tone="success">Ready</Pill>
                    )}
                    <IconButton icon="trash" size={15} label={`Remove ${d.name}`} onClick={() => { const snap = d; edit((c) => void (c.documents = c.documents.filter((x) => x.id !== d.id))); toast(`Removed “${d.name}”`, "success", { label: "Undo", run: () => edit((c) => void c.documents.unshift(snap)) }); }} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "notes" && (
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <SimBadge label="Simulated AI" />
              <p className="flex-1 text-[13px] text-text-soft">Notes are built locally from your topics and document names — document text isn&apos;t read in this prototype.</p>
              <Button variant={course.notes ? "secondary" : "primary"} icon={course.notes ? "refresh" : "sparkles"} disabled={generating !== null} onClick={() => generate("notes")}>
                {course.notes ? "Regenerate" : "Generate revision notes"}
              </Button>
            </div>
            {generating === "notes" ? (
              <div aria-busy="true" aria-label="Generating notes" className="space-y-3">
                <Skeleton className="h-5 w-48" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-5 w-40 mt-6" /><Skeleton className="h-4 w-4/6" />
              </div>
            ) : course.notes ? (
              <Panel className="space-y-6">
                {course.notes.sections.map((s) => (
                  <section key={s.heading}>
                    <h3 className="mb-2 text-[15px] text-white">{s.heading}</h3>
                    <ul className="space-y-1.5">
                      {s.points.map((p) => (
                        <li key={p} className="flex gap-2.5 text-[15px] leading-relaxed text-platinum"><span aria-hidden="true" className="mt-[10px] size-1 shrink-0 rounded-full bg-silver" />{p}</li>
                      ))}
                    </ul>
                  </section>
                ))}
                <p className="text-xs text-text-muted">Generated {timeAgo(course.notes.generatedAt)}</p>
              </Panel>
            ) : (
              <Empty icon="book" title="No revision notes yet" body="Generate a summary of what to focus on, based on your topics and uploaded documents." />
            )}
          </div>
        )}

        {tab === "practice" && (
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <SimBadge label="Sample questions" />
              <p className="flex-1 text-[13px] text-text-soft">{course.questions ? `Score: ${correct} of ${answered.length} answered correctly` : "Questions are generated locally from your topics."}</p>
              <Button variant={course.questions ? "secondary" : "primary"} icon={course.questions ? "refresh" : "target"} disabled={generating !== null} onClick={() => generate("questions")}>
                {course.questions ? "New set" : "Generate practice questions"}
              </Button>
            </div>
            {generating === "questions" ? (
              <div aria-busy="true" aria-label="Generating questions" className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
            ) : course.questions ? (
              <ol className="space-y-4">
                {course.questions.map((qq, i) => (
                  <li key={qq.id}>
                    <Panel>
                      <fieldset>
                        <legend className="mb-3 text-[15px] text-white">{i + 1}. {qq.question}</legend>
                        <div className="grid grid-cols-1 gap-2">
                          {qq.options.map((o, j) => {
                            const chosen = qq.chosen === j;
                            const done = qq.chosen !== undefined;
                            const right = j === qq.answer;
                            return (
                              <label key={o} className={cx("flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] border px-3 py-2 text-sm transition-colors", done && right ? "border-success/60 text-success" : chosen ? "border-danger/60 text-danger" : "border-hairline-strong text-platinum hover:border-silver/60")}>
                                <input type="radio" name={qq.id} checked={chosen} disabled={done} onChange={() => edit((c) => { const x = c.questions?.find((y) => y.id === qq.id); if (x) x.chosen = j; })} className="accent-[#c0c0c0]" />
                                <span className="flex-1">{o}</span>
                                {done && right && <Icon name="check" size={16} />}
                              </label>
                            );
                          })}
                        </div>
                        {qq.chosen !== undefined && <p role="status" className="mt-3 text-[13px] text-text-soft">{qq.chosen === qq.answer ? "Correct — well done." : "Not quite. The correct answer is highlighted."}</p>}
                      </fieldset>
                    </Panel>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty icon="target" title="No practice questions yet" body="Generate a short multiple-choice set to check your understanding." />
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={`Delete ${course.code}?`}
        body="The course, its document list, notes and questions will be removed from this browser."
        confirmLabel="Delete course"
        onConfirm={() => {
          update((s) => void (s.courses = s.courses.filter((c) => c.id !== course.id)));
          toast(`Course ${course.code} deleted`);
          setDeleting(false);
          onBack();
        }}
      />
    </div>
  );
}

function ProgressRing({ pct, color }: { pct: number; color: string }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-32" role="img" aria-label={`${pct}% revised`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#262626" strokeWidth="5" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} className="transition-[stroke-dashoffset] duration-500" />
      </svg>
      <span className="absolute inset-0 grid grid-cols-1 place-items-center text-2xl font-light text-white">{pct}%</span>
    </div>
  );
}
