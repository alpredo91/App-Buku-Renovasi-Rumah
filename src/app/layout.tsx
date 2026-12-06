import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Buku Renovasi Rumah — Catatan, Kas & Anggaran',
  description:
    'Aplikasi PWA untuk mencatat kas harian, memantau anggaran RAB, rekap upah tukang mingguan, dan scan catatan lapangan renovasi rumah.',
  applicationName: 'Buku Renovasi Rumah',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Buku Renovasi',
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#059669',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="bg-slate-50 text-slate-900 min-h-screen text-base antialiased selection:bg-emerald-100 selection:text-emerald-900">
        {children}
      </body>
    </html>
  );
}
