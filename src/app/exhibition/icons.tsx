import type { SVGProps } from 'react';

type IconName = 'archive' | 'rotate' | 'mouse' | 'reset' | 'chevron' | 'close';

export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  const glyph = {
    archive: <><path d="M12 2 3.2 7v10L12 22l8.8-5V7L12 2Z" /><path d="M3.2 7 12 12l8.8-5M12 12v10M7.6 4.5l8.8 5" /></>,
    rotate: <><ellipse cx="12" cy="12" rx="9" ry="4"/><path d="M20 6v4h-4M6.5 7.5C7.8 5.8 9.7 5 12 5c3.8 0 6.5 2.1 7.4 4"/></>,
    mouse: <><rect x="6.5" y="3" width="11" height="18" rx="5.5"/><path d="M12 7v4"/></>,
    reset: <><path d="M4 11a8 8 0 1 1 2 6.4M4 5v6h6"/><circle cx="12" cy="12" r="1"/></>,
    chevron: <path d="m6 9 6 6 6-6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
  }[name];
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{glyph}</svg>;
}
