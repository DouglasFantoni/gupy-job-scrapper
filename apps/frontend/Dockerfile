# Dockerfile para frontend Next.js (desenvolvimento)
# Node 26 LTS. O corepack não vem mais no Node 25+, então o pnpm é instalado via npm.
FROM node:26-slim

RUN npm install -g pnpm@12.30.1

WORKDIR /app

COPY scripts/entrypoint-frontend.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 3000

ENTRYPOINT ["/entrypoint.sh"]
CMD ["pnpm", "run", "dev"]
