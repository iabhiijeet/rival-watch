'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useAuth } from '@/components/layout/auth-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/utils';

function destinationAfterAuth() {
  const next = new URLSearchParams(window.location.search).get('next');
  if (!next) return '/';
  try {
    const url = new URL(next, window.location.origin);
    if (url.origin !== window.location.origin) return '/';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/';
  }
}

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const isSignup = mode === 'signup';
  const router = useRouter();
  const { signIn, signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (isSignup) await signUp(name, email, password);
      else await signIn(email, password);
      router.replace(destinationAfterAuth());
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">
            {isSignup ? 'Create your account' : 'Sign in to RivalWatch'}
          </CardTitle>
          <p className="mt-2 text-sm text-muted-foreground">
            {isSignup
              ? 'Unlock your competitor workspace, alerts, and live research.'
              : 'Welcome back. Your watchlist and research are waiting.'}
          </p>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(event) => void submit(event)}>
            {isSignup && (
              <label className="block text-xs font-medium">
                Name
                <Input
                  className="mt-1"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  maxLength={80}
                  required
                />
              </label>
            )}
            <label className="block text-xs font-medium">
              Email
              <Input
                className="mt-1"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                maxLength={254}
                required
              />
            </label>
            <label className="block text-xs font-medium">
              Password
              <Input
                className="mt-1"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                minLength={isSignup ? 8 : 1}
                maxLength={128}
                required
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
            </Button>
          </form>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            {isSignup ? 'Already have an account?' : 'New to RivalWatch?'}{' '}
            <Link
              href={isSignup ? '/login' : '/signup'}
              className="text-primary underline underline-offset-4"
            >
              {isSignup ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
