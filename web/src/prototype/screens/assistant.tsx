"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MODELS, uid, type Attachment, type Conversation, type Message, type ModelId } from "../data";
import { Icon } from "../icons";
import { consumeParam } from "../nav";
import { simulatedReply, titleFrom } from "../sim";
import { fileSize, timeAgo, useActiveWorkspace, useStore } from "../store";
import { Button, ConfirmDialog, Dialog, Field, IconButton, Menu, RichText, SearchInput, SimBadge, TextInput, cx } from "../ui";

const SUGGESTIONS = ["Explain eigenvalues with an example", "Make a 3-day revision plan", "Summarise my last lecture", "Draft a polite email to my lecturer"];
const VOICE_SAMPLES = ["What should I revise first for Linear Algebra?", "Remind me what we planned for the weekend.", "Give me three practice questions on graphs."];

export function AssistantScreen() {
  const { state, update, toast, log } = useStore();
  const ws = useActiveWorkspace();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [thinking, setThinking] = useState(false);
  const [reveal, setReveal] = useState<{ id: string; n: number } | null>(null);
  const [failed, setFailed] = useState<{ text: string; files: Attachment[] } | null>(null);
  const [voice, setVoice] = useState(false);
  const [renaming, setRenaming] = useState<Conversation | null>(null);
  const [deleting, setDeleting] = useState<Conversation | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const convs = useMemo(
    () =>
      state.conversations
        .filter((c) => c.workspaceId === ws.id)
        .filter((c) => !filter.trim() || `${c.title} ${c.messages.map((m) => m.text).join(" ")}`.toLowerCase().includes(filter.trim().toLowerCase()))
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [state.conversations, ws.id, filter],
  );
  const conv = state.conversations.find((c) => c.id === state.activeConversationId && c.workspaceId === ws.id) ?? null;
  const model: ModelId = ws.model;
  const busy = thinking || reveal !== null;

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Reveal animation for the newest assistant message ("streaming", simulated).
  useEffect(() => {
    if (!reveal) return;
    const msg = state.conversations.flatMap((c) => c.messages).find((m) => m.id === reveal.id);
    if (!msg) return;
    if (reveal.n >= msg.text.length) {
      const t = setTimeout(() => setReveal(null), 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setReveal({ id: reveal.id, n: reveal.n + 5 }), state.settings.appearance.reduceMotion ? 0 : 14);
    return () => clearTimeout(t);
  }, [reveal, state.conversations, state.settings.appearance.reduceMotion]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [conv?.messages.length, thinking, reveal?.n]);

  const visibleMemories = useCallback(
    () =>
      state.settings.privacy.memoryEnabled
        ? state.memories
            .filter((m) => m.workspaceId === ws.id || (state.settings.permissions.crossWorkspaceMemory && (m.sharing === "all" || (Array.isArray(m.sharing) && m.sharing.includes(ws.id)))))
            .map((m) => m.text)
        : [],
    [state.memories, state.settings, ws.id],
  );

  const send = useCallback(
    (text: string, attachments: Attachment[] = []) => {
      const t = text.trim();
      if ((!t && !attachments.length) || busy) return;
      setFailed(null);
      let convId = state.activeConversationId && state.conversations.some((c) => c.id === state.activeConversationId && c.workspaceId === ws.id) ? state.activeConversationId : null;
      const isNew = !convId;
      const userMsg: Message = { id: uid("m"), role: "user", text: t || "(attachment)", at: Date.now(), attachments: attachments.length ? attachments : undefined };
      if (!convId) convId = uid("c");
      const id = convId;
      update((s) => {
        let c = s.conversations.find((x) => x.id === id);
        if (!c) {
          c = { id, workspaceId: ws.id, title: s.settings.ai.autoTitle ? titleFrom(t || attachments[0]?.name || "") : "New conversation", messages: [], updatedAt: Date.now() };
          s.conversations.unshift(c);
        }
        c.messages.push(userMsg);
        c.updatedAt = Date.now();
        s.activeConversationId = id;
      });
      if (isNew) log({ kind: "chat", title: `Started “${titleFrom(t || attachments[0]?.name || "")}”`, detail: `${MODELS[model].label} model · ${ws.name}` });
      setDraft("");
      setFiles([]);
      setThinking(true);
      timers.current.push(
        setTimeout(() => {
          setThinking(false);
          if (/simulate (an )?error/i.test(t)) {
            setFailed({ text: t, files: attachments });
            toast("The assistant couldn't answer. Your message is safe — try again.", "danger");
            return;
          }
          const reply: Message = {
            id: uid("m"),
            role: "assistant",
            model,
            at: Date.now(),
            text: simulatedReply({ text: t, workspace: ws, model, attachments, length: state.settings.ai.responseLength, memories: visibleMemories() }),
          };
          update((s) => {
            const c = s.conversations.find((x) => x.id === id);
            if (c) {
              c.messages.push(reply);
              c.updatedAt = Date.now();
            }
          });
          setReveal({ id: reply.id, n: 0 });
        }, 700 + Math.random() * 500),
      );
    },
    [busy, state.activeConversationId, state.conversations, state.settings.ai, update, ws, model, log, toast, visibleMemories],
  );

  // Prompt passed from Home (?q=…) is sent automatically once.
  const consumed = useRef(false);
  useEffect(() => {
    if (consumed.current) return;
    consumed.current = true;
    const q = consumeParam("q");
    if (q) {
      const t = setTimeout(() => send(q), 50);
      return () => clearTimeout(t);
    }
  }, [send]);

  const stop = () => {
    if (!reveal || !conv) return;
    const n = reveal.n;
    update((s) => {
      const m = s.conversations.find((c) => c.id === conv.id)?.messages.find((x) => x.id === reveal.id);
      if (m) m.text = `${m.text.slice(0, n)}…`;
    });
    setReveal(null);
    toast("Response stopped", "info");
  };

  const newConversation = () => {
    update((s) => void (s.activeConversationId = null));
    setHistoryOpen(false);
    setDraft("");
    setFiles([]);
    setFailed(null);
    setTimeout(() => taRef.current?.focus(), 20);
  };

  const onFiles = (list: FileList | null) => {
    if (!list) return;
    const next = Array.from(list).map((f) => ({ name: f.name, size: f.size, type: f.type || "file" }));
    const tooBig = next.filter((f) => f.size > 25 * 1024 * 1024);
    if (tooBig.length) toast(`${tooBig[0].name} is larger than 25 MB and was skipped`, "danger");
    setFiles((f) => [...f, ...next.filter((x) => x.size <= 25 * 1024 * 1024)].slice(0, 5));
    if (fileRef.current) fileRef.current.value = "";
  };

  const msgAction = (m: Message, kind: "copy" | "pin" | "up" | "down" | "delete" | "memory" | "regen") => {
    if (!conv) return;
    if (kind === "copy") {
      navigator.clipboard?.writeText(m.text.replace(/[*_]/g, "")).then(
        () => toast("Copied to clipboard"),
        () => toast("Couldn't copy — your browser blocked clipboard access", "danger"),
      );
      return;
    }
    if (kind === "memory") {
      update((s) => {
        s.memories.unshift({ id: uid("mem"), text: m.text.replace(/[*_]/g, "").slice(0, 200), category: "context", workspaceId: ws.id, sharing: "none", createdAt: Date.now() });
      });
      log({ kind: "memory", title: "Saved a memory from chat", detail: m.text.slice(0, 80) });
      toast("Saved to memory");
      return;
    }
    if (kind === "regen") {
      const idx = conv.messages.findIndex((x) => x.id === m.id);
      const prevUser = [...conv.messages.slice(0, idx)].reverse().find((x) => x.role === "user");
      const text = simulatedReply({ text: `${prevUser?.text ?? ""} again`, workspace: ws, model, length: state.settings.ai.responseLength, memories: visibleMemories() });
      update((s) => {
        const x = s.conversations.find((c) => c.id === conv.id)?.messages.find((y) => y.id === m.id);
        if (x) {
          x.text = text;
          x.at = Date.now();
          x.model = model;
        }
      });
      setReveal({ id: m.id, n: 0 });
      return;
    }
    update((s) => {
      const c = s.conversations.find((x) => x.id === conv.id);
      if (!c) return;
      const x = c.messages.find((y) => y.id === m.id);
      if (!x) return;
      if (kind === "pin") x.pinned = !x.pinned;
      if (kind === "up" || kind === "down") x.feedback = x.feedback === kind ? undefined : kind;
      if (kind === "delete") c.messages = c.messages.filter((y) => y.id !== m.id);
    });
    if (kind === "pin") toast(m.pinned ? "Unpinned" : "Pinned to the conversation");
    if (kind === "up" || kind === "down") toast("Thanks — feedback saved locally", "info");
    if (kind === "delete") toast("Message deleted");
  };

  const historyList = (
    <div className="flex h-full flex-col gap-3">
      <Button variant="primary" icon="plus" onClick={newConversation} className="w-full">
        New conversation
      </Button>
      <SearchInput value={filter} onChange={setFilter} placeholder="Search conversations" label="Search conversations" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {convs.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-text-soft">{filter ? "No conversations match." : `No conversations in ${ws.name} yet.`}</p>
        ) : (
          <ul className="space-y-0.5">
            {convs.map((c) => (
              <li key={c.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  aria-current={c.id === conv?.id ? "true" : undefined}
                  onClick={() => {
                    update((s) => void (s.activeConversationId = c.id));
                    setHistoryOpen(false);
                    setFailed(null);
                  }}
                  className={cx("min-w-0 flex-1 rounded-[12px] px-3 py-2.5 text-left transition-colors", c.id === conv?.id ? "bg-surface-raised text-white" : "text-text-soft hover:bg-surface hover:text-platinum")}
                >
                  <span className="block truncate text-sm">{c.title}</span>
                  <span className="block text-xs text-text-muted">{timeAgo(c.updatedAt)}</span>
                </button>
                <Menu
                  label={`Actions for ${c.title}`}
                  items={[
                    { label: "Rename", icon: "pencil", onSelect: () => setRenaming(c) },
                    { label: "Delete", icon: "trash", danger: true, onSelect: () => setDeleting(c) },
                  ]}
                  trigger={({ toggle, ref, props }) => <IconButton ref={ref} icon="more" label={`Actions for ${c.title}`} onClick={toggle} {...props} className="size-9" />}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );

  return (
    <div className="-mt-2 grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
      <aside aria-label="Conversation history" className="hidden lg:block">
        <div className="sticky top-24 h-[calc(100dvh-8rem)]">{historyList}</div>
      </aside>

      <section aria-label="Chat" className="flex min-h-[calc(100dvh-11rem)] min-w-0 flex-col lg:min-h-[calc(100dvh-8rem)]">
        {/* Chat header */}
        <div className="flex flex-wrap items-center gap-2 border-b border-hairline pb-3">
          <IconButton icon="list" label="Conversation history" onClick={() => setHistoryOpen(true)} className="lg:hidden" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-normal text-white">{conv?.title ?? "New conversation"}</h1>
            <p className="flex items-center gap-2 truncate text-xs text-text-soft">
              {ws.personality.name} · {ws.name}
            </p>
          </div>
          <SimBadge label="Simulated AI" />
          <Menu
            label="Choose model"
            header={<p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-text-soft">Model for {ws.name}</p>}
            items={(Object.keys(MODELS) as ModelId[]).map((id) => ({
              label: MODELS[id].label,
              hint: MODELS[id].blurb,
              checked: id === model,
              onSelect: () => {
                update((s) => {
                  const w = s.workspaces.find((x) => x.id === ws.id);
                  if (w) w.model = id;
                });
                toast(`${ws.name} now uses ${MODELS[id].label}`, "info");
              },
            }))}
            trigger={({ toggle, ref, props }) => (
              <button ref={ref} type="button" onClick={toggle} {...props} aria-label={`Model: ${MODELS[model].label}. Change model`} className="flex h-10 items-center gap-2 rounded-full border border-hairline-strong bg-surface px-3.5 text-sm text-platinum hover:border-silver/60">
                <Icon name="sparkles" size={15} className="text-[color:var(--nf-accent)]" />
                {MODELS[model].label}
                <Icon name="chevron" size={14} className="text-text-soft" />
              </button>
            )}
          />
          {conv && (
            <Menu
              label="Conversation actions"
              items={[
                { label: "New conversation", icon: "plus", onSelect: newConversation },
                { label: "Rename", icon: "pencil", onSelect: () => setRenaming(conv) },
                { label: "Delete conversation", icon: "trash", danger: true, onSelect: () => setDeleting(conv) },
              ]}
              trigger={({ toggle, ref, props }) => <IconButton ref={ref} icon="more" label="Conversation actions" onClick={toggle} {...props} />}
            />
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 py-6" aria-live="polite" aria-busy={busy}>
          {!conv || conv.messages.length === 0 ? (
            <div className="mx-auto flex max-w-xl flex-col items-center pt-6 text-center sm:pt-12">
              <span className="nf-orb mb-6 size-16 rounded-full" aria-hidden="true" />
              <h2 className="text-2xl font-light text-white">How can {ws.personality.name} help?</h2>
              <p className="mt-2 text-sm text-text-soft">
                Answers in this prototype are generated locally to show the experience. No AI service is connected.
              </p>
              <div className="mt-6 grid grid-cols-1 w-full gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)} className="rounded-[var(--radius-sm)] border border-hairline-strong px-4 py-3 text-left text-sm text-platinum transition-colors hover:border-silver/60 hover:bg-surface">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ol className="mx-auto max-w-3xl space-y-6">
              {conv.messages.map((m, i) => {
                const shown = reveal?.id === m.id ? m.text.slice(0, reveal.n) : m.text;
                const isLastAssistant = m.role === "assistant" && i === conv.messages.length - 1;
                return (
                  <li key={m.id} className={cx("group flex gap-3", m.role === "user" && "justify-end")}>
                    {m.role === "assistant" && <span aria-hidden="true" className="nf-orb mt-1 size-7 shrink-0 rounded-full" />}
                    <div className={cx("min-w-0", m.role === "user" ? "max-w-[85%]" : "flex-1")}>
                      <div
                        className={cx(
                          "text-[15px] leading-relaxed",
                          m.role === "user" ? "rounded-[20px] rounded-br-md bg-surface-raised px-4 py-3 text-platinum" : "text-platinum",
                          m.pinned && "ring-1 ring-[color:var(--nf-accent)]/40 rounded-[14px] p-3",
                        )}
                      >
                        <span className="sr-only">{m.role === "user" ? "You said:" : `${ws.personality.name} said:`}</span>
                        {m.attachments && (
                          <ul className="mb-2 flex flex-wrap gap-1.5">
                            {m.attachments.map((a) => (
                              <li key={a.name} className="flex items-center gap-1.5 rounded-full border border-hairline-strong px-2.5 py-1 text-xs text-text-soft">
                                <Icon name="file" size={12} /> {a.name} · {fileSize(a.size)}
                              </li>
                            ))}
                          </ul>
                        )}
                        {m.role === "assistant" ? <RichText text={shown} /> : <p className="whitespace-pre-wrap">{m.text}</p>}
                      </div>
                      <div className={cx("mt-1.5 flex items-center gap-1 text-xs text-text-muted", m.role === "user" && "justify-end")}>
                        {m.pinned && (
                          <span className="flex items-center gap-1 text-[color:var(--nf-accent)]">
                            <Icon name="pin" size={12} /> Pinned ·
                          </span>
                        )}
                        <span>{timeAgo(m.at)}</span>
                        {m.role === "assistant" && reveal?.id !== m.id && (
                          <>
                            <IconButton icon="copy" size={14} label="Copy message" onClick={() => msgAction(m, "copy")} className="size-8" />
                            <IconButton icon="thumbUp" size={14} label="Good response" active={m.feedback === "up"} onClick={() => msgAction(m, "up")} className="size-8" />
                            <IconButton icon="thumbUp" size={14} label="Bad response" active={m.feedback === "down"} onClick={() => msgAction(m, "down")} className="size-8 rotate-180" />
                          </>
                        )}
                        <Menu
                          label="Message actions"
                          align={m.role === "user" ? "end" : "start"}
                          items={[
                            { label: "Copy text", icon: "copy", onSelect: () => msgAction(m, "copy") },
                            { label: m.pinned ? "Unpin" : "Pin", icon: "pin", onSelect: () => msgAction(m, "pin") },
                            { label: "Save to memory", icon: "memory", onSelect: () => msgAction(m, "memory") },
                            ...(isLastAssistant && !busy ? [{ label: "Regenerate", icon: "refresh" as const, onSelect: () => msgAction(m, "regen") }] : []),
                            "divider" as const,
                            { label: "Delete message", icon: "trash", danger: true, onSelect: () => msgAction(m, "delete") },
                          ]}
                          trigger={({ toggle, ref, props }) => <IconButton ref={ref} icon="more" size={14} label="Message actions" onClick={toggle} {...props} className="size-8" />}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
              {thinking && (
                <li className="flex gap-3" aria-label={`${ws.personality.name} is thinking`}>
                  <span aria-hidden="true" className="nf-orb nf-pulse mt-1 size-7 shrink-0 rounded-full" />
                  <span className="nf-dots mt-3 flex gap-1" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span className="sr-only">Thinking…</span>
                </li>
              )}
              {failed && (
                <li role="alert" className="flex flex-wrap items-center gap-3 rounded-[var(--radius-sm)] border border-danger/40 px-4 py-3 text-sm text-danger">
                  <Icon name="alert" size={16} />
                  <span className="flex-1">Something went wrong. Your message is safe.</span>
                  <Button size="sm" variant="danger" icon="refresh" onClick={() => {
                    const f = failed;
                    setFailed(null);
                    update((s) => {
                      const c = s.conversations.find((x) => x.id === s.activeConversationId);
                      if (c) c.messages.pop();
                    });
                    setTimeout(() => send(f.text.replace(/simulate (an )?error/i, "").trim() || "Try again", f.files), 30);
                  }}>
                    Try again
                  </Button>
                </li>
              )}
            </ol>
          )}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(draft, files);
          }}
          className="sticky bottom-20 z-10 mx-auto w-full max-w-3xl lg:bottom-4"
        >
          <div className="rounded-[22px] border border-hairline-strong bg-[#0d0d0d]/95 p-2 shadow-2xl backdrop-blur focus-within:border-silver/60">
            {files.length > 0 && (
              <ul aria-label="Attached files" className="flex flex-wrap gap-1.5 px-2 pb-2 pt-1">
                {files.map((f, i) => (
                  <li key={`${f.name}${i}`} className="flex items-center gap-1.5 rounded-full border border-hairline-strong bg-surface py-1 pl-3 pr-1 text-xs text-platinum">
                    <Icon name="file" size={12} />
                    <span className="max-w-40 truncate">{f.name}</span>
                    <span className="text-text-soft">{fileSize(f.size)}</span>
                    <button type="button" aria-label={`Remove ${f.name}`} title="Remove" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))} className="grid grid-cols-1 size-6 place-items-center rounded-full text-text-soft hover:text-white">
                      <Icon name="close" size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <label htmlFor="composer" className="sr-only">
              Message {ws.personality.name}
            </label>
            <textarea
              id="composer"
              ref={taRef}
              rows={1}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(draft, files);
                }
              }}
              placeholder={`Message ${ws.personality.name}…`}
              className="block max-h-[200px] min-h-11 w-full resize-none bg-transparent px-3 py-2.5 text-[15px] text-platinum placeholder:text-text-muted focus:outline-none"
            />
            <div className="flex items-center gap-1">
              <input ref={fileRef} type="file" multiple className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => onFiles(e.target.files)} data-testid="chat-file" />
              <IconButton icon="paperclip" label="Attach files" onClick={() => fileRef.current?.click()} />
              <IconButton icon="mic" label="Voice input" onClick={() => setVoice(true)} />
              <span className="ml-1 hidden text-xs text-text-muted sm:inline">Enter to send · Shift+Enter for a new line</span>
              <span className="flex-1" />
              {reveal ? (
                <Button size="sm" variant="secondary" icon="stop" onClick={stop}>
                  Stop
                </Button>
              ) : (
                <button
                  type="submit"
                  aria-label="Send message"
                  title="Send message"
                  disabled={busy || (!draft.trim() && !files.length)}
                  className="nf-sheen grid grid-cols-1 size-10 place-items-center rounded-full text-bg transition disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Icon name="send" size={18} />
                </button>
              )}
            </div>
          </div>
        </form>
      </section>

      <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} title="Conversations" description={`In ${ws.name}`} side>
        <div className="h-[60dvh] sm:h-full">{historyList}</div>
      </Dialog>

      <VoiceDialog
        open={voice}
        onClose={() => setVoice(false)}
        onUse={(t, sendNow) => {
          setVoice(false);
          if (sendNow) send(t);
          else {
            setDraft(t);
            setTimeout(() => taRef.current?.focus(), 30);
          }
        }}
      />

      <RenameDialog
        conv={renaming}
        onClose={() => setRenaming(null)}
        onSave={(title) => {
          const c = renaming;
          if (!c) return;
          update((s) => {
            const x = s.conversations.find((y) => y.id === c.id);
            if (x) x.title = title;
          });
          setRenaming(null);
          toast("Conversation renamed");
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this conversation?"
        body={<>“{deleting?.title}” and its messages will be removed from this browser.</>}
        confirmLabel="Delete"
        onConfirm={() => {
          const c = deleting;
          if (!c) return;
          const snapshot = structuredClone(c);
          update((s) => {
            s.conversations = s.conversations.filter((x) => x.id !== c.id);
            if (s.activeConversationId === c.id) s.activeConversationId = null;
          });
          setDeleting(null);
          toast("Conversation deleted", "success", {
            label: "Undo",
            run: () => update((s) => void s.conversations.unshift(snapshot)),
          });
        }}
      />
    </div>
  );
}

function RenameDialog({ conv, onClose, onSave }: { conv: Conversation | null; onClose: () => void; onSave: (t: string) => void }) {
  const [value, setValue] = useState("");
  const [err, setErr] = useState<string>();
  const [last, setLast] = useState<string | null>(null);
  if (conv && conv.id !== last) {
    setLast(conv.id);
    setValue(conv.title);
    setErr(undefined);
  }
  return (
    <Dialog
      open={!!conv}
      onClose={() => {
        setLast(null);
        onClose();
      }}
      title="Rename conversation"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="rename-conv">
            Save
          </Button>
        </>
      }
    >
      <form
        id="rename-conv"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const v = value.trim();
          if (!v) return setErr("The name can't be empty.");
          if (v.length > 80) return setErr("Keep it under 80 characters.");
          setLast(null);
          onSave(v);
        }}
      >
        <Field label="Name" htmlFor="conv-title" error={err}>
          <TextInput id="conv-title" data-autofocus value={value} invalid={!!err} onChange={(e) => setValue(e.target.value)} />
        </Field>
      </form>
    </Dialog>
  );
}

function VoiceDialog({ open, onClose, onUse }: { open: boolean; onClose: () => void; onUse: (t: string, sendNow: boolean) => void }) {
  const { state } = useStore();
  const [phase, setPhase] = useState<"idle" | "listening" | "transcribing" | "done">("idle");
  const [text, setText] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
  };
  const close = () => {
    clear();
    setPhase("idle");
    setText("");
    onClose();
  };
  const finish = () => {
    clear();
    setPhase("transcribing");
    timer.current = setTimeout(() => {
      setText(VOICE_SAMPLES[Math.floor(Math.random() * VOICE_SAMPLES.length)]);
      setPhase("done");
    }, 700);
  };
  const start = () => {
    setPhase("listening");
    setText("");
    timer.current = setTimeout(finish, 3200);
  };
  useEffect(() => clear, []);
  return (
    <Dialog open={open} onClose={close} title="Voice" description={<span className="flex items-center gap-2">Voice “{state.settings.ai.voice}” · <SimBadge label="Simulated voice" /></span>} size="sm">
      <div className="flex flex-col items-center py-4 text-center">
        <button
          type="button"
          onClick={phase === "listening" ? finish : start}
          aria-label={phase === "listening" ? "Stop listening" : "Start listening"}
          className={cx("nf-orb grid size-32 place-items-center rounded-full transition-transform", phase === "listening" && "nf-pulse scale-105")}
        >
          <Icon name={phase === "listening" ? "stop" : "mic"} size={28} className="text-bg" />
        </button>
        <p className="mt-6 min-h-6 text-[15px] text-platinum" aria-live="polite">
          {phase === "idle" && "Tap the orb and speak"}
          {phase === "listening" && "Listening…"}
          {phase === "transcribing" && "Turning speech into text…"}
          {phase === "done" && `“${text}”`}
        </p>
        <p className="mt-2 text-xs text-text-soft">The microphone is not used. A sample phrase stands in for what you say.</p>
        {phase === "done" && (
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button variant="ghost" icon="refresh" onClick={start}>
              Try again
            </Button>
            <Button variant="secondary" onClick={() => onUse(text, false)}>
              Edit first
            </Button>
            <Button variant="primary" icon="send" onClick={() => onUse(text, true)}>
              Send
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  );
}

