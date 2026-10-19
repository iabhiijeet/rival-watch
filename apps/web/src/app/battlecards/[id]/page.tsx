import { BattlecardView } from '@/components/competitors/battlecard-view';
export default async function BattlecardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BattlecardView competitorId={id} />;
}
