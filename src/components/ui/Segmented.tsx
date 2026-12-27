"use client";

import { motion } from "framer-motion";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface Option<T extends string> { value: T; label: ReactNode; ariaLabel?: string }

interface Props<T extends string> {
  value: T;
  onChange: (v: T) => void;
  options: Option<T>[];
  className?: string;
  size?: "sm" | "md";
}

/** iOS segmented control with a sliding glass thumb. */
export function Segmented<T extends string>({ value, onChange, options, className, size = "md" }: Props<T>) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      className={cn("relative inline-flex rounded-[10px] bg-black/[0.06] p-0.5 dark:bg-white/10", className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={o.ariaLabel}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative z-0 flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] font-medium transition-colors",
              size === "sm" ? "px-2.5 py-1 text-[12px]" : "px-3.5 py-1.5 text-[13px]",
              active ? "text-[var(--fg)]" : "text-muted hover:text-[var(--fg)]",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 -z-10 rounded-[8px] bg-white shadow-[0_1px_4px_rgb(0_0_0/0.12)] dark:bg-white/20"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
