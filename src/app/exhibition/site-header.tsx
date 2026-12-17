import type { ReactNode } from 'react';
import { Icon } from './icons';

export function SiteHeader({ children }: { children?: ReactNode }) {
  return <header className="site-header">
    <div className="header-inner page-width">
      <div className="archive-brand"><Icon name="archive" width="26" height="26" /><div><strong>문학 공간 아카이브</strong><span lang="en">LITERARY SPACE ARCHIVE</span></div></div>
      <span className="header-edition">INTERACTIVE LITERATURE <span>/</span> NO. 01</span>
      {children}
    </div>
  </header>;
}
