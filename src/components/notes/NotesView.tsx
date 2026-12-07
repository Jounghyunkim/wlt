import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, NotebookPen, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { ViewHeader } from "@/components/layout/ViewHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Hint } from "@/components/ui/tooltip";
import { backend } from "@/lib/backend";
import { registerDrop, useDnd } from "@/lib/dnd";
import { imageToDataUrl, imageTypeOf } from "@/lib/noteHtml";
import { cn } from "@/lib/utils";
import { useNoteStore, type NoteMeta } from "@/store/noteStore";
import { clampNoteFontSize, useSettingsStore } from "@/store/settingsStore";

/** What an open note editor does with files dropped at (x, y): images, then any other paths as text. */
type NoteDropSink = (x: number, y: number, images: Blob[], otherPaths: string[]) => void;
const noteDropSinks = new Map<string, NoteDropSink>();

/**
 * Files dragged from Windows Explorer or from the app's own explorer. Tauri's
 * native drop handler takes OS drops before the webview, so HTML5 `drop` never
 * sees them; they arrive here with their paths and are read by the backend.
 */
registerDrop("note", (payload, el, x, y) => {
  if (payload.kind !== "os" && payload.kind !== "fs") return;
  const sink = noteDropSinks.get(el.dataset.noteId!);
  if (!sink) return;
  if (payload.kind === "fs" && payload.targetKey !== "local") {
    alert("서버 파일은 노트에 바로 넣을 수 없습니다. 먼저 내 PC로 내려받은 뒤 끌어다 놓으세요.");
    return;
  }
  const imagePaths = payload.paths.filter((p) => imageTypeOf(p));
  const otherPaths = payload.paths.filter((p) => !imageTypeOf(p));
  void (async () => {
    const images: Blob[] = [];
    const failed: string[] = [];
    for (const path of imagePaths) {
      try {
        images.push(new Blob([await backend.noteReadImage(path)], { type: imageTypeOf(path)! }));
      } catch (e) {
        failed.push(String(e));
      }
    }
    sink(x, y, images, otherPaths);
    if (failed.length) alert(`이미지를 읽지 못했습니다:\n${failed.join("\n")}`);
  })();
});

/** Plain text of a note body, for searching (tags dropped, line breaks kept as spaces, entities decoded). */
const textCache = new Map<string, string>();
function noteText(html: string): string {
  let text = textCache.get(html);
  if (text === undefined) {
    // Line breaks (<br>, a <div>/<p> starting or ending) and images separate words.
    const spaced = html.replace(/<\/?(br|div|p)\b[^>]*>|<img [^>]*>/gi, " ");
    text = (new DOMParser().parseFromString(spaced, "text/html").body.textContent ?? "").replace(/\s+/g, " ").trim();
    if (textCache.size > 500) textCache.clear();
    textCache.set(html, text);
  }
  return text;
}

/** Search words: every one must appear (in the title or the text), ignoring case. */
const termsOf = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

/** A short piece of `text` around the first match, or null when no term is in it. */
function snippetOf(text: string, terms: string[]): string | null {
  const lower = text.toLowerCase();
  const at = Math.min(...terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0));
  if (!Number.isFinite(at)) return null;
  const start = Math.max(0, at - 20);
  const end = Math.min(text.length, at + 80);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

/** `text` with the search words marked. */
function Highlight({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>;
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = text.split(new RegExp(`(${escaped.join("|")})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <mark key={i} className="bg-primary/30 text-foreground rounded-[2px]">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** Sidebar view: the user's notes, created, unfolded and edited right in the list. */
export function NotesView() {
  const notes = useNoteStore((s) => s.notes);
  const loaded = useNoteStore((s) => s.loaded);
  const failed = useNoteStore((s) => s.failed);
  const writeError = useNoteStore((s) => s.writeError);

  useEffect(() => {
    void useNoteStore.getState().load().catch(() => {});
  }, []);

  const create = () => {
    setQuery("");
    void useNoteStore.getState().create().catch(() => {});
  };

  // ── Search (titles and note text) ─────────────────────────────────────────
  const [query, setQuery] = useState("");
  const terms = useMemo(() => termsOf(query), [query]);
  const bodies = useNoteStore((s) => s.bodies);
  /** Notes whose text could not be read for searching. */
  const [unreadable, setUnreadable] = useState(0);
  // The list only loads a note's text when it is opened; searching needs all of it.
  useEffect(() => {
    if (!terms.length) return;
    const { notes: all, bodies: have, loadBody } = useNoteStore.getState();
    const missing = all.filter((n) => have[n.id] === undefined);
    if (!missing.length) return;
    void Promise.allSettled(missing.map((n) => loadBody(n.id))).then((r) =>
      setUnreadable(r.filter((x) => x.status === "rejected").length),
    );
  }, [terms.length > 0, notes]); // eslint-disable-line react-hooks/exhaustive-deps
  const results = useMemo(() => {
    if (!terms.length) return null;
    return notes.flatMap((note) => {
      const body = bodies[note.id];
      const text = body === undefined ? "" : noteText(body);
      const haystack = `${note.title} ${text}`.toLowerCase();
      if (!terms.every((t) => haystack.includes(t))) return [];
      // A title taken from the first line is already shown above; excerpt the rest.
      const rest = note.autoTitle && text.startsWith(note.title) ? text.slice(note.title.length).trimStart() : text;
      return [{ note, snippet: snippetOf(rest, terms) }];
    });
  }, [terms, notes, bodies]);
  const searching = results !== null && notes.some((n) => bodies[n.id] === undefined) && !unreadable;

  const fontSize = useSettingsStore((s) => s.noteFontSize);
  const listRef = useRef<HTMLDivElement>(null);
  /** Short-lived "16px" bubble while zooming. */
  const [zoomNotice, setZoomNotice] = useState<number | null>(null);

  // Ctrl+wheel over the notes changes the note text size (same feel as the terminal's zoom).
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    // Mouse wheels send ~100 per notch, touchpads many small deltas: step once per WHEEL_STEP.
    const WHEEL_STEP = 50;
    let accumulated = 0;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      // Non-passive + preventDefault: keeps the webview from page-zooming.
      e.preventDefault();
      if (Math.sign(e.deltaY) !== Math.sign(accumulated)) accumulated = 0;
      accumulated += e.deltaY;
      const steps = Math.trunc(accumulated / WHEEL_STEP);
      if (!steps) return;
      accumulated -= steps * WHEEL_STEP;
      const { noteFontSize, update } = useSettingsStore.getState();
      const next = clampNoteFontSize(noteFontSize - steps);
      if (next === noteFontSize) return;
      update({ noteFontSize: next });
      setZoomNotice(next);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    if (zoomNotice === null) return;
    const timer = setTimeout(() => setZoomNotice(null), 1200);
    return () => clearTimeout(timer);
  }, [zoomNotice]);

  return (
    <>
      <ViewHeader title="노트">
        <Hint label="새 노트">
          <Button variant="ghost" size="iconSm" onClick={create} disabled={failed}>
            <Plus />
          </Button>
        </Hint>
      </ViewHeader>

      {notes.length > 0 && (
        <div className="relative px-2 pb-2">
          <Search className="text-muted-foreground pointer-events-none absolute top-2 left-4 size-3.5" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            placeholder="노트 검색 (제목 · 내용)"
            aria-label="노트 검색"
            className="h-7 pr-7 pl-7 text-xs"
          />
          {query && (
            <button
              aria-label="검색어 지우기"
              title="검색어 지우기 (Esc)"
              onClick={() => setQuery("")}
              className="text-muted-foreground hover:text-foreground absolute top-1.5 right-3.5 rounded p-0.5"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      )}

      <div
        ref={listRef}
        className="relative flex min-h-0 flex-1 flex-col"
        style={{ "--note-font-size": `${fontSize}px` } as React.CSSProperties}
      >
      {zoomNotice !== null && (
        <div className="bg-popover/90 text-popover-foreground pointer-events-none absolute top-2 right-3 z-10 rounded-md border px-2.5 py-1 font-mono text-xs shadow">
          {zoomNotice}px
        </div>
      )}
      <ScrollArea className="min-h-0 flex-1">
        {failed && (
          <div className="text-destructive px-4 py-3 text-xs leading-relaxed">
            노트 목록을 읽지 못했습니다. 기존 노트를 보호하기 위해 저장을 막았습니다.
            <button className="text-primary ml-1 hover:underline" onClick={() => void useNoteStore.getState().load().catch(() => {})}>
              다시 시도
            </button>
          </div>
        )}
        {writeError && !failed && <p className="text-destructive px-4 py-2 text-xs">저장하지 못했습니다: {writeError}</p>}

        {loaded && !failed && notes.length === 0 && (
          <div className="grid justify-items-center gap-3 px-4 py-6 text-center">
            <p className="text-muted-foreground text-xs">노트가 없습니다.</p>
            <Button size="xs" onClick={create}>
              <Plus />새 노트 만들기
            </Button>
          </div>
        )}

        {results !== null && (
          <p className="text-muted-foreground px-4 pb-1 text-[11px]">
            {searching ? "검색 중…" : `${results.length}개 찾음`}
            {unreadable > 0 && ` · ${unreadable}개 노트는 내용을 읽지 못해 제목만 검색했습니다`}
          </p>
        )}
        {results?.length === 0 && !searching && (
          <p className="text-muted-foreground px-4 py-4 text-center text-xs">'{query.trim()}'에 맞는 노트가 없습니다.</p>
        )}

        <div className="px-2 pt-1 pb-4">
          {(results ?? notes.map((note) => ({ note, snippet: null }))).map(({ note, snippet }) => (
            <NoteItem key={note.id} note={note} terms={terms} snippet={snippet} />
          ))}
        </div>
      </ScrollArea>
      </div>
    </>
  );
}

function formatDate(ms: number) {
  const d = new Date(ms);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString();
}

function NoteItem({ note, terms, snippet }: { note: NoteMeta; terms: string[]; snippet: string | null }) {
  const open = useNoteStore((s) => !!s.expanded[note.id]);
  const body = useNoteStore((s) => s.bodies[note.id]);
  const [renaming, setRenaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || body !== undefined) return;
    useNoteStore
      .getState()
      .loadBody(note.id)
      .catch((e) => setError(String(e)));
  }, [open, body, note.id]);

  const remove = () => {
    if (!confirm(`'${note.title}' 노트를 삭제할까요?`)) return;
    useNoteStore
      .getState()
      .remove(note.id)
      .catch((e) => alert(`삭제하지 못했습니다: ${String(e)}`));
  };

  return (
    <div className="mb-0.5">
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        title={open ? "클릭하여 접기 · 제목 더블클릭하여 이름 변경" : "클릭하여 펼치기 · 제목 더블클릭하여 이름 변경"}
        onClick={() => !renaming && useNoteStore.getState().toggle(note.id)}
        onKeyDown={(e) => {
          if (renaming || e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            useNoteStore.getState().toggle(note.id);
          } else if (e.key === "F2") {
            setRenaming(true);
          }
        }}
        className="group hover:bg-accent focus-visible:bg-accent flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1.5 outline-none"
      >
        <ChevronRight className={cn("text-muted-foreground size-3.5 shrink-0 transition-transform", open && "rotate-90")} />
        <NotebookPen className="text-muted-foreground size-4 shrink-0" />
        <div className="min-w-0 flex-1">
          {renaming ? (
            <TitleInput note={note} onDone={() => setRenaming(false)} />
          ) : (
            <div
              className="truncate text-sm"
              onDoubleClick={(e) => {
                e.stopPropagation();
                setRenaming(true);
              }}
            >
              <Highlight text={note.title} terms={terms} />
            </div>
          )}
          {snippet && !open && (
            <div className="text-muted-foreground line-clamp-2 text-xs break-all">
              <Highlight text={snippet} terms={terms} />
            </div>
          )}
          <div className="text-muted-foreground text-[11px]">{formatDate(note.updatedAt)}</div>
        </div>
        {!renaming && (
          <div className="hidden shrink-0 items-center group-focus-within:flex group-hover:flex">
            <RowAction label="이름 변경 (F2)" onClick={() => setRenaming(true)}>
              <Pencil />
            </RowAction>
            <RowAction label="삭제" onClick={remove} destructive>
              <Trash2 />
            </RowAction>
          </div>
        )}
      </div>

      {open && (
        <div className="mx-1 mt-0.5 mb-1.5">
          {error ? (
            <p className="text-destructive px-1 text-xs">불러오지 못했습니다: {error}</p>
          ) : body === undefined ? (
            <p className="text-muted-foreground px-1 text-xs">불러오는 중…</p>
          ) : (
            <NoteBodyEditor id={note.id} initialHtml={body} />
          )}
        </div>
      )}
    </div>
  );
}

/** Inline title editor: Enter / leaving the field saves, Esc cancels, empty = follow the first line again. */
function TitleInput({ note, onDone }: { note: NoteMeta; onDone: () => void }) {
  const [value, setValue] = useState(note.autoTitle ? "" : note.title);
  const done = useRef(false);
  const commit = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (save) void useNoteStore.getState().rename(note.id, value).catch(() => {});
    onDone();
  };
  return (
    <input
      autoFocus
      value={value}
      placeholder={`${note.title} (비우면 첫 줄)`}
      onChange={(e) => setValue(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") commit(true);
        else if (e.key === "Escape") commit(false);
      }}
      onBlur={() => commit(true)}
      className="bg-background focus-visible:ring-ring/50 h-6 w-full rounded border px-1.5 text-sm outline-none focus-visible:ring-2"
    />
  );
}

/** How long typing must pause before the note is written to disk. */
const AUTOSAVE_MS = 500;

/** Image files on a clipboard / drop, in order. */
function imageFiles(data: DataTransfer): File[] {
  return [...data.items]
    .filter((i) => i.kind === "file" && i.type.startsWith("image/"))
    .map((i) => i.getAsFile())
    .filter((f): f is File => !!f);
}

/**
 * The unfolded note itself: a contentEditable that saves on its own. Its
 * content is set once on mount and then owned by the browser — React never
 * re-renders it, so the caret and IME composition (한글 입력) are never disturbed.
 */
function NoteBodyEditor({ id, initialHtml }: { id: string; initialHtml: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef(false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error" | "image">("idle");

  const flush = () => {
    window.clearTimeout(timer.current);
    const el = ref.current;
    if (!pending.current || !el) return;
    pending.current = false;
    setStatus("saving");
    useNoteStore
      .getState()
      .saveBody(id, el.innerHTML)
      .then(
        () => setStatus((s) => (s === "saving" ? "saved" : s)),
        () => setStatus("error"),
      );
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;

  const schedule = () => {
    pending.current = true;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, AUTOSAVE_MS);
  };

  useLayoutEffect(() => {
    const el = ref.current!;
    el.innerHTML = initialHtml;
    const { focusId, clearFocus } = useNoteStore.getState();
    if (focusId === id) {
      el.focus();
      clearFocus();
      el.scrollIntoView({ block: "nearest" });
    }
    // Collapsing the note or switching views unmounts the editor: save what's left.
    // (A layout cleanup still sees the element; a passive one may not.)
    return () => flushRef.current();
    // Mount only: later store updates must not overwrite what the user is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /** Puts the caret at a viewport point (where something was dropped). */
  const caretAt = (x: number, y: number) => {
    const range = document.caretRangeFromPoint?.(x, y);
    const el = ref.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (range && el.contains(range.startContainer)) {
      sel?.removeAllRanges();
      sel?.addRange(range);
    } else if (sel) {
      // Dropped on the padding / below the text: append at the end.
      sel.selectAllChildren(el);
      sel.collapseToEnd();
    }
  };

  const insertImages = async (files: Blob[]) => {
    setStatus("image");
    try {
      for (const file of files) {
        const src = await imageToDataUrl(file);
        ref.current?.focus();
        // execCommand keeps the browser's undo stack (Ctrl+Z) working.
        document.execCommand("insertImage", false, src);
      }
      setStatus("idle");
      schedule();
    } catch {
      setStatus("error");
    }
  };

  const onPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const images = imageFiles(e.clipboardData);
    if (images.length) {
      void insertImages(images);
      return;
    }
    // Text only: formatting, scripts and remote images from web pages are left behind.
    const text = e.clipboardData.getData("text/plain");
    if (text) document.execCommand("insertText", false, text); // fires `input` → autosave
  };

  // HTML5 drops (dev browser only: in the app Tauri takes file drops, see registerDrop above).
  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const images = imageFiles(e.dataTransfer);
    if (!images.length) return; // let the browser handle dropped text
    e.preventDefault();
    caretAt(e.clientX, e.clientY);
    void insertImages(images);
  };

  const insertRef = useRef(insertImages);
  insertRef.current = insertImages;
  useEffect(() => {
    const sink: NoteDropSink = (x, y, images, otherPaths) => {
      caretAt(x, y);
      if (otherPaths.length) {
        document.execCommand("insertText", false, otherPaths.join("\n")); // fires `input` → autosave
      }
      if (images.length) void insertRef.current(images);
    };
    noteDropSinks.set(id, sink);
    return () => {
      if (noteDropSinks.get(id) === sink) noteDropSinks.delete(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /** A file drag (Explorer or the app's explorer) is over this editor. */
  const dropTarget = useDnd(
    (s) => (s.payload?.kind === "os" || s.payload?.kind === "fs") && s.over?.dataset.drop === "note" && s.over.dataset.noteId === id,
  );

  return (
    <div>
      <div
        ref={ref}
        data-drop="note"
        data-note-id={id}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="노트 내용"
        data-placeholder="내용을 입력하거나 텍스트·이미지를 붙여 넣으세요 (자동 저장)"
        onInput={schedule}
        onPaste={onPaste}
        onDrop={onDrop}
        onKeyDown={(e) => {
          if (e.ctrlKey && !e.shiftKey && !e.altKey && e.code === "KeyS") {
            e.preventDefault();
            flush();
          } else if (e.key === "Escape") {
            ref.current?.blur();
          }
        }}
        onBlur={() => {
          flush();
          // Focus moved elsewhere in the app (not just to another window): drop an untouched new note.
          if (document.hasFocus()) useNoteStore.getState().discardIfEmpty(id);
        }}
        className={cn(
          "note-body bg-background/60 focus-visible:ring-ring/50 min-h-16 rounded-md border px-2.5 py-2 outline-none select-text focus-visible:ring-2",
          dropTarget && "ring-primary bg-primary/10 ring-2",
        )}
      />
      <div className="text-muted-foreground h-4 px-1 pt-0.5 text-[10px]">
        {status === "saving"
          ? "저장 중…"
          : status === "image"
            ? "이미지 처리 중…"
            : status === "error"
              ? <span className="text-destructive">저장하지 못했습니다</span>
              : status === "saved"
                ? "자동 저장됨"
                : ""}
      </div>
    </div>
  );
}

function RowAction({
  label,
  onClick,
  destructive,
  children,
}: {
  label: string;
  onClick: () => void;
  destructive?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Hint label={label}>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onDoubleClick={(e) => e.stopPropagation()}
        className={cn("text-muted-foreground hover:text-foreground rounded p-1 [&_svg]:size-3.5", destructive && "hover:text-destructive")}
      >
        {children}
      </button>
    </Hint>
  );
}
