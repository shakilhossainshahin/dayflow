"use client";

import { AnimatePresence, motion } from "framer-motion";
import { BellRing, TriangleAlert, X } from "lucide-react";
import { useToasts } from "@/store/toasts";

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 480, damping: 34 }}
            className="glass-strong pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl px-4 py-3"
            role={t.tone === "error" ? "alert" : "status"}
          >
            {t.tone === "reminder" && <BellRing size={18} className="shrink-0 text-ios-orange" />}
            {t.tone === "error" && <TriangleAlert size={18} className="shrink-0 text-ios-red" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{t.title}</p>
              {t.description && <p className="truncate text-[12px] text-muted">{t.description}</p>}
            </div>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick();
                  dismiss(t.id);
                }}
                className="shrink-0 rounded-full px-2.5 py-1 text-[13px] font-semibold text-ios-blue hover:bg-ios-blue/10"
              >
                {t.action.label}
              </button>
            )}
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => dismiss(t.id)}
              className="shrink-0 text-muted hover:text-[var(--fg)]"
            >
              <X size={14} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
