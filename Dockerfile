# AutoComps API server. Build from the repo root: docker build -t autocomps-api .
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/server/package.json apps/server/
COPY apps/mobile/package.json apps/mobile/
RUN npm ci --workspace @autocomps/server --include-workspace-root=false --omit=dev
COPY packages/core packages/core
COPY apps/server apps/server
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
CMD ["npm", "start", "-w", "@autocomps/server"]
