export function HeroGraphic({ className = "" }) {
  return (
    <svg viewBox="0 0 480 320" role="img" aria-label="Illustration: a street map with reported issues and a verified fix" data-testid="landing-hero-graphic" className={className}>
      <rect width="480" height="320" rx="24" fill="#EFF6FF" />
      <g stroke="#CBD5E1" strokeWidth="14" strokeLinecap="round" fill="none">
        <path d="M20 90 H460" /><path d="M20 230 H460" /><path d="M150 20 V300" /><path d="M330 20 V300" />
      </g>
      <g stroke="#fff" strokeWidth="3" strokeDasharray="10 12" fill="none"><path d="M20 90 H460" /><path d="M20 230 H460" /></g>
      <rect x="175" y="110" width="130" height="100" rx="10" fill="#DBEAFE" /><rect x="350" y="110" width="90" height="100" rx="10" fill="#E0F2FE" />
      <rect x="30" y="110" width="95" height="100" rx="10" fill="#E0E7FF" /><rect x="175" y="245" width="130" height="55" rx="10" fill="#E0F2FE" />
      <g>
        <circle cx="105" cy="90" r="22" fill="#DC2626" opacity=".18" /><circle cx="105" cy="90" r="11" fill="#DC2626" stroke="#fff" strokeWidth="3" />
        <circle cx="250" cy="230" r="22" fill="#F97316" opacity=".18" /><circle cx="250" cy="230" r="11" fill="#F97316" stroke="#fff" strokeWidth="3" />
        <circle cx="330" cy="150" r="22" fill="#EAB308" opacity=".2" /><circle cx="330" cy="150" r="11" fill="#EAB308" stroke="#fff" strokeWidth="3" />
        <circle cx="395" cy="230" r="14" fill="#059669" stroke="#fff" strokeWidth="3" />
        <path d="M388 230 l5 6 l10 -12" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g fill="#1E3A8A" fontFamily="Inter, -apple-system, BlinkMacSystemFont, sans-serif" fontWeight="700" fontSize="13">
        <text x="60" y="62">Report</text><text x="205" y="272">Sorted</text><text x="352" y="268">Verified</text>
      </g>
    </svg>
  );
}
