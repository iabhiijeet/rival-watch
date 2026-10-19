import './globals.css';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { AppShell } from '@/components/layout/app-shell';
import { Providers } from '@/components/layout/providers';

export const metadata: Metadata = {
  title: 'RivalWatch',
  description: 'Competitor signals, grounded intelligence, and your next move.',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
