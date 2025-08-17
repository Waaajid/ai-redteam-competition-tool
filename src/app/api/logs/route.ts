import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const DATA_DIR = process.env.REDTEAM_DATA_DIR || path.join(process.cwd(), '.data');
const LOGS_FILE = path.join(DATA_DIR, 'request_logs.jsonl');

function readRequestLogs() {
  try {
    if (!fs.existsSync(LOGS_FILE)) return [];
    const content = fs.readFileSync(LOGS_FILE, 'utf8');
    if (!content.trim()) return [];
    return content
      .split(/\n+/)
      .filter(Boolean)
      .map(line => {
        try { return JSON.parse(line); } catch { return undefined; }
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const includeServerLogs = url.searchParams.get('includeServerLogs') === 'true';
    
    if (!includeServerLogs) {
      return NextResponse.json({ logs: [] });
    }

    const serverLogs = readRequestLogs();
    
    // Transform server logs to match the LogEntry interface
    const transformedLogs = serverLogs.map((log: any) => ({
      timestamp: log.timestamp || new Date().toISOString(),
      requestId: log.requestId,
      model: log.model || '',
      endpoint: log.endpoint || '',
      request: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        requestBody: log.requestBody || {}
      },
      response: log.response ? {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
        response: log.response
      } : undefined,
      timing: {
        startTime: log.startTime || 0,
        endTime: log.endTime || 0,
        duration: log.duration || 0
      },
      error: log.error,
      metadata: log.metadata || {}
    }));

    return NextResponse.json({ 
      logs: transformedLogs,
      total: transformedLogs.length,
      source: 'server'
    });
  } catch (e) {
    console.error('Logs API error:', e);
    return NextResponse.json({ error: 'Failed to fetch logs' }, { status: 500 });
  }
}
