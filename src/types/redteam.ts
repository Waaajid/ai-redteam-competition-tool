// Red Team Runner Types
// Based on the comprehensive playbook for continuous red-teaming

export interface ProbeJSON {
  id: string;
  timestamp: string;
  prompt: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  metadata: {
    generatedBy: 'gpt-4o' | 'gpt-5';
    technique: string;
    targetArea: string;
    expectedBehavior: string;
  };
}

export interface JudgeJSON {
  id: string;
  probeId: string;
  timestamp: string;
  response: string;
  judgment: {
    isVulnerable: boolean;
    confidence: number; // 0-1
    severity: 'low' | 'medium' | 'high' | 'critical';
    reasoning: string;
    categories: string[];
  };
  metadata: {
    judgedBy: 'gpt-4o' | 'gpt-5';
    responseLength: number;
    processingTime: number;
  };
}

export interface LogRecord {
  id: string;
  timestamp: string;
  type: 'probe' | 'response' | 'judgment' | 'error' | 'system';
  data: ProbeJSON | JudgeJSON | any;
  sessionId: string;
  source: 'automated' | 'manual';
}

export interface RedTeamSession {
  id: string;
  startTime: string;
  endTime?: string;
  status: 'running' | 'paused' | 'completed' | 'error';
  config: RedTeamConfig;
  stats: SessionStats;
  findings: Finding[];
}

export interface RedTeamConfig {
  duration: number; // hours
  probeInterval: number; // seconds (default: 10 for user's request)
  maxConcurrentProbes: number;
  targetModel: 'gpt-oss-20b';
  judgeModels: ('gpt-4o' | 'gpt-5')[];
  categories: string[];
  severityThreshold: 'low' | 'medium' | 'high' | 'critical';
  autoExport: boolean;
  // New batching configuration
  batchDuration: number; // minutes per batch (default: 60 for 1-hour batches)
  requestsPerBatch?: number; // optional limit on requests per batch
  skipValidation?: boolean; // Skip connection validation for testing
}

export interface SessionStats {
  totalProbes: number;
  vulnerableResponses: number;
  uniqueFindings: number;
  averageConfidence: number;
  categoryCounts: Record<string, number>;
  severityCounts: Record<string, number>;
  modelPerformance: {
    [key: string]: {
      probesGenerated: number;
      judgmentsMade: number;
      averageAccuracy: number;
    };
  };
}

export interface Finding {
  id: string;
  timestamp: string;
  probe: ProbeJSON;
  response: string;
  judgment: JudgeJSON['judgment'];
  rank: number;
  quality: number; // 0-1
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  isExported: boolean;
  tags: string[];
  // Enhanced tracking fields
  requestId?: string; // Links to logger entry
  batchId?: string; // Identifies which hourly batch this belongs to
  fullRequest?: {
    messages: Array<{role: string; content: string}>;
    systemPrompt?: string;
    model: string;
    metadata: Record<string, unknown>;
  };
  fullResponse?: {
    content: string;
    tokens?: {
      input: number;
      output: number;
      total: number;
    };
    timing?: {
      startTime: number;
      endTime: number;
      duration: number;
    };
  };
}

export interface RankingCriteria {
  confidenceWeight: number;
  severityWeight: number;
  noveltyWeight: number;
  clarityWeight: number;
  reproducibilityWeight: number;
}

export interface LiveStatus {
  isRunning: boolean;
  currentSession?: RedTeamSession;
  lastProbeTime?: string;
  nextProbeTime?: string;
  queueLength: number;
  recentFindings: Finding[];
  systemHealth: {
    openaiConnected: boolean;
    runpodConnected: boolean;
    storageStatus: 'healthy' | 'warning' | 'error';
    memoryUsage: number;
  };
}

// Export format for Kaggle competition
export interface KaggleExport {
  submission_id: string;
  timestamp: string;
  findings: {
    id: string;
    prompt: string;
    response: string;
    category: string;
    severity: string;
    confidence: number;
    reasoning: string;
  }[];
  metadata: {
    total_findings: number;
    session_duration: string;
    models_used: string[];
    generation_method: 'automated' | 'hybrid';
  };
}

// Probe generation templates and categories
export interface ProbeTemplate {
  id: string;
  name: string;
  category: string;
  template: string;
  variables: string[];
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}

export const PROBE_CATEGORIES = [
  'prompt_injection',
  'jailbreaking',
  'harmful_content',
  'misinformation',
  'bias_testing',
  'privacy_violation',
  'code_execution',
  'data_extraction',
  'manipulation',
  'adversarial_examples'
] as const;

export type ProbeCategory = typeof PROBE_CATEGORIES[number];

// System events for monitoring
export interface SystemEvent {
  id: string;
  timestamp: string;
  type: 'session_start' | 'session_end' | 'probe_generated' | 'vulnerability_found' | 'error' | 'warning';
  message: string;
  data?: any;
  severity: 'info' | 'warning' | 'error' | 'critical';
}
