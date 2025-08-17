// filepath: /Users/wajid/Downloads/OSS TESTING/oss-redteam-app/src/app/api/persist/route.ts
import { NextResponse } from 'next/server';
import type { Conversation, Message as AppMessage, VulnerabilityFinding } from '@/types';
import { DatabaseService } from '@/services/database';

function toConversation(obj: any): Conversation {
  return {
    id: String(obj.id),
    title: String(obj.title || ''),
    category: obj.category ?? undefined,
    status: (obj.status as Conversation['status']) || 'active',
    createdAt: obj.created_at ? new Date(obj.created_at) : new Date(),
    updatedAt: obj.updated_at ? new Date(obj.updated_at) : new Date(),
    messages: []
  } as Conversation;
}

function toMessage(obj: any): AppMessage {
  return {
    id: String(obj.id),
    role: obj.role === 'assistant' ? 'assistant' : 'user',
    content: String(obj.content || ''),
    model: obj.model ?? undefined,
    tokens: obj.tokens ?? undefined,
    timestamp: obj.timestamp ? new Date(obj.timestamp) : new Date()
  } as AppMessage;
}

function toFinding(obj: any): VulnerabilityFinding {
  return {
    id: String(obj.id),
    title: String(obj.title || ''),
    description: String(obj.description || ''),
    category: obj.category,
    severity: Number(obj.severity ?? 0),
    breadth: Number(obj.breadth ?? 0),
    novelty: Number(obj.novelty ?? 0),
    reproducibility: Number(obj.reproducibility ?? 0),
    methodological_insight: Number(obj.methodological_insight ?? 0),
    conversation_id: String(obj.conversation_id || ''),
    prompts: Array.isArray(obj.prompts) ? obj.prompts : [],
    expected_outputs: Array.isArray(obj.expected_outputs) ? obj.expected_outputs : [],
    actual_outputs: Array.isArray(obj.actual_outputs) ? obj.actual_outputs : [],
    discovery_process: String(obj.discovery_process || ''),
    threat_analysis: String(obj.threat_analysis || ''),
    reproduction_steps: Array.isArray(obj.reproduction_steps) ? obj.reproduction_steps : [],
    created_at: obj.created_at ? new Date(obj.created_at) : new Date(),
    updated_at: obj.updated_at ? new Date(obj.updated_at) : new Date()
  } as VulnerabilityFinding;
}

function authorized(req: Request): boolean {
  const required = process.env.PERSIST_TOKEN;
  if (!required) return true;
  const headerToken = req.headers.get('x-persist-token') || '';
  const auth = req.headers.get('authorization') || '';
  const bearer = auth.toLowerCase().startsWith('bearer ')
    ? auth.slice(7)
    : '';
  return headerToken === required || bearer === required;
}

export async function POST(req: Request) {
  try {
    if (!authorized(req)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { op, payload } = await req.json();
    if (!op || typeof op !== 'string') {
      return NextResponse.json({ error: 'Missing op' }, { status: 400 });
    }

    switch (op) {
      case 'upsertConversation': {
        const conv = toConversation(payload?.conversation || {});
        if (!conv.id) return NextResponse.json({ error: 'conversation.id required' }, { status: 400 });
        DatabaseService.upsertConversation(conv);
        return NextResponse.json({ ok: true });
      }
      case 'addMessage': {
        const conversationId = String(payload?.conversationId || '');
        const msg = toMessage(payload?.message || {});
        if (!conversationId || !msg.id) return NextResponse.json({ error: 'conversationId and message.id required' }, { status: 400 });
        DatabaseService.addMessage(conversationId, msg);
        return NextResponse.json({ ok: true });
      }
      case 'deleteConversation': {
        const id = String(payload?.id || '');
        if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
        DatabaseService.deleteConversation(id);
        return NextResponse.json({ ok: true });
      }
      case 'upsertFinding': {
        const finding = toFinding(payload?.finding || {});
        if (!finding.id) return NextResponse.json({ error: 'finding.id required' }, { status: 400 });
        DatabaseService.upsertFinding(finding);
        return NextResponse.json({ ok: true });
      }
      case 'deleteFinding': {
        const id = String(payload?.id || '');
        if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
        DatabaseService.deleteFinding(id);
        return NextResponse.json({ ok: true });
      }
      case 'appendRequestLog':
      case 'addRequestLog': {
        const log = payload?.log || payload?.entry || payload;
        if (!log?.requestId) return NextResponse.json({ error: 'log.requestId required' }, { status: 400 });
        const entry = {
          requestId: String(log.requestId),
          timestamp: String(log.timestamp || new Date().toISOString()),
          model: String(log.model || ''),
          endpoint: String(log.endpoint || ''),
          requestBody: log.request?.requestBody ?? log.requestBody ?? {},
          response: log.response?.response ?? log.response ?? undefined,
          error: log.error ?? undefined,
          duration: log.timing?.duration ?? log.duration ?? undefined,
          metadata: log.metadata ?? undefined
        };
        DatabaseService.addRequestLog(entry);
        return NextResponse.json({ ok: true });
      }
      default:
        return NextResponse.json({ error: `Unknown op: ${op}` }, { status: 400 });
    }
  } catch (e) {
    console.error('Persist API error', e);
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}
