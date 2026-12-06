"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ACCENTS, MODELS, type ModelId, type Settings } from "../data";
import { Icon } from "../icons";
import { STORAGE_KEY, useStore } from "../store";
import { Button, ConfirmDialog, Field, PageTitle, Panel, Segmented, Select, SimBadge, Switch, Tabs, TextArea, TextInput, cx } from "../ui";

type Section = "profile" | "appearance" | "notifications" | "privacy" | "permissions" | "ai";
const SECTIONS: { value: Section; label: string }[] = [
  { value: "profile", label: "Profile" },
  { value: "appearance", label: "Appearance" },
  { value: "notifications", label: "Notifications" },
  { value: "privacy", label: "Privacy" },
  { value: "permissions", label: "Workspace permissions" },
  { value: "ai", label: "AI preferences" },
];

function Group({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Panel className="mb-4">
      <h2 className="text-lg font-light text-white">{title}</h2>
      {description && <p className="mt-1 text-[13px] text-text-soft">{description}</p>}
      <div className="mt-4">{children}</div>
    </Panel>
  );
}

export function SettingsScreen() {
  const [section, setSection] = useState<Section>("profile");
  useEffect(() => {
    const read = () => {
      const h = window.location.hash.split("#").pop() as Section;
      if (SECTIONS.some((s) => s.value === h)) setSection(h);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return (
    <div>
      <PageTitle title="Settings" description="Changes are saved in this browser straight away, unless a section has its own Save button." />
      <Tabs label="Settings sections" value={section} onChange={setSection} tabs={SECTIONS} />
      <div role="tabpanel" id={`panel-${section}`} aria-labelledby={`tab-${section}`} className="mt-6 max-w-3xl">
        {section === "profile" && <ProfileSection />}
        {section === "appearance" && <AppearanceSection />}
        {section === "notifications" && <NotificationsSection />}
        {section === "privacy" && <PrivacySection />}
        {section === "permissions" && <PermissionsSection />}
        {section === "ai" && <AiSection />}
      </div>
    </div>
  );
}

function useSetting() {
  const { update, toast } = useStore();
  return <K extends keyof Settings>(group: K, patch: Partial<Settings[K]>, msg = "Setting saved") => {
    update((s) => void Object.assign(s.settings[group], patch));
    toast(msg);
  };
}

function ProfileSection() {
  const { state, update, toast, log } = useStore();
  const p = state.settings.profile;
  const [f, setF] = useState(p);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const dirty = JSON.stringify(f) !== JSON.stringify(p);
  return (
    <Group title="Profile" description="How NIGHTFALL greets you and what the assistant knows about you by default.">
      <form
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          const er: Record<string, string> = {};
          if (f.name.trim().length < 2) er.name = "Enter your name (at least 2 characters).";
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) er.email = "Enter a valid email address, e.g. name@example.com.";
          if (f.bio.length > 300) er.bio = "Keep it under 300 characters.";
          setErrs(er);
          if (Object.keys(er).length) return toast("Please fix the highlighted fields", "danger");
          update((s) => void (s.settings.profile = { name: f.name.trim(), email: f.email.trim(), university: f.university.trim(), bio: f.bio.trim() }));
          log({ kind: "settings", title: "Updated profile", detail: "Name, email or university changed" });
          toast("Profile saved");
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="pf-name" error={errs.name}>
            <TextInput id="pf-name" value={f.name} invalid={!!errs.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" />
          </Field>
          <Field label="Email" htmlFor="pf-email" error={errs.email}>
            <TextInput id="pf-email" type="email" value={f.email} invalid={!!errs.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
          </Field>
        </div>
        <Field label="University or school" htmlFor="pf-uni">
          <TextInput id="pf-uni" value={f.university} onChange={(e) => setF({ ...f, university: e.target.value })} />
        </Field>
        <Field label="About you (optional)" htmlFor="pf-bio" error={errs.bio} hint={`${f.bio.length}/300 · Shared with the assistant in every workspace.`}>
          <TextArea id="pf-bio" value={f.bio} invalid={!!errs.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} placeholder="e.g. Second-year CS student who likes visual explanations." />
        </Field>
        <div className="flex justify-end gap-2 border-t border-hairline pt-4">
          <Button variant="ghost" disabled={!dirty} onClick={() => { setF(p); setErrs({}); }}>Discard</Button>
          <Button variant="primary" type="submit" disabled={!dirty}>Save profile</Button>
        </div>
      </form>
    </Group>
  );
}

function AppearanceSection() {
  const { state } = useStore();
  const a = state.settings.appearance;
  const set = useSetting();
  return (
    <Group title="Appearance" description="NIGHTFALL is always dark. Choose a restrained accent and how dense the interface feels.">
      <fieldset className="mb-6">
        <legend className="mb-2 text-sm text-platinum">Accent colour</legend>
        <div className="flex flex-wrap gap-3">
          {(Object.keys(ACCENTS) as (keyof typeof ACCENTS)[]).map((k) => (
            <button key={k} type="button" aria-pressed={a.accent === k} onClick={() => set("appearance", { accent: k }, `Accent set to ${k}`)} className={cx("flex h-11 items-center gap-2 rounded-full border px-3 pr-4 text-sm capitalize transition-colors", a.accent === k ? "border-white text-white" : "border-hairline-strong text-text-soft hover:text-platinum")}>
              <span className="size-5 rounded-full" style={{ background: ACCENTS[k] }} aria-hidden="true" />
              {k}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mb-6 space-y-2">
        <p className="text-sm text-platinum">Density</p>
        <Segmented label="Density" value={a.density} onChange={(v) => set("appearance", { density: v }, `Density: ${v}`)} options={[{ value: "comfortable", label: "Comfortable" }, { value: "compact", label: "Compact" }]} />
      </div>
      <div className="mb-4 space-y-2">
        <p className="text-sm text-platinum">Text size</p>
        <Segmented label="Text size" value={a.textSize} onChange={(v) => set("appearance", { textSize: v }, v === "large" ? "Larger text on" : "Default text size")} options={[{ value: "default", label: "Default" }, { value: "large", label: "Large" }]} />
      </div>
      <Switch label="Reduce motion" description="Turns off animations and the typing effect." checked={a.reduceMotion} onChange={(v) => set("appearance", { reduceMotion: v }, v ? "Motion reduced" : "Animations on")} />
    </Group>
  );
}

function NotificationsSection() {
  const { state } = useStore();
  const n = state.settings.notifications;
  const set = useSetting();
  const [err, setErr] = useState<string>();
  return (
    <Group title="Notifications" description="Shown in the bell menu. Email delivery is simulated.">
      <div className="divide-y divide-hairline">
        <Switch label="Reminders and deadlines" description="Exams, tasks and events." checked={n.reminders} onChange={(v) => set("notifications", { reminders: v })} />
        <Switch label="Daily study digest" description="A morning summary of what to revise." checked={n.studyDigest} onChange={(v) => set("notifications", { studyDigest: v })} />
        <Switch label="Assistant updates" description="When notes or long answers are ready." checked={n.aiUpdates} onChange={(v) => set("notifications", { aiUpdates: v })} />
        <Switch label="Also send by email" description="Simulated — no email is sent from the prototype." checked={n.email} onChange={(v) => set("notifications", { email: v })} />
        <Switch label="Quiet hours" description="No notifications during these hours." checked={n.quietHours} onChange={(v) => set("notifications", { quietHours: v })} />
      </div>
      {n.quietHours && (
        <form
          noValidate
          className="mt-2 grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const s = String(fd.get("start"));
            const en = String(fd.get("end"));
            if (!s || !en) return setErr("Choose both a start and an end time.");
            if (s === en) return setErr("Start and end can't be the same time.");
            setErr(undefined);
            set("notifications", { quietStart: s, quietEnd: en }, `Quiet hours ${s}–${en}`);
          }}
        >
          <Field label="From" htmlFor="q-start"><TextInput id="q-start" name="start" type="time" defaultValue={n.quietStart} className="[color-scheme:dark]" /></Field>
          <Field label="Until" htmlFor="q-end"><TextInput id="q-end" name="end" type="time" defaultValue={n.quietEnd} className="[color-scheme:dark]" /></Field>
          <Button type="submit" className="col-span-2 sm:col-span-1">Save hours</Button>
          {err && <p role="alert" className="col-span-full text-[13px] text-danger">{err}</p>}
        </form>
      )}
    </Group>
  );
}

function PrivacySection() {
  const { state, update, toast, reset } = useStore();
  const pv = state.settings.privacy;
  const set = useSetting();
  const [wipe, setWipe] = useState(false);
  const exportData = () => {
    const json = JSON.stringify(state, null, 2);
    // Sandboxed previews (e.g. an embedded frame) block downloads: copy the data instead.
    if (window.self !== window.top) {
      navigator.clipboard?.writeText(json).then(
        () => toast("Downloads are blocked in this preview — your data was copied as JSON instead"),
        () => toast("This preview blocks downloads and clipboard access. Open the app directly to export.", "danger"),
      );
      return;
    }
    try {
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "nightfall-prototype-data.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("Your data was downloaded as JSON");
    } catch {
      toast("Couldn't create the download. Try again.", "danger");
    }
  };
  return (
    <>
      <Group title="Privacy" description="Control what NIGHTFALL keeps.">
        <div className="divide-y divide-hairline">
          <Switch label="Use memory" description="Let the assistant use saved memories in answers." checked={pv.memoryEnabled} onChange={(v) => set("privacy", { memoryEnabled: v }, v ? "Memory on" : "Memory off — memories are kept but not used")} />
          <Switch label="Save activity history" description="Record actions on the Activity page." checked={pv.saveHistory} onChange={(v) => set("privacy", { saveHistory: v })} />
          <Switch label="Share anonymous usage data" description="Simulated — the prototype never sends analytics." checked={pv.analytics} onChange={(v) => set("privacy", { analytics: v })} />
        </div>
        <div className="mt-4 max-w-xs">
          <Field label="Delete conversations after" htmlFor="retention">
            <Select id="retention" value={pv.retention} onChange={(e) => set("privacy", { retention: e.target.value as Settings["privacy"]["retention"] }, "Retention updated")}>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="365">1 year</option>
              <option value="forever">Keep until I delete them</option>
            </Select>
          </Field>
        </div>
      </Group>
      <Group title="Your data" description={`Everything in this prototype is stored in your browser under “${STORAGE_KEY}”.`}>
        <div className="flex flex-wrap gap-2">
          <Button icon="archive" onClick={exportData}>Download my data</Button>
          <Button variant="danger" icon="trash" onClick={() => setWipe(true)}>Delete all prototype data</Button>
        </div>
      </Group>
      <ConfirmDialog
        open={wipe}
        onClose={() => setWipe(false)}
        title="Delete all prototype data?"
        body="Workspaces, conversations, memories, courses and settings return to the sample set. This only affects this browser."
        requireText="DELETE"
        confirmLabel="Delete everything"
        onConfirm={() => {
          reset();
          update(() => {});
          setWipe(false);
          toast("All prototype data deleted and sample data restored");
        }}
      />
    </>
  );
}

function PermissionsSection() {
  const { state, update, toast } = useStore();
  const pm = state.settings.permissions;
  const set = useSetting();
  return (
    <>
      <Group title="Workspace permissions" description="Rules that apply to every workspace.">
        <div className="divide-y divide-hairline">
          <Switch label="Allow sharing memories between workspaces" description="When off, every workspace only sees its own memories, whatever each memory's sharing setting." checked={pm.crossWorkspaceMemory} onChange={(v) => set("permissions", { crossWorkspaceMemory: v })} />
          <Switch label="Ask before the assistant uses a tool" description="Recommended. The assistant shows what it will do and waits for you." checked={pm.toolsNeedConfirm} onChange={(v) => set("permissions", { toolsNeedConfirm: v })} />
          <Switch label="Allow reading uploaded documents" description="Lets the assistant cite your course documents (simulated)." checked={pm.allowFileAccess} onChange={(v) => set("permissions", { allowFileAccess: v })} />
        </div>
      </Group>
      <Group title="Per workspace" description="Whether each workspace may read memories shared with it.">
        <ul className="divide-y divide-hairline">
          {state.workspaces.map((w) => (
            <li key={w.id}>
              <Switch
                label={w.name}
                description={w.privacy === "shared-memory" ? "Reads shared memories" : "Private — own memories only"}
                checked={w.privacy === "shared-memory"}
                onChange={(v) => {
                  update((s) => {
                    const x = s.workspaces.find((y) => y.id === w.id);
                    if (x) x.privacy = v ? "shared-memory" : "private";
                  });
                  toast(`${w.name}: ${v ? "reads shared memories" : "private"}`);
                }}
              />
            </li>
          ))}
        </ul>
      </Group>
    </>
  );
}

function AiSection() {
  const { state, toast } = useStore();
  const ai = state.settings.ai;
  const set = useSetting();
  const [creativity, setCreativity] = useState(ai.creativity);
  return (
    <Group title="AI preferences" description="Defaults for new workspaces and answers. Each workspace can choose its own model.">
      <div className="mb-3 flex"><SimBadge label="Models are simulated" /></div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Default model for new workspaces" htmlFor="ai-model">
          <Select id="ai-model" value={ai.defaultModel} onChange={(e) => set("ai", { defaultModel: e.target.value as ModelId }, `Default model: ${MODELS[e.target.value as ModelId].label}`)}>
            {(Object.keys(MODELS) as ModelId[]).map((m) => (
              <option key={m} value={m}>{MODELS[m].label} — {MODELS[m].blurb}</option>
            ))}
          </Select>
        </Field>
        <Field label="Voice" htmlFor="ai-voice">
          <div className="flex gap-2">
            <div className="flex-1">
              <Select id="ai-voice" value={ai.voice} onChange={(e) => set("ai", { voice: e.target.value as Settings["ai"]["voice"] }, "Voice updated")}>
                <option value="aurora">Aurora — calm</option>
                <option value="ember">Ember — warm</option>
                <option value="tide">Tide — bright</option>
              </Select>
            </div>
            <Button icon="mic" aria-label="Preview voice" onClick={() => toast(`Playing “${ai.voice}” preview (simulated — no audio)`, "info")}>Preview</Button>
          </div>
        </Field>
      </div>
      <div className="mt-6 space-y-2">
        <p className="text-sm text-platinum">Answer length</p>
        <Segmented label="Answer length" value={ai.responseLength} onChange={(v) => set("ai", { responseLength: v }, `Answers: ${v}`)} options={[{ value: "short", label: "Short" }, { value: "medium", label: "Medium" }, { value: "detailed", label: "Detailed" }]} />
      </div>
      <div className="mt-6">
        <label htmlFor="ai-creat" className="flex justify-between text-sm text-platinum">
          <span>Creativity</span>
          <span className="text-text-soft">{creativity < 34 ? "Precise" : creativity < 67 ? "Balanced" : "Creative"} · {creativity}</span>
        </label>
        <input
          id="ai-creat"
          type="range"
          min={0}
          max={100}
          value={creativity}
          onChange={(e) => setCreativity(Number(e.target.value))}
          onPointerUp={() => creativity !== ai.creativity && set("ai", { creativity }, "Creativity saved")}
          onKeyUp={() => creativity !== ai.creativity && set("ai", { creativity }, "Creativity saved")}
          className="mt-3 h-11 w-full accent-[#c0c0c0]"
        />
      </div>
      <div className="mt-2 divide-y divide-hairline">
        <Switch label="Name conversations automatically" description="Uses your first message as the title." checked={ai.autoTitle} onChange={(v) => set("ai", { autoTitle: v })} />
      </div>
      <p className="mt-4 flex items-start gap-2 text-[13px] text-text-soft">
        <Icon name="info" size={15} className="mt-0.5 shrink-0" /> The assistant never acts without your confirmation and never claims success when something failed.
      </p>
    </Group>
  );
}
