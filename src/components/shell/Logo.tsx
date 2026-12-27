export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="dfg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5AC8FA" />
          <stop offset="0.55" stopColor="#0A84FF" />
          <stop offset="1" stopColor="#BF5AF2" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#dfg)" />
      <rect x="14" y="17" width="26" height="7" rx="3.5" fill="white" opacity="0.95" />
      <rect x="14" y="28.5" width="36" height="7" rx="3.5" fill="white" opacity="0.75" />
      <rect x="14" y="40" width="20" height="7" rx="3.5" fill="white" opacity="0.55" />
    </svg>
  );
}
