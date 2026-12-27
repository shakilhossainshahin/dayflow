"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/cn";

interface Props {
  checked: boolean;
  onChange: () => void;
  color?: string;
  size?: number;
  label: string;
  className?: string;
}

/** iOS Reminders-style round checkbox with a spring check-off. */
export function Checkbox({ checked, onChange, color = "#0A84FF", size = 22, label, className }: Props) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      whileTap={{ scale: 0.82 }}
      transition={{ type: "spring", stiffness: 500, damping: 25 }}
      className={cn("relative grid shrink-0 place-items-center rounded-full", className)}
      style={{
        width: size,
        height: size,
        border: `1.75px solid ${checked ? color : "color-mix(in srgb, currentColor 35%, transparent)"}`,
        background: checked ? color : "transparent",
        transition: "background 180ms ease, border-color 180ms ease",
      }}
    >
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} aria-hidden>
        <motion.path
          d="M5 12.5l4.2 4.2L19 7"
          fill="none"
          stroke="white"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        />
      </svg>
    </motion.button>
  );
}
