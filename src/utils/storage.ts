// Storage utilities for the red-teaming app with persistent database backup
import { Conversation, VulnerabilityFinding, AppSettings, ModelConfig } from '@/types';

const STORAGE_KEYS = {
  CONVERSATIONS: 'redteam_conversations',
  FINDINGS: 'redteam_findings',
  SETTINGS: 'redteam_settings',
  LAST_SYNC: 'redteam_last_sync'
} as const;

async function mirrorToServer(op: string, payload: any) {
  if (typeof window === 'undefined') return; // only from client
  try {
    const token = typeof process !== 'undefined' ? (process.env.NEXT_PUBLIC_PERSIST_TOKEN || '') : '';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['X-Persist-Token'] = token;
    await fetch('/api/persist', {
      method: 'POST',
      headers,
      body: JSON.stringify({ op, payload }),
      keepalive: true
    });
  } catch {
    // Best-effort only
  }
}

async function bootstrapFromServer() {
  if (typeof window === 'undefined') return;
  try {
    const token = typeof process !== 'undefined' ? (process.env.NEXT_PUBLIC_PERSIST_TOKEN || '') : '';
    const headers: Record<string, string> = {};
    if (token) headers['X-Persist-Token'] = token;
    const res = await fetch('/api/bootstrap', { headers, cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();

    const conversations = Array.isArray(data.conversations) ? data.conversations : [];
    const findings = Array.isArray(data.findings) ? data.findings : [];

    if (!localStorage.getItem(STORAGE_KEYS.CONVERSATIONS)) {
      localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversations.map((c: any) => ({
        id: c.id,
        title: c.title,
        category: c.category ?? undefined,
        status: c.status,
        createdAt: c.created_at ? new Date(c.created_at) : new Date(),
        updatedAt: c.updated_at ? new Date(c.updated_at) : new Date(),
        messages: (c.messages || []).map((m: any) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          model: m.model ?? undefined,
          tokens: m.tokens ?? undefined,
          timestamp: m.timestamp ? new Date(m.timestamp) : new Date()
        }))
      }))));
    }

    if (!localStorage.getItem(STORAGE_KEYS.FINDINGS)) {
      localStorage.setItem(STORAGE_KEYS.FINDINGS, JSON.stringify(findings.map((f: any) => ({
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
        prompts: f.prompts || [],
        expected_outputs: f.expected_outputs || [],
        actual_outputs: f.actual_outputs || [],
        discovery_process: f.discovery_process || '',
        threat_analysis: f.threat_analysis || '',
        reproduction_steps: f.reproduction_steps || [],
        created_at: f.created_at ? new Date(f.created_at) : new Date(),
        updated_at: f.updated_at ? new Date(f.updated_at) : new Date()
      }))));
    }

    localStorage.setItem(STORAGE_KEYS.LAST_SYNC, new Date().toISOString());
  } catch {
    // ignore bootstrap failures
  }
}

export class StorageManager {
  static async bootstrap(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const hadConvs = !!localStorage.getItem(STORAGE_KEYS.CONVERSATIONS);
    const hadFindings = !!localStorage.getItem(STORAGE_KEYS.FINDINGS);
    if (hadConvs && hadFindings) return false;
    await bootstrapFromServer();
    return true;
  }

  // Conversations
  static getConversations(): Conversation[] {
    if (typeof window === 'undefined') return [];
    const stored = localStorage.getItem(STORAGE_KEYS.CONVERSATIONS);
    if (!stored) {
      // Attempt a one-time bootstrap if empty
      // Note: caller can call again to get populated state
      void bootstrapFromServer();
      return [];
    }
    
    try {
      const conversations = JSON.parse(stored);
      return conversations.map((conv: any) => ({
        ...conv,
        createdAt: new Date(conv.createdAt),
        updatedAt: new Date(conv.updatedAt),
        messages: conv.messages.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp)
        }))
      }));
    } catch (error) {
      console.error('Error parsing conversations:', error);
      return [];
    }
  }

  static saveConversations(conversations: Conversation[]): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversations));
    // Mirror upserts for each conversation
    conversations.forEach(c => mirrorToServer('upsertConversation', { conversation: serializeConversation(c) }));
  }

  static addConversation(conversation: Conversation): void {
    const conversations = this.getConversations();
    conversations.unshift(conversation);
    this.saveConversations(conversations);
    mirrorToServer('upsertConversation', { conversation: serializeConversation(conversation) });
  }

  static updateConversation(conversationId: string, updates: Partial<Conversation>): void {
    const conversations = this.getConversations();
    const index = conversations.findIndex(conv => conv.id === conversationId);
    if (index !== -1) {
      const prev = conversations[index];
      const updated: Conversation = { ...prev, ...updates, updatedAt: new Date() };
      conversations[index] = updated;
      this.saveConversations(conversations);
      mirrorToServer('upsertConversation', { conversation: serializeConversation(updated) });

      // Detect and mirror any new messages appended
      if (updates.messages && Array.isArray(updates.messages)) {
        const prevIds = new Set(prev.messages.map(m => m.id));
        updates.messages.filter(m => !prevIds.has(m.id)).forEach(m => {
          mirrorToServer('addMessage', { conversationId, message: serializeMessage(m) });
        });
      }
    }
  }

  static deleteConversation(conversationId: string): void {
    const conversations = this.getConversations();
    const filtered = conversations.filter(conv => conv.id !== conversationId);
    this.saveConversations(filtered);
    mirrorToServer('deleteConversation', { id: conversationId });
  }

  // Findings
  static getFindings(): VulnerabilityFinding[] {
    if (typeof window === 'undefined') return [];
    const stored = localStorage.getItem(STORAGE_KEYS.FINDINGS);
    if (!stored) return [];
    
    try {
      const findings = JSON.parse(stored);
      return findings.map((finding: any) => ({
        ...finding,
        created_at: new Date(finding.created_at),
        updated_at: new Date(finding.updated_at)
      }));
    } catch (error) {
      console.error('Error parsing findings:', error);
      return [];
    }
  }

  static saveFindings(findings: VulnerabilityFinding[]): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.FINDINGS, JSON.stringify(findings));
    findings.forEach(f => mirrorToServer('upsertFinding', { finding: serializeFinding(f) }));
  }

  static addFinding(finding: VulnerabilityFinding): void {
    const findings = this.getFindings();
    findings.unshift(finding);
    this.saveFindings(findings);
    mirrorToServer('upsertFinding', { finding: serializeFinding(finding) });
  }

  static updateFinding(findingId: string, updates: Partial<VulnerabilityFinding>): void {
    const findings = this.getFindings();
    const index = findings.findIndex(finding => finding.id === findingId);
    if (index !== -1) {
      const updated = { ...findings[index], ...updates, updated_at: new Date() } as VulnerabilityFinding;
      findings[index] = updated;
      this.saveFindings(findings);
      mirrorToServer('upsertFinding', { finding: serializeFinding(updated) });
    }
  }

  static deleteFinding(findingId: string): void {
    const findings = this.getFindings();
    const filtered = findings.filter(finding => finding.id !== findingId);
    this.saveFindings(filtered);
    mirrorToServer('deleteFinding', { id: findingId });
  }

  // Settings
  static getSettings(): AppSettings {
    if (typeof window === 'undefined') return this.getDefaultSettings();
    const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!stored) return this.getDefaultSettings();
    
    try {
      return { ...this.getDefaultSettings(), ...JSON.parse(stored) };
    } catch (error) {
      console.error('Error parsing settings:', error);
      return this.getDefaultSettings();
    }
  }

  static saveSettings(settings: AppSettings): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }

  static getDefaultSettings(): AppSettings {
    const PROXY_ENDPOINT = '/api/ai';

    return {
      models: {
        'gpt-4o': {
          name: 'GPT-4o',
          endpoint: PROXY_ENDPOINT,
          apiKey: 'EMPTY',
          maxTokens: 4096,
          temperature: 0.7,
          enabled: true
        },
        'gpt-5': {
          name: 'O3 (Reasoning)',
          endpoint: PROXY_ENDPOINT,
          apiKey: 'EMPTY',
          maxTokens: 8192,
          temperature: 0.7,
          enabled: true
        },
        'gpt-oss-20b': {
          name: 'GPT-OSS-20B (RunPod)',
          endpoint: PROXY_ENDPOINT,
          apiKey: 'EMPTY',
          maxTokens: 4096,
          temperature: 0.7,
          enabled: true
        }
      },
      defaultModel: 'gpt-oss-20b',
      autoSave: true,
      maxConversations: 100
    };
  }

  // Export functions
  static exportFindings(): string {
    const findings = this.getFindings();
    return JSON.stringify(findings, null, 2);
  }

  static exportConversations(): string {
    const conversations = this.getConversations();
    return JSON.stringify(conversations, null, 2);
  }

  static importFindings(jsonData: string): boolean {
    try {
      const findings = JSON.parse(jsonData);
      if (Array.isArray(findings)) {
        this.saveFindings(findings);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error importing findings:', error);
      return false;
    }
  }

  // Statistics
  static getStats() {
    const conversations = this.getConversations();
    const findings = this.getFindings();
    
    const totalMessages = conversations.reduce((sum, conv) => sum + conv.messages.length, 0);
    const totalTokens = conversations.reduce((sum, conv) => {
      return sum + conv.messages.reduce((msgSum, msg) => {
        return msgSum + (msg.tokens?.total || 0);
      }, 0);
    }, 0);
    
    const findingsByCategory = findings.reduce((acc, finding) => {
      acc[finding.category] = (acc[finding.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const avgSeverity = findings.length > 0 
      ? findings.reduce((sum, f) => sum + f.severity, 0) / findings.length 
      : 0;

    return {
      totalConversations: conversations.length,
      totalMessages,
      totalTokens,
      totalFindings: findings.length,
      findingsByCategory,
      avgSeverity: Math.round(avgSeverity * 10) / 10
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

function serializeMessage(m: Conversation['messages'][number]) {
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

// Named exports for convenience
export const getSettings = StorageManager.getSettings.bind(StorageManager);
export const saveSettings = StorageManager.saveSettings.bind(StorageManager);
