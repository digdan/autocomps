import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { logger } from 'hono/logger';

import { CompService, ValidationError, parseItem, parseSettings } from './comps';
import type { ProviderRegistry } from './providers';
import { ProviderError, type MediaInput } from './providers/types';

export interface AppOptions {
  registry: ProviderRegistry;
  /** When set, every /v1 request must send "Authorization: Bearer <token>". */
  accessToken?: string;
  log?: boolean;
}

const MAX_FILES = 10;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_BODY_BYTES = 200 * 1024 * 1024;

export function createApp({ registry, accessToken, log = true }: AppOptions) {
  const service = new CompService(registry);
  const app = new Hono();

  if (log) app.use(logger());

  app.get('/health', (c) => c.json({ ok: true }));

  app.use('/v1/*', async (c, next) => {
    if (accessToken && c.req.header('authorization') !== `Bearer ${accessToken}`) {
      return c.json({ error: 'Missing or wrong access token.' }, 401);
    }
    await next();
  });

  app.get('/v1/models', (c) => c.json({ models: registry.listModels() }));

  /**
   * Multipart form: "payload" is JSON {item, settings, model?}; each "media"
   * part is a photo (image/*) or video (video/*).
   */
  app.post('/v1/comps', bodyLimit({ maxSize: MAX_BODY_BYTES }), async (c) => {
    const body = await c.req.parseBody({ all: true });
    const rawPayload = body.payload;
    if (typeof rawPayload !== 'string') throw new ValidationError('payload is required.');
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawPayload);
    } catch {
      throw new ValidationError('payload must be JSON.');
    }
    const files = ([] as unknown[]).concat(body.media ?? []).filter((f): f is File => f instanceof File);
    if (files.length > MAX_FILES) throw new ValidationError(`Attach at most ${MAX_FILES} photos and videos.`);

    const media: MediaInput[] = [];
    for (const file of files) {
      const kind = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : null;
      if (!kind) throw new ValidationError(`${file.name} is not a photo or video.`);
      const limit = kind === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
      if (file.size > limit) throw new ValidationError(`${file.name} is too large.`);
      media.push({ kind, mimeType: file.type, filename: file.name || kind, data: new Uint8Array(await file.arrayBuffer()) });
    }

    const result = await service.runComp({
      item: parseItem(payload.item),
      settings: parseSettings(payload.settings),
      media,
      model: typeof payload.model === 'string' ? payload.model : undefined,
    });
    return c.json(result);
  });

  /** JSON {item, comp, model?}: comp is the earlier result's "response". */
  app.post('/v1/learn-more', bodyLimit({ maxSize: 1024 * 1024 }), async (c) => {
    const payload = (await c.req.json().catch(() => {
      throw new ValidationError('Body must be JSON.');
    })) as Record<string, unknown> | null;
    if (!payload || typeof payload.comp !== 'object') throw new ValidationError('comp is required.');
    const result = await service.learnMore({
      item: parseItem(payload.item),
      comp: payload.comp,
      model: typeof payload.model === 'string' ? payload.model : undefined,
    });
    return c.json(result);
  });

  app.onError((err, c) => {
    if (err instanceof ValidationError) return c.json({ error: err.message }, 400);
    if (err instanceof ProviderError) return c.json({ error: err.message }, err.status as 429 | 502 | 504);
    console.error(err);
    return c.json({ error: 'Something went wrong on the server.' }, 500);
  });

  return app;
}
