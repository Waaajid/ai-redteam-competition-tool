// filepath: /src/app/api/bootstrap/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { DatabaseService } from '@/services/database';

export const runtime = 'nodejs';

function authorized(req: NextRequest): boolean {
  const required = process.env.PERSIST_TOKEN;
  if (!required) return true;
  const headerToken = req.headers.get('x-persist-token') || '';
  const auth = req.headers.get('authorization') || '';
  const bearer = auth.toLowerCase().startsWith('bearer ')
    ? auth.slice(7)
    : '';
  return headerToken === required || bearer === required;
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const snapshot = DatabaseService.getSnapshot();
    return NextResponse.json(snapshot);
  } catch (e) {
    console.error('Bootstrap API error', e);
    return NextResponse.json({ conversations: [], findings: [], generated_at: new Date().toISOString() });
  }
}
