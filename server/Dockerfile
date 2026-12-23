# À construire depuis la racine du projet : docker build -f server/Dockerfile -t fourneau-duels .
FROM node:22-alpine
ENV NODE_ENV=production HOTE=0.0.0.0 PORT=8790
WORKDIR /jeu/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server/source ./source
# Les fichiers partagés sont des modules ES, comme dans le projet.
RUN echo '{"type":"module"}' > ../package.json
COPY src/core/duel.ts ../src/core/duel.ts
COPY src/net/verify.ts ../src/net/verify.ts
USER node
EXPOSE 8790
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- "http://127.0.0.1:$PORT/sante" || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "--experimental-strip-types", "source/index.ts"]
