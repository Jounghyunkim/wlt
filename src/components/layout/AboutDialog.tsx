import { useEffect, useRef, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { ArrowLeft, Mail, SquareTerminal } from "lucide-react";
import hiddenImage from "@/assets/hidden-dummy.svg";
import { JohnnyLogo } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isDesktop } from "@/lib/backend";

const FEATURES: [string, string][] = [
  ["터미널", "PowerShell · cmd · WSL · Git Bash, SSH (비밀번호 · 키 · 에이전트)"],
  ["화면", "VS Code처럼 탭을 끌어 화면 분할, 탭별 테마 · 글꼴 크기"],
  ["파일", "로컬 · 서버(SFTP) 탐색기, 업로드 · 다운로드, 내장 편집기"],
  ["연결", "포트 포워딩 (로컬 · 원격 · SOCKS5)"],
  ["기록", "세션 히스토리, 입출력 로그"],
  ["보안", "비밀번호는 Windows 자격 증명 관리자에 저장"],
];

const CONTACT = "gadians2001@gmail.com";

/** Clicks on the JohnnyStudio logo, each within CLICK_GAP_MS of the last, that open the hidden page. */
const SECRET_CLICKS = 7;
const CLICK_GAP_MS = 800;

/** "About" popup for WLT and JohnnyStudio, opened from Johnny in the activity bar. */
export function AboutDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [version, setVersion] = useState("0.3.1");
  const [copied, setCopied] = useState(false);
  /** Easter egg: keep clicking the JohnnyStudio logo. */
  const [hidden, setHidden] = useState(false);
  const clicks = useRef({ count: 0, last: 0 });

  useEffect(() => {
    if (open && isDesktop) getVersion().then(setVersion, () => {});
    if (!open) {
      setCopied(false);
      setHidden(false);
      clicks.current = { count: 0, last: 0 };
    }
  }, [open]);

  const onLogoClick = () => {
    const now = Date.now();
    const c = clicks.current;
    c.count = now - c.last <= CLICK_GAP_MS ? c.count + 1 : 1;
    c.last = now;
    if (c.count >= SECRET_CLICKS) {
      clicks.current = { count: 0, last: 0 };
      setHidden(true);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {hidden ? (
          <HiddenPage onBack={() => setHidden(false)} />
        ) : (
          <>
            <DialogHeader className="items-center text-center sm:text-center">
              <SquareTerminal className="text-primary size-10" strokeWidth={1.5} />
              <DialogTitle className="text-lg">WLT Terminal</DialogTitle>
              <DialogDescription>버전 {version} · Windows x64</DialogDescription>
            </DialogHeader>

            <p className="text-sm leading-relaxed">
              <b>WLT</b>는 Windows에서 내 PC의 셸과 원격 Linux 서버를 한 창에서 다루는 경량 터미널입니다. PuTTY처럼
              가볍게, VS Code처럼 편리하게 쓰는 것을 목표로 만들었습니다.
            </p>

            <dl className="bg-muted/50 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 rounded-md px-3 py-2.5 text-xs">
              {FEATURES.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground font-medium">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>

            <div className="flex items-center gap-4 border-t pt-4">
              {/* No hint on purpose: the hidden page is found by clicking the logo again and again. */}
              <button
                type="button"
                aria-label="JohnnyStudio"
                onClick={onLogoClick}
                className="shrink-0 rounded-md transition-transform outline-none active:scale-95"
              >
                <JohnnyLogo className="text-foreground/85 size-20" />
              </button>
              <div className="grid gap-1.5 text-sm">
                <p className="font-semibold">JohnnyStudio</p>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  WLT를 만든 개발 스튜디오입니다. 로봇 <b className="text-foreground">Johnny</b>가 스튜디오의 마크이자
                  마스코트입니다.
                </p>
                {/* The webview can't hand mailto: links to a mail app, so clicking copies the address. */}
                <button
                  title="클릭하면 주소를 복사합니다"
                  onClick={() => {
                    void navigator.clipboard.writeText(CONTACT);
                    setCopied(true);
                  }}
                  className="text-primary inline-flex w-fit items-center gap-1.5 text-xs hover:underline"
                >
                  <Mail className="size-3.5" />
                  {CONTACT}
                  {copied && <span className="text-success no-underline">복사됨</span>}
                </button>
              </div>
            </div>

            <p className="text-muted-foreground text-[11px]">
              Built with Tauri · React · xterm.js · Monaco · Rust
              <br />© 2026 JohnnyStudio
            </p>

            <DialogFooter>
              <Button onClick={() => onOpenChange(false)}>닫기</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The About dialog's hidden page. Placeholder content for now: one picture and a handwritten line. */
function HiddenPage({ onBack }: { onBack: () => void }) {
  return (
    <div className="grid justify-items-center gap-5 py-2">
      <DialogTitle className="sr-only">JohnnyStudio 숨은 페이지</DialogTitle>
      <DialogDescription className="sr-only">숨은 페이지를 찾으셨습니다.</DialogDescription>
      <img
        src={hiddenImage}
        alt=""
        draggable={false}
        className="aspect-[8/5] w-full max-w-xl rounded-lg object-cover shadow-lg"
      />
      {/* Handwriting fonts that ship with Windows; they cover Latin only. */}
      <p
        className="text-foreground/90 text-center text-3xl leading-snug"
        style={{ fontFamily: '"Segoe Script", "Ink Free", "Brush Script MT", cursive' }}
      >
        You found Johnny&apos;s secret page. Thank you!
      </p>
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft />
        돌아가기
      </Button>
    </div>
  );
}
