import { useState } from "react";
import { Check, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { BRAND_ICONS, EMOJI_GROUPS, brandIconId, brandOf, normalizeIcon, type BrandKey } from "@/lib/tabIcons";
import { cn } from "@/lib/utils";

interface TabIconProps {
  /** `brand:<key>` or an emoji; unset = `fallback`. */
  icon?: string;
  fallback: LucideIcon;
  /** Sizes the box (e.g. `size-3`); an emoji is scaled to fill it. */
  className?: string;
}

/** A tab's icon: its custom logo / emoji, or the default icon of its kind. */
export function TabIcon({ icon, fallback: Fallback, className }: TabIconProps) {
  const brand = brandOf(icon);
  if (brand) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        role="img"
        aria-label={brand.label}
        className={cn("shrink-0", className)}
        style={brand.color ? { color: brand.color } : undefined}
      >
        <path d={brand.path} />
      </svg>
    );
  }
  // An unknown `brand:` id (saved by a newer version) falls back to the default icon.
  if (!icon || icon.startsWith("brand:")) return <Fallback className={cn("shrink-0", className)} />;
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center overflow-visible leading-none", className)}
      style={{ containerType: "size" }}
    >
      <span style={{ fontSize: "100cqh", fontFamily: '"Segoe UI Emoji", "Noto Color Emoji", sans-serif' }}>{icon}</span>
    </span>
  );
}

interface IconPickerDialogProps {
  open: boolean;
  /** What the icon is for, e.g. the tab's title. */
  subject: string;
  current?: string;
  fallback: LucideIcon;
  onOpenChange: (open: boolean) => void;
  /** `undefined` = back to the default icon. */
  onPick: (icon: string | undefined) => void;
}

/** Logo / emoji picker for a tab (tab menu → "탭 아이콘"). */
export function IconPickerDialog({ open, subject, current, fallback, onOpenChange, onPick }: IconPickerDialogProps) {
  const [custom, setCustom] = useState("");
  const pick = (icon: string | undefined) => {
    onPick(icon);
    setCustom("");
    onOpenChange(false);
  };
  const customIcon = normalizeIcon(custom);

  const cell = (id: string | undefined, label: string, content: React.ReactNode) => (
    <button
      key={id ?? "default"}
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={current === id}
      onClick={() => pick(id)}
      className={cn(
        "hover:bg-accent focus-visible:ring-ring relative flex size-9 items-center justify-center rounded-md outline-none focus-visible:ring-2",
        current === id && "bg-accent ring-primary ring-1",
      )}
    >
      {content}
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">탭 아이콘</DialogTitle>
          <DialogDescription className="truncate text-xs">'{subject}' 탭에 표시할 아이콘을 고르세요.</DialogDescription>
        </DialogHeader>

        <div className="grid max-h-[60vh] gap-3 overflow-y-auto pr-1">
          <section>
            <h3 className="text-muted-foreground mb-1 text-[11px] font-semibold">AI · 도구</h3>
            <div className="flex flex-wrap gap-0.5">
              {cell(undefined, "기본 아이콘", <TabIcon fallback={fallback} className="text-muted-foreground size-5" />)}
              {(Object.keys(BRAND_ICONS) as BrandKey[]).map((key) =>
                cell(
                  brandIconId(key),
                  BRAND_ICONS[key].label,
                  <TabIcon icon={brandIconId(key)} fallback={fallback} className="size-5" />,
                ),
              )}
            </div>
          </section>

          {EMOJI_GROUPS.map((group) => (
            <section key={group.label}>
              <h3 className="text-muted-foreground mb-1 text-[11px] font-semibold">{group.label}</h3>
              <div className="flex flex-wrap gap-0.5">
                {group.emojis.map((emoji) => cell(emoji, emoji, <TabIcon icon={emoji} fallback={fallback} className="size-5" />))}
              </div>
            </section>
          ))}
        </div>

        <form
          className="flex items-center gap-2 border-t pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (customIcon) pick(customIcon);
          }}
        >
          <Input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="다른 이모지 직접 입력 (Win + . 으로 이모지 창 열기)"
            aria-label="이모지 직접 입력"
            className="h-8 text-sm"
          />
          <Button type="submit" size="sm" disabled={!customIcon}>
            <Check />
            적용
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
