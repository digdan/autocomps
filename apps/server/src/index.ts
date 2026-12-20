import { serve } from '@hono/node-server';

import { createApp } from './app';
import { ProviderRegistry, createProviders } from './providers';

const registry = new ProviderRegistry(createProviders(process.env));
const app = createApp({ registry, accessToken: process.env.APP_ACCESS_TOKEN || undefined });
const port = Number(process.env.PORT) || 8787;

serve({ fetch: app.fetch, port, hostname: '0.0.0.0' }, (info) => {
  const models = registry.listModels().map((m) => `${m.id}${m.default ? ' (default)' : ''}`);
  console.log(`AutoComps API on http://localhost:${info.port}  models: ${models.join(', ')}`);
});
