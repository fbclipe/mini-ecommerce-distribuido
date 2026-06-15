FROM node:20-alpine
WORKDIR /app
COPY shared/package.json ./shared/
RUN npm install --prefix shared --production
COPY shared ./shared
COPY orders/package.json ./orders/
RUN npm install --prefix orders --production
COPY orders ./orders
WORKDIR /app/orders
EXPOSE 5003
CMD ["node", "src/index.js"]
