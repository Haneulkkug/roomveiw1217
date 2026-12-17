import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import 'pretendard/dist/web/variable/pretendardvariable.css';
import './globals.css';
import { exhibitionAsset } from './exhibition/asset-path';
import { SiteHeader } from './exhibition/site-header';

export const metadata: Metadata = {
  metadataBase: new URL('https://haneulkkug.github.io'),
  title: '변신 — 문학 공간 아카이브',
  description: '프란츠 카프카의 변신, 그레고르 잠자의 침실을 3D로 둘러보는 문학 전시.',
  icons: { icon: exhibitionAsset('/favicon.ico') },
  openGraph: {
    title: '변신 — 문학 공간 아카이브',
    description: '그레고르 잠자의 침실을 3D로 둘러보는 문학 전시.',
    url: exhibitionAsset('/'),
    images: [{ url: exhibitionAsset('/exhibition-share.png'), width: 1200, height: 630, alt: '변신 — 그레고르 잠자의 침실' }],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="ko" className="h-full antialiased">
    <body>
      <SiteHeader />
      {children}
    </body>
  </html>;
}
