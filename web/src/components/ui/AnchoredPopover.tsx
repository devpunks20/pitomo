import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

type AnchoredPopoverProps = {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  children: ReactNode;
  className?: string;
  matchWidth?: boolean;
  align?: "start" | "end";
  minWidth?: number;
  role?: string;
  labelledBy?: string;
};

const VIEW_PAD = 8;
const GAP = 6;
const MIN_BLOCK = 140;

function viewportBox() {
  const vv = window.visualViewport;
  if (vv) {
    return {
      left: vv.offsetLeft,
      top: vv.offsetTop,
      width: vv.width,
      height: vv.height,
    };
  }
  return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
}

function chromeInsets() {
  const dialogOpen = Boolean(document.querySelector(".confirm-dialog, .reminder-dialog"));
  const tabbar = document.querySelector(".app-tabbar");
  const topbar = document.querySelector(".app-topbar");
  const tabH =
    !dialogOpen && tabbar instanceof HTMLElement ? tabbar.getBoundingClientRect().height : 0;
  const topH = topbar instanceof HTMLElement && !dialogOpen ? topbar.getBoundingClientRect().bottom : 0;
  return { top: Math.max(VIEW_PAD, topH + 4), bottom: Math.max(VIEW_PAD, tabH + 4) };
}

export function AnchoredPopover({
  open,
  onClose,
  anchorRef,
  children,
  className,
  matchWidth = false,
  align = "start",
  minWidth,
  role,
  labelledBy,
}: AnchoredPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({});
  const [placement, setPlacement] = useState<"bottom" | "top">("bottom");

  useLayoutEffect(() => {
    if (!open) return;

    const update = () => {
      const anchor = anchorRef.current;
      const popover = popoverRef.current;
      if (!anchor || !popover) return;

      const rect = anchor.getBoundingClientRect();
      const view = viewportBox();
      const chrome = chromeInsets();
      const padX = VIEW_PAD;
      const maxWidth = Math.max(120, view.width - padX * 2);
      const desiredWidth = matchWidth
        ? rect.width
        : Math.max(minWidth ?? popover.offsetWidth, popover.offsetWidth);
      const width = Math.min(Math.max(desiredWidth, 0), maxWidth);

      let left = align === "end" ? rect.right - width : rect.left;
      const minLeft = view.left + padX;
      const maxLeft = view.left + view.width - width - padX;
      left = Math.min(Math.max(left, minLeft), Math.max(minLeft, maxLeft));

      const spaceBelow = view.top + view.height - rect.bottom - GAP - chrome.bottom;
      const spaceAbove = rect.top - view.top - GAP - chrome.top;
      const needed = Math.min(Math.max(popover.scrollHeight, MIN_BLOCK), 360);
      const placeBottom = spaceBelow >= Math.min(needed, MIN_BLOCK) || spaceBelow >= spaceAbove;

      if (placeBottom) {
        const maxHeight = Math.max(96, spaceBelow);
        setPlacement("bottom");
        setStyle({
          position: "fixed",
          top: rect.bottom + GAP,
          bottom: "auto",
          left,
          width,
          maxHeight,
          zIndex: 80,
        });
      } else {
        const maxHeight = Math.max(96, spaceAbove);
        setPlacement("top");
        setStyle({
          position: "fixed",
          top: "auto",
          bottom: view.top + view.height - rect.top + GAP,
          left,
          width,
          maxHeight,
          zIndex: 80,
        });
      }
    };

    update();
    const popover = popoverRef.current;
    const ro = popover ? new ResizeObserver(update) : null;
    if (popover) ro?.observe(popover);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [open, align, matchWidth, minWidth, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent | PointerEvent) => {
      const target = e.target as Node;
      if (anchorRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      onClose();
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  return createPortal(
    <div
      ref={popoverRef}
      className={["popover", `popover--${placement}`, className].filter(Boolean).join(" ")}
      style={style}
      role={role}
      aria-labelledby={labelledBy}
      data-placement={placement}
    >
      {children}
    </div>,
    document.body,
  );
}
