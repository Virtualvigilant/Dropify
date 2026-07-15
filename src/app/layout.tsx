import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import ReferralTracker from '@/components/ReferralTracker';
import Link from 'next/link';
import Navbar from '@/components/Navbar';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Dropify — Premium Dropship Marketplace',
  description:
    'Browse trending products, get referral links, and earn commission on every sale. Platform-fulfilled and fully tracked.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white text-zinc-900 font-sans">
        {/* Referral Tracker captures ref cookies globally */}
        <ReferralTracker />

        {/* Global Dynamic Auth-Aware Navigation */}
        <Navbar />

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col">{children}</main>

        {/* Premium Footer */}
        <footer className="border-t border-zinc-200 bg-[#f8f9fa] py-8 mt-auto">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-zinc-500 font-medium">
              © {new Date().getFullYear()} Dropify Marketplace. All rights reserved.
            </p>
            <div className="flex gap-6 text-sm text-zinc-500 font-semibold">
              <Link href="/" className="hover:text-[#ea580c] transition-colors">
                Terms of Service
              </Link>
              <Link href="/" className="hover:text-[#ea580c] transition-colors">
                Privacy Policy
              </Link>
              <Link href="/" className="hover:text-[#ea580c] transition-colors">
                Supplier Contact
              </Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
