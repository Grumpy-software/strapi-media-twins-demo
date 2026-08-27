FROM node:20-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Admin URLs are compiled at build time. Dokploy should pass this as a build arg.
ARG PUBLIC_URL=https://strapi.grumpysoftware.com
ENV PUBLIC_URL=${PUBLIC_URL}

RUN npm run build

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=1337
ENV IS_PROXIED=true

EXPOSE 1337
CMD ["npm", "start"]
