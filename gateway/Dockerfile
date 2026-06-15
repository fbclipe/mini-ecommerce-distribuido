FROM node:20-alpine
WORKDIR /app
COPY shared/package.json ./shared/
RUN npm install --prefix shared --production
COPY shared ./shared
COPY gateway/package.json ./gateway/
RUN npm install --prefix gateway --production
COPY gateway ./gateway
WORKDIR /app/gateway
EXPOSE 8080
CMD ["node", "src/index.js"]
