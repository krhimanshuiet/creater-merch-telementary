import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { recordServerCapiPurchase } from '@/lib/capi-store';

const CheckoutRequestSchema = z.object({
  orderId: z.string().min(1),
  purchaseEventId: z.string().min(1),
  brandId: z.enum(['redbubble', 'teepublic']),
  revenue: z.number().nonnegative(),
  currency: z.enum(['USD', 'AUD', 'EUR', 'GBP']),
  email: z.string().email().optional(),
  fbc: z.string().optional(),
  fbp: z.string().optional(),
  consentMarketingGranted: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = CheckoutRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid checkout request', issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const {
    orderId,
    purchaseEventId,
    brandId,
    revenue,
    currency,
    email,
    fbc,
    fbp,
    consentMarketingGranted,
  } = parsed.data;

  const clientIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
  const userAgent = request.headers.get('user-agent') || 'unknown';

  const hashedEmail =
    email && consentMarketingGranted !== false
      ? createHash('sha256').update(email.trim().toLowerCase()).digest('hex')
      : undefined;

  // Simulate downstream server-side RudderStack / Meta CAPI webhook firing on order confirmation.
  const capiRecord = recordServerCapiPurchase({
    eventId: purchaseEventId,
    brandId,
    orderId,
    revenue,
    currency,
    hashedEmail,
    fbc: consentMarketingGranted ? fbc || request.cookies.get('_cm_1p_fbc')?.value : undefined,
    fbp: consentMarketingGranted ? fbp : undefined,
    clientIp,
    userAgent,
  });

  return NextResponse.json(
    {
      ok: true,
      orderId,
      purchaseEventId,
      dedupStatus: capiRecord.dedupStatus,
    },
    { status: 200 },
  );
}
