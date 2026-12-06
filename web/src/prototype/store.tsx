"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { seedState, uid, type Activity, type State } from "./data";

/** Prototype-only key. Never shared with the real app's Supabase session or data. */
export const STORAGE_KEY = "nightfall.prototype.v1";

export interface Toast {
  id: string;
  message: string;
  tone: "success" | "info" | "danger";
  action?: { label: string; run: () => void };
}

interface StoreValue {
  state: State;
  ready: boolean;
  storageError: boolean;
  /** Immutable update: receives a deep copy to mutate. */
  update: (fn: (draft: State) => void) => void;
  log: (a: Omit<Activity, "id" | "at" | "workspaceId"> & { workspaceId?: string }) => void;
  toast: (message: string, tone?: Toast["tone"], action?: Toast["action"]) => void;
  dismissToast: (id: string) => void;
  toasts: Toast[];
  reset: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

function load(): { state: State; error: boolean } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { state: seedState(), error: false };
    const parsed = JSON.parse(raw) as State;
    if (parsed?.version !== 1 || !Array.isArray(parsed.workspaces)) return { state: seedState(), error: false };
    return { state: { ...seedState(), ...parsed, settings: { ...seedState().settings, ...parsed.settings } }, error: false };
  } catch {
    return { state: seedState(), error: true };
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(seedState);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const { state: loaded, error } = load();
    // Hydrate from localStorage after mount (server render uses seed data + a loading state).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(loaded);
    setStorageError(error);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStorageError(true);
    }
  }, [state, ready]);

  const update = useCallback((fn: (draft: State) => void) => {
    setState((prev) => {
      const draft = structuredClone(prev);
      fn(draft);
      return draft;
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((t) => t.filter((x) => x.id !== id));
    const tm = timers.current.get(id);
    if (tm) clearTimeout(tm);
    timers.current.delete(id);
  }, []);

  const toast = useCallback(
    (message: string, tone: Toast["tone"] = "success", action?: Toast["action"]) => {
      const id = uid("t");
      setToasts((t) => [...t.slice(-2), { id, message, tone, action }]);
      timers.current.set(id, setTimeout(() => dismissToast(id), action ? 6000 : 3800));
    },
    [dismissToast],
  );

  const log = useCallback<StoreValue["log"]>(
    (a) =>
      update((s) => {
        if (!s.settings.privacy.saveHistory) return;
        s.activity.unshift({ id: uid("a"), at: Date.now(), workspaceId: a.workspaceId ?? s.activeWorkspaceId, kind: a.kind, title: a.title, detail: a.detail });
        s.activity = s.activity.slice(0, 200);
      }),
    [update],
  );

  const reset = useCallback(() => {
    setState(seedState());
  }, []);

  const value = useMemo(
    () => ({ state, ready, storageError, update, log, toast, dismissToast, toasts, reset }),
    [state, ready, storageError, update, log, toast, dismissToast, toasts, reset],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const v = useContext(StoreContext);
  if (!v) throw new Error("useStore must be used inside <StoreProvider>");
  return v;
}

export function useActiveWorkspace() {
  const { state } = useStore();
  return state.workspaces.find((w) => w.id === state.activeWorkspaceId) ?? state.workspaces[0];
}

/* ---------------- formatting ---------------- */

export function timeAgo(at: number) {
  const s = Math.round((Date.now() - at) / 1000);
  if (s < 45) return "Just now";
  const mins = Math.round(s / 60);
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function daysUntil(isoDate: string) {
  const target = new Date(`${isoDate}T09:00:00`).getTime();
  return Math.ceil((target - Date.now()) / 86_400_000);
}
