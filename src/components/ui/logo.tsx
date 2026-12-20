export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="11" fill="#16212e" />
      <rect x="9" y="22" width="5" height="9" rx="1.5" fill="#ffd23f" />
      <rect x="17.5" y="16" width="5" height="15" rx="1.5" fill="#ffd23f" />
      <rect x="26" y="10" width="5" height="21" rx="1.5" fill="#fff" />
    </svg>
  );
}
