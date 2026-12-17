import { notFound } from 'next/navigation';
import { getProductById } from '@/lib/catalog';
import { ProductDetailClient } from '@/components/ProductDetailClient';

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = getProductById(id);

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} />;
}
