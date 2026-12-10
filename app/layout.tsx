import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const jakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'ANATOMIA 3D — 임상 인체 해부학 모델',
  description:
    '의학 및 해부학 교육을 위한 3D 순수 인체 모델링 뷰어 — 표층 피부, 근육 해부(Écorché), 골격·투시 레이어 및 관절 가동 시뮬레이션.',
  openGraph: {
    title: 'ANATOMIA 3D — 임상 인체 해부학 모델',
    description:
      '표층 피부, 근육 해부, 골격계 투시 레이어를 지원하는 의학용 3D 인체 해부학 뷰어.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ANATOMIA 3D — 임상 인체 해부학 모델',
    description:
      '표층 피부, 근육 해부, 골격계 투시 레이어를 지원하는 의학용 3D 인체 해부학 뷰어.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ko"
      className={`${jakartaSans.variable} ${ibmPlexMono.variable}`}
    >
      <body
        className="bg-[#1b232e] text-slate-100 antialiased overflow-hidden select-none"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
