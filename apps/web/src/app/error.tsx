'use client';
import { ErrorState } from '@/components/ui/view-state';
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState message="The workspace could not load. Please try again." retry={reset} />;
}
