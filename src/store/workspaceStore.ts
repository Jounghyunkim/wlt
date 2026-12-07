import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ThemeName } from "@/lib/themes";
import { terminalRegistry } from "@/lib/terminalRegistry";
import { newId } from "@/lib/utils";
import { stripSecrets } from "@/store/historyStore";
import { useSessionStore } from "@/store/sessionStore";
import {
  useTabStore,
  type LayoutNode,
  type TabTarget,
  type TerminalTab,
  type WorkspaceNode,
  type WorkspaceTabSpec,
} from "@/store/tabStore";

/** A terminal tab as a workspace preset remembers it. */
export interface PresetTab {
  title: string;
  /** SSH targets are stored without typed secrets (saved ones live in the Credential Manager). */
  target: TabTarget;
  /** Folder the shell was in; the tab starts there again. */
  cwd?: string;
  icon?: string;
  theme?: ThemeName;
  fontSize?: number;
}

/** A saved arrangement of terminal tabs and splits (sidebar → "워크스페이스 프리셋"). */
export interface WorkspacePreset {
  id: string;
  name: string;
  layout: WorkspaceNode<PresetTab>;
  savedAt: number;
}

export function presetTabs(node: WorkspaceNode<PresetTab>): PresetTab[] {
  return node.type === "group" ? node.tabs : [...presetTabs(node.first), ...presetTabs(node.second)];
}

function toPresetTab(tab: TerminalTab): PresetTab {
  return {
    title: tab.title,
    target: stripSecrets(tab.target),
    cwd: tab.cwd ?? (tab.target.type === "local" ? tab.target.cwd : tab.restore?.cwd),
    icon: tab.icon,
    theme: tab.theme,
    fontSize: terminalRegistry.get(tab.id)?.fontSize() ?? tab.fontSize,
  };
}

/** The screen as a preset layout: terminal tabs only; panes left without one are dropped. */
function capture(): WorkspaceNode<PresetTab> | null {
  const { layout, groups, tabs } = useTabStore.getState();
  const walk = (node: LayoutNode): WorkspaceNode<PresetTab> | null => {
    if (node.type === "split") {
      const first = walk(node.first);
      const second = walk(node.second);
      if (!first || !second) return first ?? second;
      return { type: "split", direction: node.direction, ratio: node.ratio, first, second };
    }
    const group = groups[node.groupId];
    const kept = (group?.tabIds ?? [])
      .map((id) => tabs.find((t) => t.id === id))
      .filter((t): t is TerminalTab => !!t && t.target.type !== "editor");
    if (!kept.length) return null;
    return {
      type: "group",
      tabs: kept.map(toPresetTab),
      active: Math.max(0, kept.findIndex((t) => t.id === group.activeTabId)),
    };
  };
  return walk(layout);
}

/** A preset tab as a tab to open, connecting with the SSH session's current settings when it still exists. */
function toSpec(tab: PresetTab): WorkspaceTabSpec {
  let target = tab.target;
  let sshCwd: string | undefined;
  if (target.type === "local") {
    target = { ...target, cwd: tab.cwd };
  } else if (target.type === "ssh") {
    sshCwd = tab.cwd;
    const sessionId = target.sessionId;
    const session = useSessionStore.getState().sessions.find((s) => s.id === sessionId);
    if (session) {
      target = {
        type: "ssh",
        sessionId,
        config: {
          host: session.host,
          port: session.port,
          username: session.username,
          authMethod: session.authMethod,
          privateKeyPath: session.privateKeyPath,
          sessionId,
          forwards: session.forwards,
        },
      };
    }
  }
  return {
    title: tab.title,
    target,
    extra: { icon: tab.icon, theme: tab.theme, fontSize: tab.fontSize, restore: sshCwd ? { cwd: sshCwd } : undefined },
  };
}

function toSpecs(node: WorkspaceNode<PresetTab>): WorkspaceNode {
  if (node.type === "group") return { ...node, tabs: node.tabs.map(toSpec) };
  return { ...node, first: toSpecs(node.first), second: toSpecs(node.second) };
}

interface WorkspaceState {
  presets: WorkspacePreset[];
  /** Saves the open terminals and splits as a new preset; null when no terminal is open. */
  saveCurrent: (name?: string) => WorkspacePreset | null;
  /** Replaces a preset's contents with the current screen; false when no terminal is open. */
  overwrite: (id: string) => boolean;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  /** Opens the preset in place of the current tabs (see `loadWorkspace` in tabStore). */
  load: (id: string) => void;
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      presets: [],

      saveCurrent: (name) => {
        const layout = capture();
        if (!layout) return null;
        const names = new Set(get().presets.map((p) => p.name));
        let n = get().presets.length + 1;
        while (names.has(`워크스페이스 ${n}`)) n++;
        const preset: WorkspacePreset = { id: newId(), name: name?.trim() || `워크스페이스 ${n}`, layout, savedAt: Date.now() };
        set((s) => ({ presets: [...s.presets, preset] }));
        return preset;
      },

      overwrite: (id) => {
        const layout = capture();
        if (!layout) return false;
        set((s) => ({ presets: s.presets.map((p) => (p.id === id ? { ...p, layout, savedAt: Date.now() } : p)) }));
        return true;
      },

      rename: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((s) => ({ presets: s.presets.map((p) => (p.id === id ? { ...p, name: trimmed } : p)) }));
      },

      remove: (id) => set((s) => ({ presets: s.presets.filter((p) => p.id !== id) })),

      load: (id) => {
        const preset = get().presets.find((p) => p.id === id);
        if (preset) useTabStore.getState().loadWorkspace(toSpecs(preset.layout));
      },
    }),
    { name: "wlt.workspaces", version: 1 },
  ),
);
