'use client';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';

import { AppShell } from '@/components/layout/app-shell';
import { useAuth } from '@/components/layout/auth-provider';
import { ProtectedProviders } from '@/components/layout/providers';
import { PublicShell } from '@/components/layout/public-shell';
import { LoadingState } from '@/components/ui/view-state';

const publicRoutes = ['/login', '/signup', '/shark-tank'];

function isPublicRoute(pathname: string) {
  return publicRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

export function AppGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (status === 'loading') return;
    if (pathname === '/' && status === 'guest') {
      router.replace('/shark-tank');
      return;
    }
    if (!isPublicRoute(pathname) && status === 'guest') {
      router.replace('/login');
      return;
    }
    if ((pathname === '/login' || pathname === '/signup') && status === 'authenticated') {
      router.replace('/');
    }
  }, [pathname, router, status]);

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-7xl p-5 sm:p-8">
        <LoadingState label="Checking your session…" />
      </div>
    );
  }

  if (status === 'guest' && !isPublicRoute(pathname)) {
    return (
      <div className="mx-auto max-w-7xl p-5 sm:p-8">
        <LoadingState label="Redirecting to sign in…" />
      </div>
    );
  }

  if (isPublicRoute(pathname)) return <PublicShell>{children}</PublicShell>;

  return (
    <ProtectedProviders>
      <AppShell>{children}</AppShell>
    </ProtectedProviders>
  );
}
