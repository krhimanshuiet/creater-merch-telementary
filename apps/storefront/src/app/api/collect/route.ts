import { NextRequest, NextResponse } from 'next/server';
import { CollectBatchRequestSchema } from '@merch/telemetry-sdk';
import { recordBrowserTelemetry, recordSgtmExecution } from '@/lib/capi-store';
import { runSgtmCapiTemplate, shouldExecuteSgtmTemplate } from '@/lib/sgtm-runner';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = CollectBatchRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Telemetry schema validation failed', issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const clientIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
  const userAgent = request.headers.get('user-agent') || 'unknown';

  const existing1pSid = request.cookies.get('_cm_1p_sid')?.value;
  const anyAnalyticsGranted = parsed.data.batch.some(
    (env) => env.context.consent.analytics,
  );
  const anyMarketingGranted = parsed.data.batch.some(
    (env) => env.context.consent.marketing && !env.context.consent.gpcApplied,
  );

  const shouldSet1pSessionCookie = anyAnalyticsGranted;
  const sidValue = existing1pSid || `1p_sid_${crypto.randomUUID().slice(0, 12)}`;

  const processed = [];
  for (const envelope of parsed.data.batch) {
    if (envelope.context.consent.status === 'pending') {
      continue;
    }
    processed.push(
      recordBrowserTelemetry(envelope, {
        clientIp,
        userAgent,
        firstPartyCookieSet: shouldSet1pSessionCookie,
      }),
    );

    if (shouldExecuteSgtmTemplate(envelope.event)) {
      const sgtmResult = runSgtmCapiTemplate(envelope, { clientIp, userAgent });
      recordSgtmExecution(sgtmResult);
    }
  }

  const response = NextResponse.json(
    {
      ok: true,
      accepted: processed.length,
      firstPartyProxy: true,
      records: processed.map((r) => ({
        eventId: r.eventId,
        eventName: r.eventName,
        dedupStatus: r.dedupStatus,
      })),
    },
    { status: 200 },
  );

  if (shouldSet1pSessionCookie) {
    // Demonstrates mitigating Safari ITP 7d/24h JS cookie caps using 1st-party HttpOnly Set-Cookie.
    response.cookies.set('_cm_1p_sid', sidValue, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 180,
      secure: request.nextUrl.protocol === 'https:',
    });
  } else {
    response.cookies.delete('_cm_1p_sid');
  }

  const latestFbc = [...parsed.data.batch]
    .reverse()
    .find((env) => env.context.clickIds.fbc)?.context.clickIds.fbc;

  if (anyMarketingGranted && latestFbc) {
    response.cookies.set('_cm_1p_fbc', latestFbc, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 90,
      secure: request.nextUrl.protocol === 'https:',
    });
  } else if (!anyMarketingGranted) {
    response.cookies.delete('_cm_1p_fbc');
  }

  return response;
}
