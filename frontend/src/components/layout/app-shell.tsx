'use client';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Bell,
  Bot,
  LayoutDashboard,
  Moon,
  Shield,
  Sun,
  Swords,
  Trophy,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useState } from 'react';

import { DemoControls } from '@/components/layout/demo-controls';
import { useTrace } from '@/components/layout/providers';
import { useWorkspace } from '@/components/layout/workspace-provider';
import { Button } from '@/components/ui/button';
import { useUnreadCount } from '@/hooks/use-alerts';
import { cn } from '@/lib/utils';

const navigation = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/changes', label: 'Changes', icon: Activity },
  { href: '/alerts', label: 'Alerts', icon: Bell },
  { href: '/insights', label: 'Insights', icon: BarChart3 },
  { href: '/shark-tank', label: 'Shark Tank', icon: Trophy },
  { href: '/battlecards', label: 'Battlecards', icon: Swords },
  { href: '/agents', label: 'Agent feed', icon: Bot },
];
const isActive = (href: string, path: string) => path === href || path.startsWith(`${href}/`);
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [dark, setDark] = useState(false);
  const { connection } = useTrace();
  const workspace = useWorkspace();
  const unread = useUnreadCount();
  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
  };
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-card focus:p-4"
      >
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r bg-card lg:flex">
        <Link
          href="/"
          className="flex items-center gap-3 px-6 py-7 text-xl font-semibold tracking-tight"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Shield className="size-5" />
          </span>
          RivalWatch
        </Link>
        <div className="px-6 pt-4 text-[10px] font-semibold tracking-[.18em] text-muted-foreground uppercase">
          Workspace
        </div>
        <nav aria-label="Main navigation" className="mt-3 space-y-1 px-3">
          {navigation.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href, pathname) ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                isActive(href, pathname) && 'bg-primary/10 font-medium text-primary',
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto p-4">
          <div className="rounded-xl border bg-muted/40 p-4">
            <p className="text-sm font-medium">Your market, in focus.</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              From competitor signals to a clear next move.
            </p>
            <Button variant="outline" size="sm" className="mt-3 w-full" asChild>
              <Link href="/onboarding">
                Add your company
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
        </div>
      </aside>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-3 px-5 sm:px-8">
            <Link href="/" className="font-semibold lg:hidden">
              RivalWatch
            </Link>
            <label className="hidden text-xs text-muted-foreground sm:block">
              Company{' '}
              <select
                aria-label="Company workspace"
                className="ml-2 max-w-48 rounded-lg border bg-card px-2 py-1.5 text-foreground"
                value={workspace.companyId ?? ''}
                onChange={(event) => workspace.selectCompany(event.target.value)}
              >
                <option value="" disabled>
                  Select company
                </option>
                {workspace.companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-4">
              <span role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
                <span
                  className={cn(
                    'size-2 rounded-full',
                    connection === 'connected' ? 'bg-emerald-500' : 'bg-amber-500',
                  )}
                />
                {connection === 'connected' ? 'Live connection' : 'Reconnecting'}
              </span>
              <Button
                variant="ghost"
                size="icon"
                asChild
                aria-label={`Alerts, ${unread.data ?? 0} unread`}
              >
                <Link href="/alerts" className="relative">
                  <Bell />
                  {(unread.data ?? 0) > 0 && (
                    <span className="absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                      {unread.data}
                    </span>
                  )}
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Toggle dark mode"
                onClick={toggleTheme}
              >
                {dark ? <Sun /> : <Moon />}
              </Button>
              <span
                className="grid size-8 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                aria-label="Local workspace"
              >
                RW
              </span>
            </div>
          </div>
          <nav
            aria-label="Mobile navigation"
            className="flex overflow-x-auto border-t px-3 lg:hidden"
          >
            {navigation.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(href, pathname) ? 'page' : undefined}
                className={cn(
                  'shrink-0 px-3 py-3 text-xs',
                  isActive(href, pathname) ? 'font-semibold text-primary' : 'text-muted-foreground',
                )}
              >
                {label}
              </Link>
            ))}
            <Link href="/onboarding" className="shrink-0 px-3 py-3 text-xs text-primary">
              Onboarding
            </Link>
          </nav>
        </header>
        <main id="main-content" className="mx-auto max-w-[1500px] p-5 sm:p-8">
          {children}
          <DemoControls />
        </main>
        <footer className="flex justify-between border-t px-8 py-5 text-xs text-muted-foreground">
          <span>RivalWatch · Competitor intelligence</span>
          <span>Evidence before action.</span>
        </footer>
      </div>
    </div>
  );
}
