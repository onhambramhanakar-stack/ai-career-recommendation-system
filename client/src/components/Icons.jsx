function Icon({ children, size = 18, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

export function BrandLogoIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3L4 20h4.2l3.8-8.2L15.8 20H20L12 3Z" fill="#123F37" />
      <path d="M2.5 20h2.5" stroke="#123F37" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function OverviewIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </Icon>
  );
}

export function ProfileIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" />
    </Icon>
  );
}

export function AssessmentIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </Icon>
  );
}

export function CompassIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="9" />
      <polygon points="15.5,8.5 13.4,13.4 8.5,15.5 10.6,10.6" />
    </Icon>
  );
}

export function RoadmapIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <circle cx="6" cy="6" r="2.2" />
      <circle cx="18" cy="18" r="2.2" />
      <path d="M8.2 6H14a3 3 0 0 1 0 6H10a3 3 0 0 0 0 6h5.8" />
    </Icon>
  );
}

export function ResourcesIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z" />
      <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 1 2.5 2.5V5.5Z" />
    </Icon>
  );
}

export function ProgressIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <path d="M4 19V11M10 19V5M16 19v-8M21 19H3" />
    </Icon>
  );
}

export function AdminIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" />
    </Icon>
  );
}

export function MoreIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <circle cx="5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" />
    </Icon>
  );
}

export function CheckCircleIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.2l2.3 2.3 4.8-4.8" />
    </Icon>
  );
}

export function ClockIcon({ size = 16 }) {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icon>
  );
}

export function DatabaseIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <ellipse cx="12" cy="5.5" rx="7" ry="2.5" />
      <path d="M5 5.5v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6" />
      <path d="M5 11.5v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6" />
    </Icon>
  );
}

export function TrendIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <path d="M4 16l5.5-5.5 4 4L20 8" />
      <path d="M15 8h5v5" />
    </Icon>
  );
}

export function CodeIcon({ size = 18 }) {
  return (
    <Icon size={size}>
      <path d="M9 18l-6-6 6-6M15 6l6 6-6 6" />
    </Icon>
  );
}

export function ArrowRightIcon({ size = 16 }) {
  return (
    <Icon size={size}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Icon>
  );
}
