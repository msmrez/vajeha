/** Vajeha mark: a photo tile with a voice ring — the core idea, photo → tap → voice. */
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true" className="logo">
      <rect x="4" y="4" width="88" height="88" rx="26" fill="var(--firouzeh)" />
      <rect x="22" y="22" width="44" height="52" rx="12" fill="var(--paper)" />
      <rect x="27" y="27" width="34" height="30" rx="8" fill="var(--saffron)" />
      <circle cx="44" cy="42" r="7" fill="var(--paper)" opacity=".9" />
      <path d="M72 36c5 7 5 17 0 24" stroke="var(--paper)" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M79 29c9 11 9 27 0 38" stroke="var(--paper)" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".55" />
    </svg>
  )
}
