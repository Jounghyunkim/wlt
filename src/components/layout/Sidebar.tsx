import { useMemo, useState } from "react";
import {
  ChevronRight,
  Copy,
  LayoutGrid,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Server,
  SquareTerminal,
  Trash2,
} from "lucide-react";
import { ExplorerView } from "@/components/explorer/ExplorerView";
import { HistoryView } from "@/components/history/HistoryView";
import { NotesView } from "@/components/notes/NotesView";
import { SearchView } from "@/components/search/SearchView";
import { RenameInput } from "./TabBar";
import { ViewHeader } from "./ViewHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Hint } from "@/components/ui/tooltip";
import type { ShellInfo } from "@/lib/backend";
import { beginPointerDrag, registerDrop, useDnd } from "@/lib/dnd";
import { cn } from "@/lib/utils";
import { groupSessions, useSessionStore, type SshSession } from "@/store/sessionStore";
import {
  DEFAULT_SETTINGS,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  orderShells,
  useSettingsStore,
} from "@/store/settingsStore";
import { useTabStore } from "@/store/tabStore";
import { presetTabs, useWorkspaceStore, type WorkspacePreset } from "@/store/workspaceStore";

/** Below the middle of a list row: the dragged item goes after it, otherwise before. */
function dropsAfter(el: HTMLElement, y: number) {
  const rect = el.getBoundingClientRect();
  return y > rect.top + rect.height / 2;
}

registerDrop("session", (payload, el, _x, y) => {
  if (payload.kind !== "session") return;
  useSessionStore.getState().moveSession(payload.sessionId, el.dataset.dropId!, dropsAfter(el, y));
});

registerDrop("shell", (payload, el, _x, y) => {
  if (payload.kind !== "shell" || payload.command === el.dataset.dropId) return;
  // The list as shown, which is already in the user's order.
  const shown = [...el.parentElement!.querySelectorAll<HTMLElement>('[data-drop="shell"]')].map((e) => e.dataset.dropId!);
  const order = shown.filter((c) => c !== payload.command);
  order.splice(order.indexOf(el.dataset.dropId!) + (dropsAfter(el, y) ? 1 : 0), 0, payload.command);
  useSettingsStore.getState().update({ shellOrder: order });
});

/** While a `kind` item is dragged over row `id`: which side of it the drop would land on. */
function useDropSide(kind: "session" | "shell", id: string): "before" | "after" | null {
  return useDnd((s) => {
    if (s.payload?.kind !== kind || s.over?.dataset.drop !== kind || s.over.dataset.dropId !== id) return null;
    return dropsAfter(s.over, s.y) ? "after" : "before";
  });
}

function DropLine({ side }: { side: "before" | "after" | null }) {
  if (!side) return null;
  return (
    <span
      className={cn("bg-primary pointer-events-none absolute inset-x-1 h-0.5 rounded-full", side === "before" ? "-top-px" : "-bottom-px")}
    />
  );
}

interface SidebarProps {
  shells: ShellInfo[];
  onOpenShell: (shell: ShellInfo) => void;
  onConnect: (session: SshSession) => void;
  onNewSession: () => void;
  onEditSession: (session: SshSession) => void;
}

/** Resizable panel next to the activity bar, showing the selected view. */
export function Sidebar(props: SidebarProps) {
  const sidebarWidth = useSettingsStore((s) => s.sidebarWidth);
  const view = useSettingsStore((s) => s.sidebarView);
  const side = useSettingsStore((s) => s.sidebarSide);

  return (
    <aside
      className={cn("bg-sidebar relative flex h-full shrink-0 flex-col", side === "left" ? "border-r" : "border-l")}
      style={{ width: sidebarWidth }}
    >
      <ResizeHandle side={side} />
      {view === "explorer" ? (
        <ExplorerView />
      ) : view === "history" ? (
        <HistoryView />
      ) : view === "search" ? (
        <SearchView />
      ) : view === "notes" ? (
        <NotesView />
      ) : (
        <TerminalsView {...props} />
      )}
      <p className="text-muted-foreground border-t px-3 py-1.5 text-[11px]">WLT v0.3.2 · by JohnnyStudio</p>
    </aside>
  );
}

function TerminalsView({ shells, onOpenShell, onConnect, onNewSession, onEditSession }: SidebarProps) {
  const sessions = useSessionStore((s) => s.sessions);
  const removeSession = useSessionStore((s) => s.removeSession);
  const duplicateSession = useSessionStore((s) => s.duplicateSession);
  const shellOrder = useSettingsStore((s) => s.shellOrder);
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groupSessions(
      sessions.filter((s) => !q || [s.name, s.host, s.username, s.group].some((v) => v.toLowerCase().includes(q))),
    );
  }, [sessions, query]);
  const orderedShells = useMemo(() => orderShells(shells, shellOrder), [shells, shellOrder]);

  return (
    <>
      <ViewHeader title="터미널" />

      <ScrollArea className="min-h-0 flex-1">
        <SectionTitle
          action={
            <Hint label="새 SSH 세션">
              <Button variant="ghost" size="iconSm" className="-my-1.5 -mr-2" onClick={onNewSession}>
                <Plus />
              </Button>
            </Hint>
          }
        >
          SSH 세션
        </SectionTitle>

        <div className="relative px-2 pb-2">
          <Search className="text-muted-foreground absolute top-2 left-4 size-3.5" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="세션 검색"
            className="h-7 pl-7 text-xs"
          />
        </div>

        {sessions.length === 0 && (
          <div className="grid justify-items-center gap-3 px-4 py-6 text-center">
            <p className="text-muted-foreground text-xs">저장된 세션이 없습니다.</p>
            <Button size="xs" onClick={onNewSession}>
              <Plus />새 SSH 세션 추가
            </Button>
          </div>
        )}

        <div className="px-2 pb-4">
          {grouped.map(([group, items]) => {
            const isCollapsed = group !== "" && collapsed[group];
            return (
              <div key={group || "__none"}>
                {group && (
                  <button
                    className="text-muted-foreground hover:text-foreground flex w-full items-center gap-1 px-1 py-1 text-xs font-medium"
                    onClick={() => setCollapsed((c) => ({ ...c, [group]: !c[group] }))}
                  >
                    <ChevronRight className={cn("size-3.5 transition-transform", !isCollapsed && "rotate-90")} />
                    {group}
                    <span className="ml-auto tabular-nums">{items.length}</span>
                  </button>
                )}
                {!isCollapsed &&
                  items.map((s) => (
                    <SessionItem
                      key={s.id}
                      session={s}
                      indented={!!group}
                      onConnect={() => onConnect(s)}
                      onEdit={() => onEditSession(s)}
                      onDuplicate={() => duplicateSession(s.id)}
                      onDelete={() => {
                        if (confirm(`'${s.name}' 세션을 삭제할까요?`)) removeSession(s.id);
                      }}
                    />
                  ))}
              </div>
            );
          })}
        </div>

        <SectionTitle>로컬 셸</SectionTitle>
        <div className="px-2 pb-4">
          {orderedShells.map((sh) => (
            <ShellItem key={sh.command} shell={sh} onOpen={() => onOpenShell(sh)} />
          ))}
        </div>

        <WorkspacePresets />
      </ScrollArea>
    </>
  );
}

/** Saved tab arrangements: click to open one, the save button keeps the current screen. */
function WorkspacePresets() {
  const presets = useWorkspaceStore((s) => s.presets);
  const hasTerminal = useTabStore((s) => s.tabs.some((t) => !t.parkedAt && t.target.type !== "editor"));
  const [editingId, setEditingId] = useState<string | null>(null);

  const save = () => {
    // Saved under a default name, which is then open for typing a better one.
    const preset = useWorkspaceStore.getState().saveCurrent();
    if (preset) setEditingId(preset.id);
  };

  return (
    <>
      <SectionTitle
        action={
          <Hint label={hasTerminal ? "현재 탭 구성을 프리셋으로 저장" : "저장하려면 터미널 탭을 먼저 여세요"}>
            {/* aria-disabled, not disabled: a disabled button would not show the hint. */}
            <Button
              variant="ghost"
              size="iconSm"
              className={cn("-my-1.5 -mr-2", !hasTerminal && "opacity-50")}
              aria-label="현재 탭 구성을 프리셋으로 저장"
              aria-disabled={!hasTerminal}
              onClick={() => hasTerminal && save()}
            >
              <Save />
            </Button>
          </Hint>
        }
      >
        워크스페이스 프리셋
      </SectionTitle>
      <div className="px-2 pb-4">
        {presets.length === 0 && (
          <p className="text-muted-foreground px-2 py-1 text-xs">
            열어 둔 탭과 분할 배치를 저장해 두고 한 번에 다시 엽니다.
          </p>
        )}
        {presets.map((p) => (
          <PresetItem
            key={p.id}
            preset={p}
            editing={editingId === p.id}
            canOverwrite={hasTerminal}
            onEdit={() => setEditingId(p.id)}
            onEditDone={(name) => {
              if (name !== null) useWorkspaceStore.getState().rename(p.id, name);
              setEditingId(null);
            }}
          />
        ))}
      </div>
    </>
  );
}

interface PresetItemProps {
  preset: WorkspacePreset;
  editing: boolean;
  canOverwrite: boolean;
  onEdit: () => void;
  onEditDone: (name: string | null) => void;
}

function PresetItem({ preset, editing, canOverwrite, onEdit, onEditDone }: PresetItemProps) {
  const tabs = useMemo(() => presetTabs(preset.layout), [preset.layout]);
  const { load, overwrite, remove } = useWorkspaceStore.getState();

  const open = () => {
    if (editing) return;
    const openTabs = useTabStore.getState().tabs.filter((t) => !t.parkedAt).length;
    if (
      openTabs &&
      !confirm(`현재 열린 탭 ${openTabs}개를 닫고 '${preset.name}' 워크스페이스를 불러올까요?\n잠긴 탭은 닫히지 않고 그대로 남습니다.`)
    ) {
      return;
    }
    load(preset.id);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      title={[`${preset.name} — 탭 ${tabs.length}개`, ...tabs.map((t) => `· ${t.title}${t.cwd ? `  (${t.cwd})` : ""}`), "클릭하여 불러오기"].join("\n")}
      onClick={open}
      onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && open()}
      className="group hover:bg-accent focus-visible:bg-accent flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 outline-none"
    >
      <LayoutGrid className="size-4 shrink-0 text-violet-400" />
      {editing ? (
        <RenameInput initial={preset.name} label="프리셋 이름" onDone={onEditDone} />
      ) : (
        <>
          <span className="min-w-0 flex-1 truncate text-sm">{preset.name}</span>
          <span className="text-muted-foreground shrink-0 text-[11px] tabular-nums group-focus-within:hidden group-hover:hidden">
            탭 {tabs.length}
          </span>
          <div className="hidden shrink-0 items-center group-focus-within:flex group-hover:flex">
            <IconAction label="이름 변경" onClick={onEdit}>
              <Pencil />
            </IconAction>
            {canOverwrite && (
              <IconAction
                label="현재 탭 구성으로 덮어쓰기"
                onClick={() => {
                  if (confirm(`'${preset.name}' 프리셋을 현재 탭 구성으로 덮어쓸까요?`)) overwrite(preset.id);
                }}
              >
                <RefreshCw />
              </IconAction>
            )}
            <IconAction
              label="삭제"
              destructive
              onClick={() => {
                if (confirm(`'${preset.name}' 프리셋을 삭제할까요?`)) remove(preset.id);
              }}
            >
              <Trash2 />
            </IconAction>
          </div>
        </>
      )}
    </div>
  );
}

function ShellItem({ shell, onOpen }: { shell: ShellInfo; onOpen: () => void }) {
  const dropSide = useDropSide("shell", shell.command);
  const dragging = useDnd((s) => s.payload?.kind === "shell" && s.payload.command === shell.command);
  return (
    <button
      data-drop="shell"
      data-drop-id={shell.command}
      title="클릭하여 열기 · 끌어서 순서 변경"
      onClick={onOpen}
      onPointerDown={(e) => beginPointerDrag(e, () => ({ kind: "shell", command: shell.command, label: shell.name }))}
      className={cn(
        "hover:bg-accent relative flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm",
        dragging && "opacity-50",
      )}
    >
      <DropLine side={dropSide} />
      <SquareTerminal className="text-muted-foreground size-4" />
      <span className="truncate">{shell.name}</span>
    </button>
  );
}

/** Drag handle on the sidebar's inner edge. Double-click restores the default width. */
function ResizeHandle({ side }: { side: "left" | "right" }) {
  const update = useSettingsStore((s) => s.update);
  const [dragging, setDragging] = useState(false);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = useSettingsStore.getState().sidebarWidth;
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    setDragging(true);
    // Keep the resize cursor and suppress text selection even when the pointer outruns the handle.
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onMove = (ev: PointerEvent) => {
      // On the right side the handle is on the sidebar's left edge, so dragging left widens it.
      const delta = (ev.clientX - startX) * (side === "left" ? 1 : -1);
      const width = Math.round(startWidth + delta);
      update({ sidebarWidth: Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width)) });
    };
    const onUp = () => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      setDragging(false);
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="사이드바 너비 조절"
      title="드래그하여 너비 조절 · 더블클릭하면 기본값"
      onPointerDown={onPointerDown}
      onDoubleClick={() => update({ sidebarWidth: DEFAULT_SETTINGS.sidebarWidth })}
      className={cn(
        "hover:bg-primary/60 absolute inset-y-0 z-20 w-2 cursor-col-resize transition-colors",
        side === "left" ? "-right-1" : "-left-1",
        dragging && "bg-primary/60",
      )}
    />
  );
}

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="text-muted-foreground flex items-center px-4 pt-3 pb-1.5 text-[11px] font-semibold tracking-wider uppercase">
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {action}
    </div>
  );
}

interface SessionItemProps {
  session: SshSession;
  indented: boolean;
  onConnect: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

function SessionItem({ session, indented, onConnect, onEdit, onDuplicate, onDelete }: SessionItemProps) {
  const dropSide = useDropSide("session", session.id);
  const dragging = useDnd((s) => s.payload?.kind === "session" && s.payload.sessionId === session.id);
  return (
    <div
      role="button"
      tabIndex={0}
      title="더블클릭하여 연결 · 끌어서 순서 변경"
      data-drop="session"
      data-drop-id={session.id}
      onPointerDown={(e) => beginPointerDrag(e, () => ({ kind: "session", sessionId: session.id, label: session.name }))}
      onDoubleClick={onConnect}
      onKeyDown={(e) => e.key === "Enter" && onConnect()}
      className={cn(
        "group hover:bg-accent focus-visible:bg-accent relative flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 outline-none",
        indented && "pl-5",
        dragging && "opacity-50",
      )}
    >
      <DropLine side={dropSide} />
      <Server className="text-muted-foreground size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm">{session.name}</div>
        <div className="text-muted-foreground truncate font-mono text-[11px]">
          {session.username}@{session.host}
          {session.port !== 22 && `:${session.port}`}
        </div>
      </div>
      <div className="hidden shrink-0 items-center group-hover:flex group-focus-within:flex">
        <IconAction label="편집" onClick={onEdit}>
          <Pencil />
        </IconAction>
        <IconAction label="복제" onClick={onDuplicate}>
          <Copy />
        </IconAction>
        <IconAction label="삭제" onClick={onDelete} destructive>
          <Trash2 />
        </IconAction>
      </div>
    </div>
  );
}

function IconAction({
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
        className={cn(
          "text-muted-foreground hover:text-foreground rounded p-1 [&_svg]:size-3.5",
          destructive && "hover:text-destructive",
        )}
      >
        {children}
      </button>
    </Hint>
  );
}
