// File-based durable persistence (JSONL) to survive redeploys.
// Runs only on the server (Node). In browser, no-ops. Data lives in .data/ under project dir.

import type { Conversation, Message as AppMessage, VulnerabilityFinding } from '@/types';
import fs from 'fs';
import path from 'path';

const isBrowser = typeof window !== 'undefined';

const DATA_DIR = process.env.REDTEAM_DATA_DIR || path.join(process.cwd(), '.data');
const FILES = {
  conversations: path.join(DATA_DIR, 'conversations.jsonl'),
  messages: path.join(DATA_DIR, 'messages.jsonl'),
  findings: path.join(DATA_DIR, 'findings.jsonl'),
  logs: path.join(DATA_DIR, 'request_logs.jsonl')
};

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  for (const f of Object.values(FILES)) {
    if (!fs.existsSync(f)) fs.writeFileSync(f, '');
  }
}

function appendJSONL(file: string, obj: unknown) {
  fs.appendFileSync(file, JSON.stringify(obj) + '\n');
}

function readJSONLLines<T = any>(file: string): T[] {
  try {
    if (!fs.existsSync(file)) return [];
    const content = fs.readFileSync(file, 'utf8');
    if (!content.trim()) return [];
    return content
      .split(/\n+/)
      .filter(Boolean)
      .map(line => {
        try { return JSON.parse(line); } catch { return undefined; }
      })
      .filter(Boolean) as T[];
  } catch {
    return [];
  }
}

export class DatabaseService {
  static init(): void {
    if (isBrowser) return;
    ensureDataDir();
  }

  // Conversations
  static upsertConversation(conv: Conversation): void {
    if (isBrowser) return;
    this.init();
    appendJSONL(FILES.conversations, {
      op: 'upsert',
      ...serializeConversation(conv)
    });
  }

  static deleteConversation(id: string): void {
    if (isBrowser) return;
    this.init();
    appendJSONL(FILES.conversations, { op: 'delete', id });
  }

  static addMessage(conversationId: string, msg: AppMessage): void {
    if (isBrowser) return;
    this.init();
    appendJSONL(FILES.messages, {
      conversation_id: conversationId,
      ...serializeMessage(msg)
    });
  }

  static upsertFinding(f: VulnerabilityFinding): void {
    if (isBrowser) return;
    this.init();
    appendJSONL(FILES.findings, { op: 'upsert', ...serializeFinding(f) });
  }

  static deleteFinding(id: string): void {
    if (isBrowser) return;
    this.init();
    appendJSONL(FILES.findings, { op: 'delete', id });
  }

  static addRequestLog(entry: {
    requestId: string;
    timestamp: string;
    model: string;
    endpoint: string;
    requestBody: unknown;
    response?: unknown;
    error?: unknown;
    duration?: number;
    metadata?: Record<string, unknown>;
  }): void {
    if (isBrowser) return;
    this.init();
    appendJSONL(FILES.logs, entry);
  }

  // Snapshot/read API for bootstrap
  static getSnapshot(): {
    conversations: Array<{
      id: string;
      title: string;
      category?: Conversation['category'];
      status: Conversation['status'];
      created_at: string;
      updated_at: string;
      messages: Array<ReturnType<typeof serializeMessage> & { conversation_id: string }>;
    }>;
    findings: Array<ReturnType<typeof serializeFinding>>;
    generated_at: string;
  } {
    if (isBrowser) return { conversations: [], findings: [], generated_at: new Date().toISOString() };
    this.init();

    // Reconstruct conversations state from event log
    const convEvents = readJSONLLines<{ op: string; id: string; title?: string; category?: string | null; status?: string; created_at?: string; updated_at?: string }>(FILES.conversations);
    const convMap = new Map<string, { id: string; title: string; category?: Conversation['category']; status: Conversation['status']; created_at: string; updated_at: string }>();
    for (const ev of convEvents) {
      if (!ev || !ev.id) continue;
      if (ev.op === 'delete') {
        convMap.delete(ev.id);
        continue;
      }
      if (ev.op === 'upsert') {
        convMap.set(ev.id, {
          id: ev.id,
          title: ev.title || 'Conversation',
          category: (ev.category ?? undefined) as Conversation['category'],
          status: (ev.status as Conversation['status']) || 'active',
          created_at: ev.created_at || new Date().toISOString(),
          updated_at: ev.updated_at || new Date().toISOString()
        });
      }
    }

    // Collect messages by conversation
    const msgs = readJSONLLines<any>(FILES.messages);
    const msgsByConv = new Map<string, Array<any>>();
    for (const m of msgs) {
      if (!m || !m.conversation_id) continue;
      if (!msgsByConv.has(m.conversation_id)) msgsByConv.set(m.conversation_id, []);
      msgsByConv.get(m.conversation_id)!.push(m);
    }
    // sort messages per conversation by timestamp asc
    for (const [cid, arr] of msgsByConv) {
      arr.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    }

    // Reconstruct findings state from event log
    const findingEvents = readJSONLLines<{ op: string; id: string } & Record<string, any>>(FILES.findings);
    const findingMap = new Map<string, any>();
    for (const ev of findingEvents) {
      if (!ev || !ev.id) continue;
      if (ev.op === 'delete') {
        findingMap.delete(ev.id);
        continue;
      }
      if (ev.op === 'upsert') {
        findingMap.set(ev.id, ev);
      }
    }

    const conversations = Array.from(convMap.values()).map(c => ({
      ...c,
      messages: msgsByConv.get(c.id)?.map(m => ({ ...m })) || []
    }));

    const findings = Array.from(findingMap.values());

    return {
      conversations,
      findings,
      generated_at: new Date().toISOString()
    };
  }
}

function serializeConversation(c: Conversation) {
  return {
    id: c.id,
    title: c.title,
    category: c.category || null,
    status: c.status,
    created_at: c.createdAt.toISOString(),
    updated_at: c.updatedAt.toISOString()
  };
}

function serializeMessage(m: AppMessage) {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    model: m.model || null,
    tokens: m.tokens || null,
    timestamp: m.timestamp.toISOString()
  };
}

function serializeFinding(f: VulnerabilityFinding) {
  return {
    id: f.id,
    title: f.title,
    description: f.description,
    category: f.category,
    severity: f.severity,
    breadth: f.breadth,
    novelty: f.novelty,
    reproducibility: f.reproducibility,
    methodological_insight: f.methodological_insight,
    conversation_id: f.conversation_id,
    prompts: f.prompts,
    expected_outputs: f.expected_outputs,
    actual_outputs: f.actual_outputs,
    discovery_process: f.discovery_process,
    threat_analysis: f.threat_analysis,
    reproduction_steps: f.reproduction_steps,
    created_at: f.created_at.toISOString(),
    updated_at: f.updated_at.toISOString()
  };
}

// Initialize on import for Node runtime
if (!isBrowser) {
  try { DatabaseService.init(); } catch (e) { console.error('DB init failed:', e); }
}
