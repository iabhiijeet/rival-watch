'use client';
import { Shield } from 'lucide-react';
import Link from 'next/link';

import { useAuth } from '@/components/layout/auth-provider';
import { Button } from '@/components/ui/button';

export function PublicShell({ children }: { children: React.ReactNode }) {
  const { status, user, signOut } = useAuth();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/shark-tank" className="flex items-center gap-3 font-semibold">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Shield aria-hidden="true" className="size-5" />
            </span>
            RivalWatch
          </Link>
          <nav aria-label="Public navigation" className="flex items-center gap-3 text-sm">
            <Link href="/shark-tank" className="text-muted-foreground hover:text-foreground">
              Startups
            </Link>
            {status === 'authenticated' ? (
              <>
                <Link href="/" className="text-muted-foreground hover:text-foreground">
                  Dashboard
                </Link>
                <span className="hidden max-w-40 truncate text-xs text-muted-foreground sm:inline">
                  {user?.email}
                </span>
                <Button variant="outline" size="sm" onClick={() => void signOut()}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link href="/login" className="text-muted-foreground hover:text-foreground">
                  Sign in
                </Link>
                <Button size="sm" asChild>
                  <Link href="/signup">Create account</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-7xl p-5 sm:p-8">
        {children}
      </main>
      <footer className="border-t px-8 py-5 text-center text-xs text-muted-foreground">
        Public Shark Tank India data · Sign in to unlock research, alerts, and your own workspace.
      </footer>
    </div>
  );
}
