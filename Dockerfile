FROM node:22-alpine
WORKDIR /game
COPY package.json ./
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund
COPY server.mjs voice32.mjs net19.mjs net19lan.mjs ./
COPY public ./public
USER node
ENV HOST=0.0.0.0 PORT=1999 GAME_MODE=online NODE_ENV=production
EXPOSE 1999
HEALTHCHECK --interval=30s --timeout=5s CMD ["node","-e","fetch('http://127.0.0.1:1999/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server.mjs"]
