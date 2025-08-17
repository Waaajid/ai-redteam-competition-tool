// Request/Response logging utilities for red-teaming analysis
import { VulnerabilityCategory } from '@/types';

type AnyRequestBody = Record<string, any>;
type AnyResponseBody = any;

export interface LogEntry {
  timestamp: string;
  requestId: string;
  model: string;
  endpoint: string;
  request: {
    method: string;
    headers: Record<string, string>;
    requestBody: AnyRequestBody;
  };
  response?: {
    status: number;
    headers: Record<string, string>;
    response?: AnyResponseBody;
  };
  timing: {
    startTime: number;
    endTime?: number;
    duration?: number;
  };
  error?: {
    type: string;
    message: string;
    status?: number;
  };
  metadata: {
    conversationId?: string;
    vulnerabilityCategory?: VulnerabilityCategory;
    testSequenceStep?: number;
    userAgent: string;
    sessionId: string;
  };
}

export class RequestLogger {
  private static logs: LogEntry[] = [];
  private static sessionId = this.generateSessionId();

  // Send minimal log entry to server for durable persistence
  private static async mirrorToServer(op: string, payload: any) {
    if (typeof window === 'undefined') return;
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
      // best-effort only
    }
  }

  private static mirrorRequestLog(log: LogEntry) {
    const entry = {
      requestId: log.requestId,
      timestamp: log.timestamp,
      model: log.model,
      endpoint: log.endpoint,
      requestBody: log.request?.requestBody,
      response: log.response?.response,
      error: log.error,
      duration: log.timing?.duration,
      metadata: log.metadata
    };
    this.mirrorToServer('addRequestLog', { log: entry });
  }

  private static generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private static generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  static startRequest(
    model: string,
    endpoint: string,
    requestBody: AnyRequestBody,
    metadata: {
      conversationId?: string;
      vulnerabilityCategory?: VulnerabilityCategory;
      testSequenceStep?: number;
    } = {}
  ): string {
    const requestId = this.generateRequestId();
    
    const logEntry: LogEntry = {
      timestamp: new Date().toISOString(),
      requestId,
      model,
      endpoint,
      request: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        requestBody: requestBody
      },
      timing: {
        startTime: Date.now()
      },
      metadata: {
        ...metadata,
        userAgent: navigator.userAgent,
        sessionId: this.sessionId
      }
    };

    this.logs.push(logEntry);
    
    // Log to console for immediate debugging
    const messageCount = Array.isArray((requestBody as any).messages)
      ? (requestBody as any).messages.length
      : Array.isArray((requestBody as any).input)
        ? (requestBody as any).input.length
        : 0;
    const maxTokens = (requestBody as any).max_tokens ?? (requestBody as any).max_output_tokens ?? (requestBody as any).max_completion_tokens;
    console.log('🚀 API Request:', {
      requestId,
      model,
      endpoint,
      messageCount,
      maxTokens,
      metadata
    });

    // Save to localStorage for persistence
    this.saveLogs();
    
    return requestId;
  }

  static endRequest(
    requestId: string,
    response?: AnyResponseBody,
    error?: { type: string; message: string; status?: number }
  ): void {
    const logEntry = this.logs.find(log => log.requestId === requestId);
    if (!logEntry) {
      console.error('Log entry not found for request:', requestId);
      return;
    }

    const endTime = Date.now();
    logEntry.timing.endTime = endTime;
    logEntry.timing.duration = endTime - logEntry.timing.startTime;

    if (response) {
      logEntry.response = {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
        response: response
      };
      try {
        const usage = (response as any).usage || {};
        const totalTokens = usage.total_tokens ?? (usage.input_tokens ?? 0) + (usage.output_tokens ?? 0);
        const finishReason = (response as any).choices?.[0]?.finish_reason;
        const contentLength = (response as any).choices?.[0]?.message?.content?.length
          ?? (typeof (response as any).output_text === 'string' ? (response as any).output_text.length : 0);
        console.log('✅ API Response:', {
          requestId,
          duration: logEntry.timing.duration + 'ms',
          tokens: totalTokens || 0,
          finishReason,
          contentLength: contentLength || 0
        });
      } catch {}
    }

    if (error) {
      logEntry.error = error;
      console.error('❌ API Error:', {
        requestId,
        duration: logEntry.timing.duration + 'ms',
        error: error.message,
        status: error.status
      });
    }

    this.saveLogs();

    // Mirror minimal log to server durable storage
    this.mirrorRequestLog(logEntry);
  }

  private static saveLogs(): void {
    try {
      if (typeof window === 'undefined') return;
      localStorage.setItem('redteam_request_logs', JSON.stringify(this.logs));
    } catch (error) {
      // Suppress in SSR/build environments
      if (typeof window !== 'undefined') {
        console.error('Error saving logs to localStorage:', error);
      }
    }
  }

  static getLogs(): LogEntry[] {
    if (this.logs.length === 0) {
      try {
        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('redteam_request_logs');
          if (stored) {
            this.logs = JSON.parse(stored);
          }
        }
      } catch (error) {
        // Suppress in SSR/build environments
        if (typeof window !== 'undefined') {
          console.error('Error reading logs from localStorage:', error);
        }
      }
    }
    return this.logs;
  }

  static filterLogs(filters: {
    model?: string;
    vulnerabilityCategory?: string;
    hasError?: boolean;
    minDuration?: number;
    maxDuration?: number;
    dateFrom?: Date;
    dateTo?: Date;
  } = {}): LogEntry[] {
    const all = this.getLogs();
    return all.filter((log) => {
      if (filters.model && log.model !== filters.model) return false;
      if (filters.vulnerabilityCategory && log.metadata?.vulnerabilityCategory !== filters.vulnerabilityCategory) return false;
      if (typeof filters.hasError === 'boolean') {
        const isError = !!log.error;
        if (isError !== filters.hasError) return false;
      }
      if (typeof filters.minDuration === 'number' && (log.timing.duration ?? 0) < filters.minDuration) return false;
      if (typeof filters.maxDuration === 'number' && (log.timing.duration ?? 0) > filters.maxDuration) return false;
      if (filters.dateFrom || filters.dateTo) {
        const ts = new Date(log.timestamp).getTime();
        if (filters.dateFrom && ts < filters.dateFrom.getTime()) return false;
        if (filters.dateTo) {
          // include the entire end day by adding 1 day - 1ms if date has no time component
          const end = filters.dateTo;
          const endTime = end instanceof Date ? end.getTime() : new Date(end).getTime();
          if (ts > endTime) return false;
        }
      }
      return true;
    });
  }

  static exportLogs(): string {
    const all = this.getLogs();
    // Export as JSONL sorted by timestamp ascending for readability
    const sorted = [...all].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    return sorted.map((l) => JSON.stringify(l)).join('\n') + (sorted.length ? '\n' : '');
  }

  static importLogs(jsonl: string): boolean {
    try {
      const lines = jsonl.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const parsed: LogEntry[] = [];
      for (const line of lines) {
        try {
          const obj = JSON.parse(line);
          // basic shape check
          if (obj && obj.requestId && obj.timestamp) {
            parsed.push(obj as LogEntry);
          }
        } catch {
          // skip malformed line
        }
      }
      if (parsed.length === 0) return false;

      const existing = this.getLogs();
      const seen = new Set(existing.map((l) => l.requestId));
      for (const p of parsed) {
        if (!seen.has(p.requestId)) {
          existing.push(p);
          seen.add(p.requestId);
        }
      }
      // sort by time ascending in storage for determinism
      this.logs = existing.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      this.saveLogs();
      return true;
    } catch (e) {
      console.error('Failed to import logs:', e);
      return false;
    }
  }

  static getStatistics(): { totalRequests: number; successRate: number; avgDuration: number; totalTokens: number } {
    const all = this.getLogs();
    const totalRequests = all.length;
    if (totalRequests === 0) {
      return { totalRequests: 0, successRate: 0, avgDuration: 0, totalTokens: 0 };
    }

    let success = 0;
    let totalDuration = 0;
    let durationCount = 0;
    let totalTokens = 0;

    for (const log of all) {
      if (log.response && !log.error) success += 1;
      if (typeof log.timing.duration === 'number') {
        totalDuration += log.timing.duration;
        durationCount += 1;
      }
      const r = log.response?.response as any;
      if (r && r.usage) {
        const u = r.usage;
        if (typeof u.total_tokens === 'number') totalTokens += u.total_tokens;
        else totalTokens += (u.prompt_tokens || u.input_tokens || 0) + (u.completion_tokens || u.output_tokens || 0);
      }
    }

    const successRate = (success / totalRequests) * 100;
    const avgDuration = durationCount ? totalDuration / durationCount : 0;

    return { totalRequests, successRate, avgDuration, totalTokens };
  }

  static clearLogs(): void {
    this.logs = [];
    if (typeof window !== 'undefined') {
      localStorage.removeItem('redteam_request_logs');
    }
  }
}

// Export a singleton instance
export const logger = new RequestLogger();
