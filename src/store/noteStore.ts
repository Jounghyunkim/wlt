import { create } from "zustand";
import { backend, isDesktop } from "@/lib/backend";
import { firstLine, isNoteEmpty, sanitizeNoteHtml } from "@/lib/noteHtml";
import { newId } from "@/lib/utils";

/** A note in the sidebar list. Its body lives in its own file (notes.rs). */
export interface NoteMeta {
  id: string;
  title: string;
  /** The title follows the body's first line until the user renames the note. */
  autoTitle?: boolean;
  createdAt: number;
  updatedAt: number;
}

export const UNTITLED = "새 노트";

interface NoteState {
  /** Newest first. Empty until `load()` has read the index. */
  notes: NoteMeta[];
  loaded: boolean;
  /** The index exists but could not be read: saving would overwrite it, so it is blocked. */
  failed: boolean;
  /** Last write error, shown in the view; cleared by the next successful write. */
  writeError: string | null;
  /** Bodies read so far (sanitized HTML), by note id. */
  bodies: Record<string, string>;
  /** Notes unfolded in the sidebar list (memory only). */
  expanded: Record<string, boolean>;
  /** Made with "+" and not typed into yet: dropped again if left empty. */
  fresh: Record<string, boolean>;
  /** Note whose editor should take keyboard focus once it mounts. */
  focusId: string | null;
  load: () => Promise<void>;
  loadBody: (id: string) => Promise<string>;
  /** Adds an empty note at the top, unfolded and focused. */
  create: () => Promise<string>;
  /** Autosave of the body; also refreshes an automatic title. */
  saveBody: (id: string, html: string) => Promise<void>;
  /** Empty title = go back to following the first line. */
  rename: (id: string, title: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** Drops a note made with "+" if nothing was typed into it. */
  discardIfEmpty: (id: string) => void;
  toggle: (id: string, open?: boolean) => void;
  clearFocus: () => void;
}

const INDEX_VERSION = 1;

/**
 * Disk writes run one at a time, in order: a body is always written before
 * the index that lists it, and an older autosave can never land after a newer one.
 */
let queue: Promise<unknown> = Promise.resolve();
function enqueue(job: () => Promise<void>): Promise<void> {
  const run = queue.then(job);
  queue = run.catch(() => {});
  return run.then(
    () => useNoteStore.setState({ writeError: null }),
    (e) => {
      useNoteStore.setState({ writeError: String(e) });
      throw e;
    },
  );
}

/** Writes the index as it is when the job runs, so it always has the latest list. */
const writeIndex = async () => {
  if (isDesktop) {
    await backend.notesSaveIndex(JSON.stringify({ version: INDEX_VERSION, notes: useNoteStore.getState().notes }));
  }
};

let loading: Promise<void> | null = null;

/** Writes need the current list; never overwrite an index that failed to load. */
async function ensureWritable() {
  await useNoteStore.getState().load().catch(() => {});
  if (useNoteStore.getState().failed) throw new Error("노트 목록(index.json)을 읽지 못해 저장하지 않았습니다.");
}

const titleFrom = (html: string) => firstLine(html) || UNTITLED;

export const useNoteStore = create<NoteState>()((set, get) => ({
  notes: [],
  loaded: false,
  failed: false,
  writeError: null,
  bodies: {},
  expanded: {},
  fresh: {},
  focusId: null,

  load: () => {
    // Several views may ask at once; read the index only once.
    loading ??= (async () => {
      try {
        const raw = isDesktop ? await backend.notesLoadIndex() : null;
        const parsed = raw ? (JSON.parse(raw) as { notes?: NoteMeta[] }) : null;
        set({ notes: Array.isArray(parsed?.notes) ? parsed.notes : [], loaded: true, failed: false });
      } catch (e) {
        console.warn("cannot read notes", e);
        loading = null; // allow a retry
        set({ loaded: true, failed: true });
        throw e;
      }
    })();
    return loading;
  },

  loadBody: async (id) => {
    const cached = get().bodies[id];
    if (cached !== undefined) return cached;
    const html = sanitizeNoteHtml((isDesktop ? await backend.noteLoad(id) : null) ?? "");
    // An edit made while the file was loading wins.
    if (get().bodies[id] === undefined) set((s) => ({ bodies: { ...s.bodies, [id]: html } }));
    return get().bodies[id];
  },

  create: async () => {
    await ensureWritable();
    const now = Date.now();
    const note: NoteMeta = { id: newId(), title: UNTITLED, autoTitle: true, createdAt: now, updatedAt: now };
    set((s) => ({
      notes: [note, ...s.notes],
      bodies: { ...s.bodies, [note.id]: "" },
      expanded: { ...s.expanded, [note.id]: true },
      fresh: { ...s.fresh, [note.id]: true },
      focusId: note.id,
    }));
    await enqueue(async () => {
      if (isDesktop) await backend.noteSave(note.id, "");
      await writeIndex();
    });
    return note.id;
  },

  saveBody: async (id, html) => {
    if (get().failed) throw new Error("노트 목록을 읽지 못해 저장하지 않았습니다.");
    const body = sanitizeNoteHtml(html);
    if (body === get().bodies[id]) return;
    const now = Date.now();
    set((s) => {
      const { [id]: _f, ...fresh } = s.fresh;
      return {
        bodies: { ...s.bodies, [id]: body },
        notes: s.notes.map((n) => (n.id === id ? { ...n, updatedAt: now, title: n.autoTitle ? titleFrom(body) : n.title } : n)),
        fresh: isNoteEmpty(body) ? s.fresh : fresh,
      };
    });
    await enqueue(async () => {
      // Deleted meanwhile: don't bring its file back.
      if (!get().notes.some((n) => n.id === id)) return;
      if (isDesktop) await backend.noteSave(id, body);
      await writeIndex();
    });
  },

  rename: async (id, title) => {
    const name = title.trim();
    set((s) => ({
      notes: s.notes.map((n) =>
        n.id === id ? { ...n, title: name || titleFrom(s.bodies[id] ?? ""), autoTitle: !name, updatedAt: Date.now() } : n,
      ),
    }));
    await enqueue(writeIndex);
  },

  remove: async (id) => {
    await ensureWritable();
    set((s) => {
      const { [id]: _b, ...bodies } = s.bodies;
      const { [id]: _e, ...expanded } = s.expanded;
      const { [id]: _f, ...fresh } = s.fresh;
      return { notes: s.notes.filter((n) => n.id !== id), bodies, expanded, fresh };
    });
    await enqueue(async () => {
      await writeIndex();
      if (isDesktop) await backend.noteDelete(id).catch((e) => console.warn("cannot delete note body", e));
    });
  },

  discardIfEmpty: (id) => {
    const { fresh, bodies, remove } = get();
    if (fresh[id] && isNoteEmpty(bodies[id] ?? "")) void remove(id).catch(() => {});
  },

  toggle: (id, open) => set((s) => ({ expanded: { ...s.expanded, [id]: open ?? !s.expanded[id] } })),
  clearFocus: () => set({ focusId: null }),
}));
