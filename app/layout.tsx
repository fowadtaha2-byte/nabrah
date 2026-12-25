import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import GlobalCallListener from '@/components/GlobalCallListener';
import PushRegistrar from '@/components/PushRegistrar';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'NABRAH',
  description: 'Real-time messaging, calls, and push notifications',
};
import { GlobalIncomingCallListener } from "@/src/components/GlobalIncomingCallListener";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <GlobalIncomingCallListener />
        <GlobalCallListener />
        <PushRegistrar />
        {children}
      </body>
    </html>
  );
}
