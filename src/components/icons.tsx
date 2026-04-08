export function TuningForkIcon({ className }: { className?: string }) {
  return (
    <svg width="22" height="26" viewBox="0 0 22 26" fill="none" className={className}>
      <path d="M7 2v12a4 4 0 004 4 4 4 0 004-4V2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <line x1="11" y1="18" x2="11" y2="23" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function AgentIcon({ className }: { className?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className={className}>
      <path d="M9 2L11.5 7H6.5L9 2Z" stroke="currentColor" strokeWidth="1.2" fill="none" />
      <circle cx="9" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.2" fill="none" />
      <line x1="9" y1="8.5" x2="9" y2="7" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function PrdIcon({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className}>
      <rect x="3" y="2" width="10" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.2" fill="none" />
      <line x1="5.5" y1="5.5" x2="10.5" y2="5.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <line x1="5.5" y1="8" x2="10.5" y2="8" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <line x1="5.5" y1="10.5" x2="8.5" y2="10.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function LogsIcon({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className}>
      <path d="M3 4h10M3 7h7M3 10h10M3 13h5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function ApiIcon({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className}>
      <path d="M4 6l4-3 4 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M4 10l4 3 4-3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

export function TestIcon({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className}>
      <rect x="2" y="2" width="12" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.2" fill="none" />
      <line x1="2" y1="4.5" x2="14" y2="4.5" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="4" cy="3.25" r="0.6" fill="currentColor" />
      <circle cx="6" cy="3.25" r="0.6" fill="currentColor" />
      <circle cx="8" cy="3.25" r="0.6" fill="currentColor" />
      <path d="M5.5 8.5l2 2 3.5-3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}
