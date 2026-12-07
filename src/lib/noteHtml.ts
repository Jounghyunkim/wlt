/**
 * Note bodies are small HTML documents made in a contentEditable editor:
 * text, line breaks, basic emphasis and pasted images (as data: URLs).
 * Everything else is dropped — on save and again before rendering — so a
 * note can never carry scripts, event handlers, styles or remote resources.
 */

/** Kept as-is (without attributes). Other elements are unwrapped: their text stays. */
const ALLOWED = new Set(["DIV", "P", "BR", "B", "STRONG", "I", "EM", "U", "S", "STRIKE", "IMG"]);
/** Dropped together with their content. */
const DROP = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "TEMPLATE", "HEAD", "TITLE", "META", "LINK", "SVG", "MATH"]);
const IMAGE_SRC = /^data:image\/(png|jpeg|gif|webp|bmp);base64,[a-z0-9+/=\s]+$/i;

export function sanitizeNoteHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const out = document.createElement("div");
  const copy = (from: Node, to: Node) => {
    for (const node of [...from.childNodes]) {
      if (node.nodeType === Node.TEXT_NODE) {
        to.appendChild(document.createTextNode(node.textContent ?? ""));
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const el = node as Element;
      const tag = el.tagName.toUpperCase();
      if (DROP.has(tag)) continue;
      if (!ALLOWED.has(tag)) {
        copy(el, to);
        continue;
      }
      if (tag === "IMG") {
        const src = el.getAttribute("src") ?? "";
        if (IMAGE_SRC.test(src)) {
          const img = document.createElement("img");
          img.setAttribute("src", src);
          to.appendChild(img);
        }
        continue;
      }
      const clean = document.createElement(tag.toLowerCase());
      copy(el, clean);
      to.appendChild(clean);
    }
  };
  copy(doc.body, out);
  return out.innerHTML;
}

/** True when the body has neither text nor images. */
export function isNoteEmpty(html: string): boolean {
  const div = document.createElement("div");
  div.innerHTML = sanitizeNoteHtml(html);
  return !div.textContent?.trim() && !div.querySelector("img");
}

/** First non-empty line of text, for a note saved without a title. */
export function firstLine(html: string): string {
  const div = document.createElement("div");
  // Every block start / end, <br> and image (shown as a block) is a line break in the editor.
  div.innerHTML = sanitizeNoteHtml(html).replace(/<\/?(br|div|p)>|<img [^>]*>/gi, "\n$&");
  return (div.textContent ?? "").split("\n").map((l) => l.trim()).find(Boolean)?.slice(0, 60) ?? "";
}

/** Longest side of a pasted image; screenshots bigger than this are scaled down. */
const MAX_IMAGE_SIDE = 1600;
/** Images under this size (and side) are kept byte for byte. */
const KEEP_ORIGINAL_BYTES = 1.5 * 1024 * 1024;
/** Formats the sanitizer accepts; anything else (e.g. SVG) is re-encoded. */
const KEEP_TYPES = /^image\/(png|jpeg|gif|webp|bmp)$/;

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * A pasted / dropped image as a data: URL, scaled down when it is very large.
 * Decoded with createImageBitmap, not <img src="blob:…">: the app's CSP
 * (`img-src 'self' data:`) blocks blob: URLs, so that route fails in the app.
 */
export async function imageToDataUrl(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.max(bitmap.width, bitmap.height);
    if (side <= MAX_IMAGE_SIDE && file.size <= KEEP_ORIGINAL_BYTES && KEEP_TYPES.test(file.type)) {
      return await readAsDataUrl(file);
    }
    const scale = Math.min(1, MAX_IMAGE_SIDE / side);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // WebP keeps screenshots sharp at a fraction of PNG's size.
    return canvas.toDataURL("image/webp", 0.92);
  } finally {
    bitmap.close();
  }
}

const IMAGE_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
};

/** MIME type of an image file path, or null when it is not an image a note takes. */
export function imageTypeOf(path: string): string | null {
  return IMAGE_EXT[path.split(".").at(-1)?.toLowerCase() ?? ""] ?? null;
}
