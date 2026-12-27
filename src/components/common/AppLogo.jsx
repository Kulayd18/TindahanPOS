import React from 'react';

export const AppLogo = React.memo(({ size = 38 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0 drop-shadow-sm"
    aria-label="TindahanPOS Logo"
  >
    <defs>
      <linearGradient id="tindahanGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#10B981" />
        <stop offset="100%" stopColor="#047857" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="18" fill="url(#tindahanGrad)" />
    <path
      d="M14 23C14 19.686 16.686 17 20 17H44C47.314 17 50 19.686 50 23V25.5C50 28.538 47.538 31 44.5 31C42.2 31 40.2 29.6 39.4 27.6C38.6 29.6 36.6 31 34.3 31C32.7 31 31.3 30.3 30.3 29.1C29.3 30.3 27.9 31 26.3 31C24 31 22 29.6 21.2 27.6C20.4 29.6 18.4 31 16.1 31C14.9 31 14 30.1 14 28.9V23Z"
      fill="white"
      fillOpacity="0.95"
    />
    <rect x="20" y="36" width="3" height="12" rx="1.5" fill="white" />
    <rect x="25.5" y="36" width="1.8" height="12" rx="0.9" fill="white" fillOpacity="0.85" />
    <rect x="30" y="36" width="4" height="12" rx="1.5" fill="white" />
    <rect x="36.5" y="36" width="2" height="12" rx="1" fill="white" fillOpacity="0.85" />
    <rect x="41" y="36" width="3" height="12" rx="1.5" fill="white" />
    <rect x="17" y="41" width="30" height="2.4" rx="1.2" fill="#FDE047" />
  </svg>
));

AppLogo.displayName = 'AppLogo';
