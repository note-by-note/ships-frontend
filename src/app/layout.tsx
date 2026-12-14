import type { Metadata } from 'next';
import { Inter, Playfair_Display } from 'next/font/google';
import { AuthProvider } from '@/components/account/auth-provider';
import { GoogleAnalytics } from '@/components/layout/google-analytics';
import { SiteAnalytics } from '@/components/layout/site-analytics';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { TestModeBanner } from '@/components/layout/test-mode-banner';
import { ConfirmProvider } from '@/components/ui/confirm';
import './globals.css';

// Type from the Figma design: Playfair Display for headings, Inter for text.
const inter = Inter({ variable: '--font-inter', subsets: ['latin'] });
const playfair = Playfair_Display({ variable: '--font-playfair', subsets: ['latin'] });

export const metadata: Metadata = {
  title: {
    default: 'Note by Note | Free online music lessons',
    template: '%s · Note by Note',
  },
  description:
    'Free online music lessons from student volunteers. Learn an instrument, or share what you know as a mentor.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-paper">
        <AuthProvider>
          <a
            href="#main"
            className="sr-only-focusable absolute left-4 top-4 z-50 rounded-lg bg-gold px-4 py-2 text-sm font-medium text-navy"
          >
            Skip to content
          </a>
          <SiteHeader />
          <TestModeBanner />
          <main id="main" className="flex-1">
            <ConfirmProvider>{children}</ConfirmProvider>
          </main>
          <SiteFooter />
        </AuthProvider>
        <SiteAnalytics />
        <GoogleAnalytics />
      </body>
    </html>
  );
}
