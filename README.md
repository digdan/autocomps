# AutoComps

Snap a photo at a garage sale, thrift store or antique shop and find out in under a minute whether the item is worth flipping: what it is, what it sells for in each condition, your profit after fees and shipping, and how risky the buy is.

- **"+" button** in the lower right of every screen starts a new autocomp: photos, videos, a title, a description and your offer price.
- **Autocomp result**: BUY / MAYBE / PASS verdict, risk level, quick-sale / market / top-dollar prices with net profit and ROI for each, the most you can pay and still hit your target, things to ask the seller, and the sold comps behind it.
- **Learn More**: what drives the price, how to identify the item on the spot, a condition guide, fakes and traps, similar items, and other profitable finds to hunt for in the same category.
- **History**: every autocomp is saved on the phone with its photos.

Android is the beta target; the same code builds for iPhone.

## How it's built

```
apps/mobile    Expo (SDK 58) + Expo Router app for Android and iOS
apps/server    Small Node API (Hono) that holds the AI key and runs autocomps
packages/core  Shared types, the comp prompt, JSON response schema, flip math and verdict logic
```

The app never holds an AI key. It sends photos and details to the server, which asks the model for an identification and sold comps (with Google Search grounding), then computes the profit math and verdict itself so the numbers always add up.

### Swapping the AI model

Providers live in `apps/server/src/providers/`. Each one implements one method, `generateJson({ model, prompt, media, schema, webSearch })`; prompts, schemas and math are shared, so a new provider is one file plus a line in `providers/index.ts`.

- `AI_PROVIDERS=gemini` (default) uses Gemini through `@google/genai`. `GEMINI_MODELS` sets which models the app can pick; the first is the default.
- `AI_PROVIDERS=mock` returns sample data, for working on the app without a key.
- Several providers can run at once (`AI_PROVIDERS=gemini,mock`); the app's Settings screen lists every model the server offers.

## Run it locally

Needs Node 22+.

```sh
npm install

# 1. Server
cp apps/server/.env.example apps/server/.env   # add GEMINI_API_KEY, or set AI_PROVIDERS=mock
npm run server                                  # http://localhost:8787

# 2. App (in another terminal)
cp apps/mobile/.env.example apps/mobile/.env   # point EXPO_PUBLIC_API_URL at the server
npm run mobile                                  # scan the QR code with Expo Go on Android
```

Every native module the app uses ships in Expo Go, so no custom build is needed for development. From the Android emulator the server is `http://10.0.2.2:8787`; from a phone use your computer's LAN IP. The server URL can also be changed in the app under Settings.

## Tests

```sh
npm test          # core flip math + prompt, server API (vitest)
npm run typecheck
npm run lint -w @autocomps/mobile
```

## Android beta

1. Deploy the server somewhere with HTTPS, e.g. Google Cloud Run: `docker build -t autocomps-api .` from the repo root, then set `GEMINI_API_KEY` (and `APP_ACCESS_TOKEN` to keep strangers off your key).
2. Put the server URL in `apps/mobile/eas.json` under `build.beta.env`.
3. `cd apps/mobile && npx eas-cli@latest build --profile beta --platform android` builds an installable APK to share with testers.

iOS uses the same code: `--platform ios` once there is an Apple developer account.
