import { create } from "zustand";

/** Kinds of file the editor can show rendered. */
export type PreviewKind = "markdown" | "html";

/** Preview kind for a file path, or null when it has no rendered view. */
export function previewKindOf(path: string): PreviewKind | null {
  const ext = path.split(/[\\/]/).at(-1)?.split(".").at(-1)?.toLowerCase() ?? "";
  if (ext === "md" || ext === "markdown" || ext === "mdx") return "markdown";
  if (ext === "html" || ext === "htm" || ext === "xhtml") return "html";
  return null;
}

/** Editor tabs currently showing their rendered preview instead of the source. */
export const usePreviewStore = create<{ on: Record<string, boolean>; toggle: (tabId: string, on?: boolean) => void }>()(
  (set) => ({
    on: {},
    toggle: (tabId, on) => set((s) => ({ on: { ...s.on, [tabId]: on ?? !s.on[tabId] } })),
  }),
);
