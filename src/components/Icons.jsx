const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export const IconDashboard = ({ size = 20 }) => (
  <svg width={size} height={size} {...base}>
    <rect x="3" y="3" width="7" height="9" rx="1.5" />
    <rect x="14" y="3" width="7" height="5" rx="1.5" />
    <rect x="14" y="12" width="7" height="9" rx="1.5" />
    <rect x="3" y="16" width="7" height="5" rx="1.5" />
  </svg>
);

export const IconCourses = ({ size = 20 }) => (
  <svg width={size} height={size} {...base}>
    <path d="M2 6.5C2 5.12 3.12 4 4.5 4H9l2 2h8.5C20.88 6 22 7.12 22 8.5v9c0 1.38-1.12 2.5-2.5 2.5h-15C3.12 20 2 18.88 2 17.5v-11Z" />
    <path d="M2 9h20" />
  </svg>
);

export const IconPlus = ({ size = 20 }) => (
  <svg width={size} height={size} {...base}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconUser = ({ size = 20 }) => (
  <svg width={size} height={size} {...base}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c0-3.5 3.5-6 8-6s8 2.5 8 6" />
  </svg>
);

export const IconUsers = ({ size = 20 }) => (
  <svg width={size} height={size} {...base}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 19c0-3 3-5.5 6.5-5.5s6.5 2.5 6.5 5.5" />
    <circle cx="17" cy="9" r="2.5" />
    <path d="M16 13.5c3 .3 5.5 2.4 5.5 5" />
  </svg>
);

export const IconStar = ({ size = 20, filled = false }) => (
  <svg
    width={size}
    height={size}
    {...base}
    fill={filled ? "currentColor" : "none"}
  >
    <path d="M12 3.5 14.7 9l6 .9-4.3 4.2 1 6-5.4-2.8L6.6 20l1-6L3.3 9.9l6-.9L12 3.5Z" />
  </svg>
);

export const IconLogout = ({ size = 18 }) => (
  <svg width={size} height={size} {...base}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5" />
    <path d="M21 12H9" />
  </svg>
);

export const IconMenu = ({ size = 22 }) => (
  <svg width={size} height={size} {...base}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);

export const IconClose = ({ size = 18 }) => (
  <svg width={size} height={size} {...base}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export const IconGlobe = ({ size = 16 }) => (
  <svg width={size} height={size} {...base}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </svg>
);

export const IconEdit = ({ size = 16 }) => (
  <svg width={size} height={size} {...base}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
  </svg>
);

export const IconVideo = ({ size = 18 }) => (
  <svg width={size} height={size} {...base}>
    <rect x="2" y="6" width="14" height="12" rx="2" />
    <path d="m22 8-6 4 6 4V8Z" />
  </svg>
);

export const IconFile = ({ size = 18 }) => (
  <svg width={size} height={size} {...base}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
    <path d="M14 2v6h6" />
  </svg>
);

export const IconUpload = ({ size = 28 }) => (
  <svg width={size} height={size} {...base}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="M17 8l-5-5-5 5" />
    <path d="M12 3v12" />
  </svg>
);

export const IconMail = ({ size = 16 }) => (
  <svg width={size} height={size} {...base}>
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="m2 7 10 7 10-7" />
  </svg>
);

export const IconLock = ({ size = 16 }) => (
  <svg width={size} height={size} {...base}>
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

export const IconArrowLeft = ({ size = 16 }) => (
  <svg width={size} height={size} {...base}>
    <path d="m15 18-6-6 6-6" />
  </svg>
);

export const IconCheck = ({ size = 18 }) => (
  <svg width={size} height={size} {...base}>
    <path d="m20 6-11 11-5-5" />
  </svg>
);

export const IconChevronDown = ({ size = 14 }) => (
  <svg width={size} height={size} {...base} strokeWidth="2.4">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const IconEye = ({ size = 18 }) => (
  <svg width={size} height={size} {...base}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const IconEyeOff = ({ size = 18 }) => (
  <svg width={size} height={size} {...base}>
    <path d="M3 3l18 18" />
    <path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1" />
    <path d="M6.6 6.6A17.6 17.6 0 0 0 2 12s3.5 7 10 7a10.9 10.9 0 0 0 4.4-.9" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </svg>
);

export const IconSearch = ({ size = 18 }) => (
  <svg width={size} height={size} {...base}>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);
