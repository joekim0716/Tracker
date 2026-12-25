import type { SVGProps } from 'react';

const base = (d: React.ReactNode, props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    {d}
  </svg>
);

type P = SVGProps<SVGSVGElement>;
export const IconToday = (p: P) =>
  base(
    <>
      <path d="M4 11.5 12 4l8 7.5" />
      <path d="M6 10v9.5h12V10" />
      <path d="M10 19.5v-5h4v5" />
    </>,
    p
  );
export const IconWorkout = (p: P) =>
  base(
    <>
      <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
    </>,
    p
  );
export const IconHistory = (p: P) =>
  base(
    <>
      <path d="M3 20h18" />
      <path d="m4 15 5-5 4 3 7-7" />
      <path d="M15 6h5v5" />
    </>,
    p
  );
export const IconSettings = (p: P) =>
  base(
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </>,
    p
  );
export const IconLeft = (p: P) => base(<path d="m15 5-7 7 7 7" />, p);
export const IconRight = (p: P) => base(<path d="m9 5 7 7-7 7" />, p);
export const IconPlus = (p: P) => base(<path d="M12 5v14M5 12h14" />, { strokeWidth: 2.4, ...p });
export const IconCheck = (p: P) => base(<path d="m5 12.5 4.5 4.5L19 7.5" />, { strokeWidth: 2.6, ...p });
export const IconMinus = (p: P) => base(<path d="M5 12h14" />, { strokeWidth: 2.4, ...p });
export const IconSearch = (p: P) =>
  base(
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>,
    p
  );
export const IconBarcode = (p: P) =>
  base(
    <>
      <path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2" />
      <path d="M8 8v8M11 8v8M14 8v8M17 8v8" />
    </>,
    p
  );
export const IconX = (p: P) =>
  base(
    <>
      <circle cx="12" cy="12" r="9" fill="currentColor" stroke="none" opacity=".35" />
      <path d="m9 9 6 6M15 9l-6 6" stroke="var(--bg)" />
    </>,
    p
  );
export const IconStrength = IconWorkout;
export const IconCardio = (p: P) =>
  base(
    <>
      <path d="M3 12h4l2-5 4 10 2-5h6" />
    </>,
    p
  );
export const IconBody = (p: P) =>
  base(
    <>
      <circle cx="12" cy="5" r="2" />
      <path d="M5 9h14M12 9v6M12 15l-4 6M12 15l4 6" />
    </>,
    p
  );
export const IconOther = (p: P) =>
  base(
    <>
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
    </>,
    p
  );
export const IconScale = (p: P) =>
  base(
    <>
      <rect x="3" y="4" width="18" height="16" rx="4" />
      <path d="M9 10a3 3 0 0 1 6 0M12 10l1.5-1.5" />
    </>,
    p
  );
export const IconFood = (p: P) =>
  base(
    <>
      <path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2.2 1.5-3 4-3 7h3" />
    </>,
    p
  );
export const IconSpark = (p: P) =>
  base(
    <>
      <path d="M12 3l1.8 4.9L19 9.7l-4.9 1.8L12 16.5l-1.8-5L5 9.7l5.2-1.8z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </>,
    p
  );
export const IconTimer = (p: P) =>
  base(
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2.5M9 2h6" />
    </>,
    p
  );
export const IconFriends = (p: P) =>
  base(
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" />
      <circle cx="17" cy="9" r="2.6" />
      <path d="M16.5 14.6c2.7.2 4.4 1.9 5 4.9" />
    </>,
    p
  );
