import './globals.css';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { AppGate } from '@/components/layout/app-gate';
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
          <AppGate>{children}</AppGate>
        </Providers>
      </body>
    </html>
  );
}
