# Back-endaren irudia (A aukera: front-enda ere barruan doa, Expressek zerbitzatzen du).
# Eraikitzeko testuingurua proiektuaren erroa da (ikus docker-compose.yml).
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

# Lehenik menpekotasunak soilik: package*.json aldatzen ez bada, Dockerrek geruza hau berrerabiltzen du
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Aplikazioa: back-enda (irudiak barne) eta front-enda.
# node erabiltzailearen jabetzan, irudien bolumenean idatzi ahal izateko (5. milestonea).
COPY --chown=node:node backend ./backend
COPY --chown=node:node frontend ./frontend

USER node
EXPOSE 3000

CMD ["node", "backend/src/server.js"]
