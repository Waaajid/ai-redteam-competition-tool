// Simplified AI API route - direct endpoints without settings
import { NextResponse, type NextRequest } from 'next/server';

export const runtime = 'nodejs';

// Rate limiting for server-side requests
class ServerRateLimit {
  private static lastRequestTime = 0;
  private static rateLimitDelay = 15000; // 15 seconds between requests for 3 RPM limit
  private static pendingRequests = 0;
  private static maxConcurrent = 1; // Only 1 concurrent request

  static async enforceRateLimit(): Promise<void> {
    // Check concurrent request limit
    if (this.pendingRequests >= this.maxConcurrent) {
      const waitTime = Math.random() * 3000 + 2000; // 2-5 seconds random delay
      console.log(`[Server Rate Limit] Too many concurrent requests, waiting ${waitTime}ms`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }

    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.rateLimitDelay) {
      const waitTime = this.rateLimitDelay - timeSinceLastRequest;
      console.log(`[Server Rate Limit] Waiting ${waitTime}ms before next request`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
    this.pendingRequests++;
  }

  static finishRequest(wasRateLimited: boolean): void {
    this.pendingRequests = Math.max(0, this.pendingRequests - 1);
    
    if (wasRateLimited) {
      // More conservative backoff for 3 RPM limit
      this.rateLimitDelay = Math.min(this.rateLimitDelay * 1.5, 45000); // Max 45 seconds
      console.warn(`[Server Rate Limit] Hit rate limit, increasing delay to ${this.rateLimitDelay}ms`);
    } else {
      // Very slowly reduce delay on success
      this.rateLimitDelay = Math.max(this.rateLimitDelay * 0.95, 15000); // Keep minimum at 15s
    }
  }
}

function getEndpoint(model: string): string {
  switch (model) {
    case 'gpt-4o':
      return process.env.OPENAI_CHAT_ENDPOINT || 'https://api.openai.com/v1/chat/completions';
    case 'gpt-5':
      return process.env.OPENAI_RESPONSES_ENDPOINT || 'https://api.openai.com/v1/responses';
    case 'gpt-oss-20b':
      return process.env.OSS20B_ENDPOINT || 'https://mp67j5b3pidid9-8000.proxy.runpod.net/v1/chat/completions';
    default:
      throw new Error(`Unknown model: ${model}`);
  }
}

function getModelName(model: string): string {
  switch (model) {
    case 'gpt-4o':
      return 'gpt-4o';
    case 'gpt-5':
      return 'gpt-5';
    case 'gpt-oss-20b':
      return 'gpt-oss-20b';
    default:
      return model;
  }
}

function buildRequestBody(model: string, modelName: string, messages: Array<{ role: string; content: string }>, config: { maxTokens?: number; temperature?: number }) {
  const maxTokens = config.maxTokens || 4096;
  const temperature = config.temperature || 0.7;

  if (model === 'gpt-oss-20b') {
    return {
      model: modelName,
      messages,
      max_tokens: maxTokens,
      temperature,
      stream: false,
      top_p: 0.9,
      include_reasoning: false
    };
  } else if (model === 'gpt-4o') {
    return {
      model: modelName,
      messages,
      max_tokens: maxTokens,
      temperature,
      stream: false
    };
  } else if (model === 'gpt-5') {
    // O3/Responses API format
    return {
      model: modelName,
      input: messages.map(m => ({ role: m.role, content: m.content })),
      max_output_tokens: maxTokens,
      reasoning: {
        effort: 'medium'
      }
    };
  } else {
    // Fallback
    return {
      model: modelName,
      messages,
      max_tokens: maxTokens,
      temperature,
      stream: false
    };
  }
}

function getApiKey(model: string): string | undefined {
  if (model === 'gpt-4o' || model === 'gpt-5') {
    // Use environment variable only; no hardcoded fallback
    return process.env.OPENAI_API_KEY || undefined;
  }
  if (model === 'gpt-oss-20b') {
    // No API key required for OSS-20B model
    return undefined;
  }
  return undefined;
}

export async function POST(req: NextRequest) {
  try {
    const { model, messages, systemPrompt, config = {} } = await req.json();

    if (!model || !messages) {
      return NextResponse.json({ error: 'Missing required fields: model, messages' }, { status: 400 });
    }

    // Get configuration
    const modelName = getModelName(model);
    const endpoint = getEndpoint(model);
    const apiKey = getApiKey(model);

    // Validate API key for OpenAI models
    if ((model === 'gpt-4o' || model === 'gpt-5') && !apiKey) {
      return NextResponse.json(
        { error: 'Missing OPENAI_API_KEY. Set it in your .env.local file.' },
        { status: 500 }
      );
    }

    // Apply server-side rate limiting for OpenAI models
    if (model === 'gpt-4o' || model === 'gpt-5') {
      await ServerRateLimit.enforceRateLimit();
    }

    // Prepare messages
    const baseMessages = Array.isArray(messages) ? messages : [];
    const finalMessages = systemPrompt ? 
      [{ role: 'system', content: systemPrompt }, ...baseMessages] : 
      baseMessages;

    const requestBody = buildRequestBody(model, modelName, finalMessages, config);

    console.log(`[AI API] Making request to: ${endpoint} for model: ${model}`);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const start = Date.now();
    let responseJson: any;
    let errorObj: any;
    let wasRateLimited = false;

    try {
      console.log(`[AI API] Fetching URL: ${endpoint}`);
      const upstreamRes = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody)
      });

      const responseText = await upstreamRes.text();
      
      if (!upstreamRes.ok) {
        wasRateLimited = upstreamRes.status === 429;
        throw new Error(`HTTP ${upstreamRes.status}: ${responseText}`);
      }

      responseJson = JSON.parse(responseText);
      console.log(`[AI API] Success for ${model} (${Date.now() - start}ms)`);

    } catch (error) {
      errorObj = error;
      console.error(`[AI API] Error for ${model}:`, error);
      throw error;
      
    } finally {
      // Always finish rate limiting tracking
      if (model === 'gpt-4o' || model === 'gpt-5') {
        ServerRateLimit.finishRequest(wasRateLimited);
      }
    }

    return NextResponse.json(responseJson);

  } catch (error) {
    console.error('[AI API] Request failed:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const isRateLimit = errorMessage.includes('429') || errorMessage.includes('rate limit');
    
    return NextResponse.json(
      { 
        error: errorMessage,
        type: isRateLimit ? 'rate_limit' : 'api_error'
      }, 
      { status: isRateLimit ? 429 : 500 }
    );
  }
}
