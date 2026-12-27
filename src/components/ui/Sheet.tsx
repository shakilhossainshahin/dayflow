"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface Props {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** "sheet": bottom sheet on mobile, centered card on desktop. "top": command-palette position. */
  variant?: "sheet" | "top";
  labelledBy?: string;
}

export function Sheet({ open, onClose, title, children, footer, className, variant = "sheet", labelledBy }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            "fixed inset-0 z-50 flex justify-center",
            variant === "top" ? "items-start pt-[12vh] px-4" : "items-end sm:items-center sm:p-6",
          )}
        >
          <motion.div
            className="absolute inset-0 bg-black/25 dark:bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={labelledBy ? undefined : title}
            aria-labelledby={labelledBy}
            className={cn(
              "glass-strong relative flex max-h-[92dvh] w-full flex-col overflow-hidden",
              variant === "top"
                ? "max-w-xl rounded-[22px]"
                : "rounded-t-[28px] sm:max-w-lg sm:rounded-[28px] pb-[env(safe-area-inset-bottom)]",
              className,
            )}
            initial={variant === "top" ? { opacity: 0, scale: 0.96, y: -8 } : { opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={variant === "top" ? { opacity: 0, scale: 0.97 } : { opacity: 0, y: 40, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
          >
            {title && (
              <div className="flex items-center justify-between px-5 pt-4 pb-2">
                <div className="mx-auto h-1.5 w-10 rounded-full bg-black/15 dark:bg-white/20 sm:hidden absolute left-1/2 top-2 -translate-x-1/2" />
                <h2 id={labelledBy} className="text-[17px] font-semibold tracking-tight">{title}</h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="grid h-8 w-8 place-items-center rounded-full bg-black/5 text-muted transition hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15"
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
            {footer && <div className="border-t hairline px-5 py-3">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
