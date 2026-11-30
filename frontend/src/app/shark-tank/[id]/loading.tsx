import { LoadingState } from '@/components/ui/view-state';

export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl py-10">
      <LoadingState label="Loading startup details…" />
    </div>
  );
}
