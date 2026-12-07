import { useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { marked } from "marked";
import { Loader2 } from "lucide-react";
import { backend, isDesktop } from "@/lib/backend";
import { fsApi, type FsTarget } from "@/lib/fs";
import { imageTypeOf } from "@/lib/noteHtml";
import type { PreviewKind } from "@/store/previewStore";
import { useTabStore } from "@/store/tabStore";

type Monaco = typeof import("@/lib/monaco");

/** Waits this long after the last keystroke before rendering again. */
const RENDER_DELAY_MS = 250;

/**
 * Where `ref` (a link or image in the file at `base`) points, as a path on the same machine;
 * null for web links and anything else outside it.
 */
function resolvePath(base: string, ref: string): string | null {
  let r = ref.trim().replace(/[?#].*$/, "");
  if (!r) return null;
  if (/^file:\/\//i.test(r)) r = r.replace(/^file:\/\/\/?/i, "");
  else if (/^[a-z][a-z0-9+.-]*:/i.test(r) && !/^[a-z]:[\\/]/i.test(r)) return null; // http:, data:, mailto: …
  try {
    r = decodeURIComponent(r);
  } catch {
    /* keep it as written */
  }
  const windows = base.includes("\\") || /^[a-z]:/i.test(base);
  if (windows ? /^([a-z]:[\\/]|\\\\)/i.test(r) : r.startsWith("/")) return windows ? r.replace(/\//g, "\\") : r;
  if (windows && /^[\\/]/.test(r)) return `${base.slice(0, 2)}${r.replace(/\//g, "\\")}`; // "/x" = this drive's root
  const parts = base.split(/[\\/]/);
  parts.pop(); // the file's own name
  for (const seg of r.split(/[\\/]/)) {
    if (seg === "..") {
      if (parts.length > 1) parts.pop();
    } else if (seg && seg !== ".") parts.push(seg);
  }
  return parts.join(windows ? "\\" : "/");
}

const toDataUrl = (bytes: ArrayBuffer, type: string) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([bytes], { type }));
  });

/** GitHub-style heading anchor: "Quick Start!" → "quick-start". */
const slug = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s+/g, "-");

/**
 * Inlines what the page needs from disk, since the app's CSP only lets in data: images:
 * local images become data: URLs and relative stylesheets become <style> blocks.
 */
async function inlineResources(doc: Document, fs: FsTarget, base: string, cache: Map<string, string | null>) {
  const cached = async (key: string, load: () => Promise<string>) => {
    if (!cache.has(key)) cache.set(key, await load().catch(() => null));
    return cache.get(key) ?? null;
  };
  const jobs: Promise<void>[] = [];
  for (const img of doc.querySelectorAll("img")) {
    const src = img.getAttribute("src") ?? "";
    if (src.startsWith("data:")) continue;
    const path = resolvePath(base, src);
    const type = path && imageTypeOf(path);
    // Only local images can be read for now (no binary reads over SFTP); the rest show their alt text.
    if (!path || !type || fs.kind !== "local") {
      img.removeAttribute("src");
      img.classList.add("preview-missing");
      if (src && !img.title) img.title = `미리보기에서 표시할 수 없는 이미지: ${src}`;
      continue;
    }
    jobs.push(
      cached(`img|${path}`, async () => toDataUrl(await backend.noteReadImage(path), type)).then((url) => {
        if (url) img.setAttribute("src", url);
        else {
          img.removeAttribute("src");
          img.classList.add("preview-missing");
          img.title = `이미지를 열 수 없습니다: ${path}`;
        }
      }),
    );
  }
  for (const link of doc.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"][href]')) {
    const path = resolvePath(base, link.getAttribute("href") ?? "");
    if (!path) continue;
    jobs.push(
      cached(`css|${path}`, async () => (await fsApi.readText(fs, path)).content).then((css) => {
        if (css === null) return;
        const style = doc.createElement("style");
        style.textContent = css;
        link.replaceWith(style);
      }),
    );
  }
  await Promise.all(jobs);
}

/** Colors fenced code blocks with Monaco's tokenizer (already loaded by the editor). */
async function highlightCode(root: ParentNode, monaco: Monaco | null) {
  if (!monaco) return;
  const known = new Set(monaco.languages.getLanguages().flatMap((l) => [l.id, ...(l.aliases ?? []).map((a) => a.toLowerCase())]));
  const idOf = (name: string) =>
    monaco.languages.getLanguages().find((l) => l.id === name || l.aliases?.some((a) => a.toLowerCase() === name))?.id;
  await Promise.all(
    [...root.querySelectorAll<HTMLElement>("pre > code[class*='language-']")].map(async (code) => {
      const name = /language-([\w#+-]+)/.exec(code.className)?.[1]?.toLowerCase();
      const id = name && known.has(name) ? idOf(name) : undefined;
      if (!id) return;
      try {
        // Markdown leaves a trailing newline, which colorize would render as an empty last line.
        const html = await monaco.editor.colorize((code.textContent ?? "").replace(/\n$/, ""), id, {});
        code.innerHTML = html.replace(/(<br\s*\/?>)+$/, "");
      } catch {
        /* plain text is fine */
      }
    }),
  );
}

/** Renders Markdown into safe HTML for the preview pane. */
async function renderMarkdown(text: string, fs: FsTarget, path: string, cache: Map<string, string | null>, monaco: Monaco | null) {
  const raw = marked.parse(text, { gfm: true, async: false }) as string;
  const clean = DOMPurify.sanitize(raw, { USE_PROFILES: { html: true } });
  const doc = new DOMParser().parseFromString(`<body>${clean}</body>`, "text/html");
  const seen = new Map<string, number>();
  for (const h of doc.querySelectorAll("h1, h2, h3, h4, h5, h6")) {
    const id = slug(h.textContent ?? "");
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    h.id = n ? `${id}-${n}` : id;
  }
  await Promise.all([inlineResources(doc, fs, path, cache), highlightCode(doc.body, monaco)]);
  return doc.body.innerHTML;
}

/** The HTML page as written, with its local images and stylesheets inlined. Scripts are not run. */
async function renderHtml(text: string, fs: FsTarget, path: string, cache: Map<string, string | null>) {
  const doc = new DOMParser().parseFromString(text, "text/html");
  await inlineResources(doc, fs, path, cache);
  return `<!doctype html>\n${doc.documentElement.outerHTML}`;
}

/**
 * A rendered view of a Markdown or HTML file, shown in its editor tab in place of the source.
 * Links: web links open in the browser, links to other files open them in a new editor tab,
 * `#anchors` scroll within the page.
 */
export function FilePreview({
  kind,
  text,
  fs,
  path,
  monaco,
  background,
}: {
  kind: PreviewKind;
  /** Current editor content (unsaved changes included). */
  text: string;
  fs: FsTarget;
  path: string;
  monaco: Monaco | null;
  background: string;
}) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cache = useRef(new Map<string, string | null>());
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(
      () => {
        const render = kind === "markdown" ? renderMarkdown(text, fs, path, cache.current, monaco) : renderHtml(text, fs, path, cache.current);
        render.then(
          (out) => {
            if (stale) return;
            setHtml(out);
            setError(null);
          },
          (e) => !stale && setError(String(e)),
        );
      },
      html === null ? 0 : RENDER_DELAY_MS,
    );
    return () => {
      stale = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, text, path, monaco]);

  /** Handles a click on a link in the preview; returns true when it took over. */
  const followLink = (a: HTMLAnchorElement, scrollRoot: ParentNode & { getElementById?: (id: string) => HTMLElement | null }) => {
    const href = a.getAttribute("href") ?? "";
    if (!href) return false;
    if (href.startsWith("#")) {
      const id = decodeURIComponent(href.slice(1));
      const el = scrollRoot.getElementById?.(id) ?? (scrollRoot.querySelector(`[id="${CSS.escape(id)}"], a[name="${CSS.escape(id)}"]`) as HTMLElement | null);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
      return true;
    }
    if (/^(https?:|mailto:)/i.test(href)) {
      if (isDesktop) void fsApi.open(href);
      return true;
    }
    const target = resolvePath(path, href);
    if (target) useTabStore.getState().openEditor(fs, target);
    return true;
  };
  const followRef = useRef(followLink);
  followRef.current = followLink;

  /** Scroll position of the HTML page, kept across re-renders while typing. */
  const frameScroll = useRef({ x: 0, y: 0 });

  // Links inside the HTML page: the frame runs no scripts, so the parent listens for clicks.
  const onFrameLoad = () => {
    const win = frameRef.current?.contentWindow;
    const doc = frameRef.current?.contentDocument;
    if (!doc || !win) return;
    win.scrollTo(frameScroll.current.x, frameScroll.current.y);
    win.addEventListener("scroll", () => (frameScroll.current = { x: win.scrollX, y: win.scrollY }), { passive: true });
    doc.addEventListener("click", (e) => {
      const a = (e.target as Element | null)?.closest?.("a");
      if (a && followRef.current(a as HTMLAnchorElement, doc)) e.preventDefault();
    });
  };

  if (error) return <div className="text-destructive p-6 text-sm break-words">미리보기를 만들 수 없습니다: {error}</div>;
  if (html === null) {
    return (
      <div className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" />
        미리보기 만드는 중…
      </div>
    );
  }

  if (kind === "html") {
    return (
      // allow-same-origin (without allow-scripts) lets the parent handle link clicks; the page's own scripts never run.
      <iframe
        ref={frameRef}
        title="HTML 미리보기"
        sandbox="allow-same-origin"
        srcDoc={html}
        onLoad={onFrameLoad}
        className="h-full w-full border-0 bg-white"
      />
    );
  }

  return (
    <div className="h-full overflow-auto" style={{ background }}>
      <article
        className="md-preview mx-auto max-w-4xl px-8 py-6"
        onClick={(e) => {
          const a = (e.target as Element).closest("a");
          if (a && followLink(a, e.currentTarget)) e.preventDefault();
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
