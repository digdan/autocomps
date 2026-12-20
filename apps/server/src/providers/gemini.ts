import { extractJson, type ModelOption, type WebSource } from '@autocomps/core';
import { FileState, GoogleGenAI, type GenerateContentResponse, type Part } from '@google/genai';

import { ProviderError, type AiProvider, type JsonRequest, type JsonResponse, type MediaInput } from './types';

export interface GeminiOptions {
  apiKey: string;
  /** Comma-separated model ids; the first is the default. */
  models?: string;
}

const MODEL_LABELS: Record<string, string> = {
  'gemini-3.5-flash': 'Gemini 3.5 Flash (fast)',
  'gemini-3.1-pro-preview': 'Gemini 3.1 Pro (thorough)',
  'gemini-3-flash-preview': 'Gemini 3 Flash',
  'gemini-2.5-pro': 'Gemini 2.5 Pro',
  'gemini-2.5-flash': 'Gemini 2.5 Flash',
};

export const DEFAULT_GEMINI_MODELS = 'gemini-3.5-flash,gemini-3.1-pro-preview';

/** Photos above this total go through the Files API instead of inline. */
const INLINE_LIMIT_BYTES = 15 * 1024 * 1024;
const FILE_POLL_MS = 1500;
const FILE_TIMEOUT_MS = 120_000;

export class GeminiProvider implements AiProvider {
  readonly id = 'gemini';
  readonly models: ModelOption[];
  private readonly ai: GoogleGenAI;

  constructor(options: GeminiOptions) {
    this.ai = new GoogleGenAI({ apiKey: options.apiKey });
    const ids = (options.models || DEFAULT_GEMINI_MODELS)
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    this.models = ids.map((id, i) => ({ id, provider: this.id, label: MODEL_LABELS[id] ?? id, default: i === 0 }));
  }

  async generateJson(req: JsonRequest): Promise<JsonResponse> {
    const mediaParts = await this.toParts(req.media);
    const contents = [{ role: 'user', parts: [{ text: req.prompt }, ...mediaParts] }];
    const tools = req.webSearch ? [{ googleSearch: {} }] : undefined;

    let response: GenerateContentResponse;
    try {
      response = await this.ai.models.generateContent({
        model: req.model,
        contents,
        config: { tools, responseMimeType: 'application/json', responseJsonSchema: req.schema },
      });
    } catch (err) {
      // Older models refuse search + structured output together. The prompt
      // already asks for JSON only, so retry with search and parse the text.
      if (!tools || !isUnsupportedComboError(err)) throw toProviderError(err);
      try {
        response = await this.ai.models.generateContent({ model: req.model, contents, config: { tools } });
      } catch (retryErr) {
        throw toProviderError(retryErr);
      }
    }

    const text = response.text;
    if (!text) {
      const reason = response.candidates?.[0]?.finishReason ?? response.promptFeedback?.blockReason;
      throw new ProviderError(`Gemini returned no answer${reason ? ` (${reason})` : ''}.`);
    }
    let json: unknown;
    try {
      json = extractJson(text);
    } catch {
      throw new ProviderError('Gemini returned an answer that was not valid JSON.');
    }
    return { json, sources: groundingSources(response) };
  }

  private async toParts(media: MediaInput[]): Promise<Part[]> {
    let inlineBytes = 0;
    const parts: Part[] = [];
    for (const m of media) {
      if (m.kind === 'image' && inlineBytes + m.data.byteLength <= INLINE_LIMIT_BYTES) {
        inlineBytes += m.data.byteLength;
        parts.push({ inlineData: { mimeType: m.mimeType, data: Buffer.from(m.data).toString('base64') } });
      } else {
        parts.push(await this.uploadFile(m));
      }
    }
    return parts;
  }

  /** Videos (and oversized photo sets) go through the Files API. */
  private async uploadFile(m: MediaInput): Promise<Part> {
    let file = await this.ai.files.upload({
      file: new Blob([Buffer.from(m.data)], { type: m.mimeType }),
      config: { mimeType: m.mimeType, displayName: m.filename },
    });
    const started = Date.now();
    while (file.state === FileState.PROCESSING) {
      if (Date.now() - started > FILE_TIMEOUT_MS) throw new ProviderError('Gemini took too long to process the video.', 504);
      await new Promise((r) => setTimeout(r, FILE_POLL_MS));
      file = await this.ai.files.get({ name: file.name! });
    }
    if (file.state === FileState.FAILED || !file.uri) throw new ProviderError(`Gemini could not process ${m.filename}.`);
    return { fileData: { fileUri: file.uri, mimeType: file.mimeType ?? m.mimeType } };
  }
}

export function groundingSources(response: GenerateContentResponse): WebSource[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seen = new Set<string>();
  const sources: WebSource[] = [];
  for (const chunk of chunks) {
    const url = chunk.web?.uri;
    if (!url || seen.has(url)) continue;
    seen.add(url);
    sources.push({ url, title: chunk.web?.title || new URL(url).hostname });
  }
  return sources;
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function isUnsupportedComboError(err: unknown): boolean {
  const msg = errorText(err).toLowerCase();
  return (
    msg.includes('400') &&
    (msg.includes('tool') || msg.includes('response_mime_type') || msg.includes('responsemimetype') || msg.includes('json'))
  );
}

function toProviderError(err: unknown): ProviderError {
  if (err instanceof ProviderError) return err;
  const msg = errorText(err);
  if (/\b429\b|quota|rate/i.test(msg)) return new ProviderError('Gemini rate limit hit. Try again in a minute.', 429);
  if (/\b(401|403)\b|api key/i.test(msg)) return new ProviderError('The server\'s Gemini API key was rejected.', 502);
  return new ProviderError(`Gemini request failed: ${msg.slice(0, 300)}`);
}
