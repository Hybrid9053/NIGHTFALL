"use client";

import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { ActivityScreen } from "./screens/activity";
import { AssistantScreen } from "./screens/assistant";
import { HomeScreen } from "./screens/home";
import { MemoryScreen } from "./screens/memory";
import { SettingsScreen } from "./screens/settings";
import { ToolsScreen } from "./screens/tools";
import { UniversityScreen } from "./screens/university";
import { WorkspacesScreen } from "./screens/workspaces";
import { useRoute } from "./nav";
import { PrototypeShell } from "./shell";
import { StoreProvider } from "./store";

/**
 * Entry point for the single-file standalone preview (scripts/build-prototype-standalone.mjs).
 * Same screens as the Next.js /prototype routes; "./nav" is aliased to hash routing.
 */
const SCREENS: Record<string, () => ReactElement> = {
  "/": HomeScreen,
  "/assistant": AssistantScreen,
  "/workspaces": WorkspacesScreen,
  "/memory": MemoryScreen,
  "/tools": ToolsScreen,
  "/university": UniversityScreen,
  "/activity": ActivityScreen,
  "/settings": SettingsScreen,
};

function Router() {
  const route = useRoute();
  const Screen = SCREENS[route] ?? HomeScreen;
  return <Screen />;
}

createRoot(document.getElementById("root")!).render(
  <StoreProvider>
    <PrototypeShell>
      <Router />
    </PrototypeShell>
  </StoreProvider>,
);
