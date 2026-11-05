import React from "react";

function BaseSvg({
  size = 18,
  color = "currentColor",
  strokeWidth = 2,
  className = "",
  style = {},
  children,
  viewBox = "0 0 24 24",
  fill = "none",
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      fill={fill}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{
        display: "inline-block",
        verticalAlign: "middle",
        flexShrink: 0,
        ...style,
      }}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function DashboardIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <rect width="7" height="9" x="3" y="3" rx="1" />
      <rect width="7" height="5" x="14" y="3" rx="1" />
      <rect width="7" height="9" x="14" y="12" rx="1" />
      <rect width="7" height="5" x="3" y="16" rx="1" />
    </BaseSvg>
  );
}

export function UsersIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </BaseSvg>
  );
}

export function UserIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </BaseSvg>
  );
}

export function ZapIcon({ size = 18, color = "currentColor", filled = false, ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <polygon
        points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"
        fill={filled ? color : "none"}
      />
    </BaseSvg>
  );
}

export function PuzzleIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M4 4h5a2 2 0 0 1 2 2 2 2 0 0 0 4 0 2 2 0 0 1 2-2h3a1 1 0 0 1 1 1v5a2 2 0 0 1-2 2 2 2 0 0 0 0 4 2 2 0 0 1 2 2v3a1 1 0 0 1-1 1h-3a2 2 0 0 1-2-2 2 2 0 0 0-4 0 2 2 0 0 1-2 2H4a1 1 0 0 1-1-1v-3a2 2 0 0 1 2-2 2 2 0 0 0 0-4 2 2 0 0 1-2-2V5a1 1 0 0 1 1-1z" />
    </BaseSvg>
  );
}

export function FlagIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
      <line x1="4" x2="4" y1="22" y2="15" />
    </BaseSvg>
  );
}

export function SettingsIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </BaseSvg>
  );
}

export function MenuIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="20" y1="6" y2="6" />
      <line x1="4" x2="20" y1="18" y2="18" />
    </BaseSvg>
  );
}

export function ArrowRightIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </BaseSvg>
  );
}

export function LogoutIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" x2="9" y1="12" y2="12" />
    </BaseSvg>
  );
}

export function PackageIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="m7.5 4.27 9 5.15" />
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </BaseSvg>
  );
}

export function AlertTriangleIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <line x1="12" x2="12" y1="9" y2="13" />
      <line x1="12" x2="12.01" y1="17" y2="17" />
    </BaseSvg>
  );
}

export function InfoIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="16" y2="12" />
      <line x1="12" x2="12.01" y1="8" y2="8" />
    </BaseSvg>
  );
}

export function CloseIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <line x1="18" x2="6" y1="6" y2="18" />
      <line x1="6" x2="18" y1="6" y2="18" />
    </BaseSvg>
  );
}

export function CheckIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} strokeWidth={2.5} {...props}>
      <polyline points="20 6 9 17 4 12" />
    </BaseSvg>
  );
}

export function CheckCircleIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="16 9 10 15 8 13" />
    </BaseSvg>
  );
}

export function LightbulbIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
    </BaseSvg>
  );
}

export function MouseIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <rect x="5" y="2" width="14" height="20" rx="7" />
      <line x1="12" y1="6" x2="12" y2="10" />
    </BaseSvg>
  );
}

export function SearchIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" x2="16.65" y1="21" y2="16.65" />
    </BaseSvg>
  );
}

export function HandIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M18 11V6a2 2 0 0 0-4 0v4" />
      <path d="M14 10V4a2 2 0 0 0-4 0v6" />
      <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
      <path d="M18 8a2 2 0 0 1 4 4v4a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </BaseSvg>
  );
}

export function HeartIcon({ size = 18, color = "currentColor", filled = false, ...props }) {
  const heartFill = filled ? (color && color !== "currentColor" ? color : "#ff4757") : "none";
  const heartStroke = filled ? (color && color !== "currentColor" ? color : "#ff4757") : color;
  return (
    <BaseSvg size={size} color={heartStroke} fill={heartFill} {...props}>
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </BaseSvg>
  );
}

export function MessageSquareIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </BaseSvg>
  );
}

export function LinkIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </BaseSvg>
  );
}

export function EyeIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </BaseSvg>
  );
}

export function GlobeIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </BaseSvg>
  );
}

export function LockIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </BaseSvg>
  );
}

export function TrashIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      <line x1="10" x2="10" y1="11" y2="17" />
      <line x1="14" x2="14" y1="11" y2="17" />
    </BaseSvg>
  );
}

export function PencilIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </BaseSvg>
  );
}

export function ShieldIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
    </BaseSvg>
  );
}

export function KeyIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 2-9.6 9.6" />
      <path d="m15.5 7.5 3 3L22 7l-3-3" />
    </BaseSvg>
  );
}

export function BanIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="m4.93 4.93 14.14 14.14" />
    </BaseSvg>
  );
}

export function SlidersIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <line x1="4" x2="4" y1="21" y2="14" />
      <line x1="4" x2="4" y1="10" y2="3" />
      <line x1="12" x2="12" y1="21" y2="12" />
      <line x1="12" x2="12" y1="8" y2="3" />
      <line x1="20" x2="20" y1="21" y2="16" />
      <line x1="20" x2="20" y1="12" y2="3" />
      <line x1="1" x2="7" y1="14" y2="14" />
      <line x1="9" x2="15" y1="8" y2="8" />
      <line x1="17" x2="23" y1="16" y2="16" />
    </BaseSvg>
  );
}

export function BotIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <rect width="18" height="12" x="3" y="6" rx="2" />
      <path d="M12 2v4" />
      <line x1="8" x2="8.01" y1="12" y2="12" strokeWidth={2.5} />
      <line x1="16" x2="16.01" y1="12" y2="12" strokeWidth={2.5} />
      <path d="M9 16h6" />
      <path d="M2 12h1" />
      <path d="M21 12h1" />
    </BaseSvg>
  );
}

export function RadioIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
      <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" />
      <path d="M19.1 4.9C23 8.8 23 15.1 19.1 19" />
    </BaseSvg>
  );
}

export function TargetIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </BaseSvg>
  );
}

export function BatteryIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <rect width="16" height="10" x="2" y="7" rx="2" ry="2" />
      <line x1="22" x2="22" y1="11" y2="13" />
      <line x1="6" x2="6" y1="11" y2="13" strokeWidth={1.5} />
      <line x1="10" x2="10" y1="11" y2="13" strokeWidth={1.5} />
    </BaseSvg>
  );
}

export function WaveHandIcon({ size = 18, color = "#ffc94d", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M18 11V6a2 2 0 0 0-4 0v4" />
      <path d="M14 10V4a2 2 0 0 0-4 0v6" />
      <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
      <path d="M18 8a2 2 0 0 1 4 4v4a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
      <path d="M6 3c-1.5 1-2 2.5-2 4" strokeWidth={1.5} />
      <path d="M2 5c-1 1-1.5 2-1.5 3.5" strokeWidth={1.5} />
    </BaseSvg>
  );
}

export function RotateCwIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 21h5v-5" />
    </BaseSvg>
  );
}

export function ClipboardListIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M9 12h6" />
      <path d="M9 16h6" />
    </BaseSvg>
  );
}

export function CrownIcon({ size = 18, color = "#ffc94d", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14v2H5z" fill={color} stroke="none" />
    </BaseSvg>
  );
}

export function PlayIcon({ size = 18, color = "currentColor", filled = true, ...props }) {
  return (
    <BaseSvg size={size} color={color} fill={filled ? color : "none"} {...props}>
      <polygon points="6 3 20 12 6 21 6 3" />
    </BaseSvg>
  );
}

export function PauseIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} fill={color} stroke="none" {...props}>
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </BaseSvg>
  );
}

export function StopIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} fill={color} stroke="none" {...props}>
      <rect x="5" y="5" width="14" height="14" rx="2" />
    </BaseSvg>
  );
}

export function UndoIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M3 7v6h6" />
      <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
    </BaseSvg>
  );
}

export function RedoIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <path d="M21 7v6h-6" />
      <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" />
    </BaseSvg>
  );
}

export function ClockIcon({ size = 18, color = "currentColor", ...props }) {
  return (
    <BaseSvg size={size} color={color} {...props}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </BaseSvg>
  );
}

export function ResultStatusIcon({ status, size = 16, style = {}, ...props }) {
  switch (status) {
    case "complete":
      return <CheckIcon size={size} color="#2fd66f" style={style} {...props} />;
    case "open":
      return <AlertTriangleIcon size={size} color="#ffc94d" style={style} {...props} />;
    case "short":
      return <ZapIcon size={size} color="#ff4757" style={style} {...props} />;
    case "error":
      return <CloseIcon size={size} color="#ff4757" style={style} {...props} />;
    case "no_source":
    default:
      return <InfoIcon size={size} color="#7a8a99" style={style} {...props} />;
  }
}

/**
 * Universal icon resolver that safely accepts either an icon name string,
 * legacy emoji character, or an existing JSX element.
 */
export function RenderIcon({ icon, name, size = 18, color = "currentColor", style = {}, ...props }) {
  const iconKey = name || icon;

  if (React.isValidElement(iconKey)) {
    return iconKey;
  }

  if (typeof iconKey !== "string") {
    return null;
  }

  const clean = iconKey.trim();

  switch (clean) {
    case "dashboard":
    case "\uD83D\uDCCA":
      return <DashboardIcon size={size} color={color} style={style} {...props} />;
    case "users":
    case "\uD83D\uDC65":
      return <UsersIcon size={size} color={color} style={style} {...props} />;
    case "user":
    case "\uD83D\uDC64":
      return <UserIcon size={size} color={color} style={style} {...props} />;
    case "projects":
    case "project":
    case "\u26A1":
    case "zap":
      return <ZapIcon size={size} color={color} style={style} {...props} />;
    case "components":
    case "catalog":
    case "parts":
    case "\uD83E\uDDE9":
    case "puzzle":
      return <PuzzleIcon size={size} color={color} style={style} {...props} />;
    case "reports":
    case "flag":
    case "\uD83D\uDEA9":
      return <FlagIcon size={size} color={color} style={style} {...props} />;
    case "settings":
    case "\u2699\uFE0F":
    case "\u2699":
      return <SettingsIcon size={size} color={color} style={style} {...props} />;
    case "menu":
    case "\u2630":
      return <MenuIcon size={size} color={color} style={style} {...props} />;
    case "arrow-right":
    case "\u2794":
    case "->":
      return <ArrowRightIcon size={size} color={color} style={style} {...props} />;
    case "logout":
    case "door":
    case "\uD83D\uDEAA":
      return <LogoutIcon size={size} color={color} style={style} {...props} />;
    case "package":
    case "box":
    case "\uD83D\uDCE6":
      return <PackageIcon size={size} color={color} style={style} {...props} />;
    case "alert":
    case "warning":
    case "\u26A0\uFE0F":
    case "\u26A0":
      return <AlertTriangleIcon size={size} color={color} style={style} {...props} />;
    case "info":
    case "\u2139\uFE0F":
    case "\u2139":
      return <InfoIcon size={size} color={color} style={style} {...props} />;
    case "close":
    case "x":
    case "\u2715":
    case "\u00D7":
      return <CloseIcon size={size} color={color} style={style} {...props} />;
    case "check":
    case "\u2713":
    case "\u2705":
      return <CheckIcon size={size} color={color} style={style} {...props} />;
    case "lightbulb":
    case "bulb":
    case "\uD83D\uDCA1":
      return <LightbulbIcon size={size} color={color} style={style} {...props} />;
    case "mouse":
    case "\uD83D\uDDB1\uFE0F":
    case "\uD83D\uDDB1":
      return <MouseIcon size={size} color={color} style={style} {...props} />;
    case "search":
    case "\uD83D\uDD0D":
      return <SearchIcon size={size} color={color} style={style} {...props} />;
    case "hand":
    case "pan":
    case "\u270B":
      return <HandIcon size={size} color={color} style={style} {...props} />;
    case "heart":
    case "\u2764\uFE0F":
    case "\u2665":
      return <HeartIcon size={size} color={color} filled={true} style={style} {...props} />;
    case "heart-outline":
    case "\uD83E\uDD0D":
    case "\u2661":
      return <HeartIcon size={size} color={color} filled={false} style={style} {...props} />;
    case "chat":
    case "comments":
    case "comment":
    case "\uD83D\uDCAC":
      return <MessageSquareIcon size={size} color={color} style={style} {...props} />;
    case "link":
    case "\uD83D\uDD17":
      return <LinkIcon size={size} color={color} style={style} {...props} />;
    case "eye":
    case "inspect":
    case "preview":
    case "\uD83D\uDC41\uFE0F":
    case "\uD83D\uDC41":
      return <EyeIcon size={size} color={color} style={style} {...props} />;
    case "globe":
    case "public":
    case "\uD83C\uDF10":
      return <GlobeIcon size={size} color={color} style={style} {...props} />;
    case "lock":
    case "private":
    case "\uD83D\uDD12":
      return <LockIcon size={size} color={color} style={style} {...props} />;
    case "trash":
    case "delete":
    case "\uD83D\uDDD1\uFE0F":
    case "\uD83D\uDDD1":
      return <TrashIcon size={size} color={color} style={style} {...props} />;
    case "edit":
    case "pencil":
    case "\u270F\uFE0F":
    case "\u270F":
      return <PencilIcon size={size} color={color} style={style} {...props} />;
    case "shield":
    case "admin":
    case "\uD83D\uDEE1\uFE0F":
    case "\uD83D\uDEE1":
      return <ShieldIcon size={size} color={color} style={style} {...props} />;
    case "key":
    case "password":
    case "\uD83D\uDD11":
      return <KeyIcon size={size} color={color} style={style} {...props} />;
    case "ban":
    case "unpublish":
    case "\uD83D\uDEAB":
      return <BanIcon size={size} color={color} style={style} {...props} />;
    case "sliders":
    case "tune":
    case "\uD83C\uDF9B\uFE0F":
    case "\uD83C\uDF9B":
      return <SlidersIcon size={size} color={color} style={style} {...props} />;
    case "bot":
    case "robot":
    case "arduino":
    case "\uD83E\uDD16":
      return <BotIcon size={size} color={color} style={style} {...props} />;
    case "wifi":
    case "antenna":
    case "radio":
    case "esp32":
    case "\uD83D\uDCE1":
      return <RadioIcon size={size} color={color} style={style} {...props} />;
    case "target":
    case "sensor":
    case "\uD83C\uDFAF":
      return <TargetIcon size={size} color={color} style={style} {...props} />;
    case "battery":
    case "analog":
    case "power":
    case "\uD83D\uDD0B":
      return <BatteryIcon size={size} color={color} style={style} {...props} />;
    case "wave":
    case "hello":
    case "\uD83D\uDC4B":
      return <WaveHandIcon size={size} color={color} style={style} {...props} />;
    case "sync":
    case "rotate":
    case "\uD83D\uDD04":
      return <RotateCwIcon size={size} color={color} style={style} {...props} />;
    case "clipboard":
    case "bom":
    case "\uD83D\uDCCB":
      return <ClipboardListIcon size={size} color={color} style={style} {...props} />;
    case "crown":
    case "owner":
    case "\uD83D\uDC51":
      return <CrownIcon size={size} color={color} style={style} {...props} />;
    case "play":
    case "run":
    case "\u25B6\uFE0F":
    case "\u25B6":
      return <PlayIcon size={size} color={color} style={style} {...props} />;
    case "pause":
    case "\u23F8\uFE0F":
    case "\u23F8":
      return <PauseIcon size={size} color={color} style={style} {...props} />;
    case "stop":
    case "\u25A0":
      return <StopIcon size={size} color={color} style={style} {...props} />;
    case "undo":
    case "\u21B6":
      return <UndoIcon size={size} color={color} style={style} {...props} />;
    case "redo":
    case "\u21B7":
      return <RedoIcon size={size} color={color} style={style} {...props} />;
    case "clock":
    case "recent":
    case "\u23F1\uFE0F":
    case "\u23F1":
      return <ClockIcon size={size} color={color} style={style} {...props} />;
    default:
      return <span>{clean}</span>;
  }
}

export default RenderIcon;
