FROM node:24-bookworm-slim
WORKDIR /workspace
COPY package.json package-lock.json ./
RUN npm ci
COPY --chown=node:node . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN chown node:node /workspace
USER node
RUN mkdir -p .data && ERP_API_URL=http://api:4000 npm run build
