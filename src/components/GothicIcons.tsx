export function CrimsonCrestIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="32" height="32" rx="7" fill="#7A0012" stroke="#C89B3C" strokeWidth="1.5" />
      {/* Twin vampire fangs over crimson blood drop */}
      <path
        d="M18 28.5C13.6 28.5 10.5 25.1 10.5 21.1C10.5 17.5 14.3 13 18 8.5C21.7 13 25.5 17.5 25.5 21.1C25.5 25.1 22.4 28.5 18 28.5Z"
        fill="#24080C"
        stroke="#FF9F9A"
        strokeWidth="1.4"
      />
      <path d="M12.5 11.5L15 20.5L16.8 14L12.5 11.5Z" fill="#FFF8F7" />
      <path d="M23.5 11.5L21 20.5L19.2 14L23.5 11.5Z" fill="#FFF8F7" />
    </svg>
  );
}

export function BloodDropSocket({ filled, ecstasy }: { filled: boolean; ecstasy: boolean }) {
  return (
    <svg viewBox="0 0 18 20" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        d="M9 1.8C9 1.8 15.2 8.2 15.2 12.6C15.2 16 12.4 18.4 9 18.4C5.6 18.4 2.8 16 2.8 12.6C2.8 8.2 9 1.8 9 1.8Z"
        fill={filled ? (ecstasy ? '#FFD166' : '#C89B3C') : '#1E1414'}
        stroke={filled ? '#FFF3C4' : '#5A4544'}
        strokeWidth="1.5"
      />
      {filled && <circle cx="7.2" cy="11.5" r="1.4" fill="#FFF8F7" opacity="0.7" />}
    </svg>
  );
}

export function ArmorShieldIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2.5L4.5 5.8V11.6C4.5 16.4 7.7 20.3 12 21.8C16.3 20.3 19.5 16.4 19.5 11.6V5.8L12 2.5Z"
        fill="#003F52"
        stroke="#72C8DF"
        strokeWidth="1.8"
      />
      <path d="M12 6.2V17.4" stroke="#72C8DF" strokeWidth="1.4" opacity="0.6" />
    </svg>
  );
}

export function FangIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 6.5H19L16.5 17.5L13.5 10.5H10.5L7.5 17.5L5 6.5Z"
        fill="#FFF8F7"
        stroke="#24080C"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SealDropIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3.5C12 3.5 18 10 18 14.2C18 17.5 15.3 20.2 12 20.2C8.7 20.2 6 17.5 6 14.2C6 10 12 3.5 12 3.5Z"
        fill="#005871"
        stroke="#72C8DF"
        strokeWidth="1.8"
      />
      <path d="M9.5 14.2C9.5 15.8 10.7 17 12.2 17" stroke="#FFF8F7" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function HeartBloodIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 20.4L10.6 19.1C5.6 14.6 2.5 11.8 2.5 8.2C2.5 5.3 4.8 3.2 7.6 3.2C9.3 3.2 10.9 4 12 5.2C13.1 4 14.7 3.2 16.4 3.2C19.2 3.2 21.5 5.3 21.5 8.2C21.5 11.8 18.4 14.6 13.4 19.1L12 20.4Z"
        fill="#9E1B24"
        stroke="#FF9F9A"
        strokeWidth="1.5"
      />
    </svg>
  );
}
