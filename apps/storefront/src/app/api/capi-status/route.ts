import { NextResponse } from 'next/server';
import { getCapiStatusSnapshot, resetCapiStore } from '@/lib/capi-store';

export async function GET() {
  return NextResponse.json(getCapiStatusSnapshot(), { status: 200 });
}

export async function DELETE() {
  resetCapiStore();
  return NextResponse.json({ ok: true, reset: true }, { status: 200 });
}
