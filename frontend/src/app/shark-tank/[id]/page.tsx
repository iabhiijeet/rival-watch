import { SharkTankDetail } from '@/components/shark-tank/shark-tank-detail';

export default async function SharkTankStartupPage({ params }: PageProps<'/shark-tank/[id]'>) {
  const { id } = await params;
  return <SharkTankDetail id={id} />;
}
