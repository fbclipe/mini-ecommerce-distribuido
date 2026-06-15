FROM node:20-alpine
WORKDIR /app
COPY shared/package.json ./shared/
RUN npm install --prefix shared --production
COPY shared ./shared
COPY products/package.json ./products/
RUN npm install --prefix products --production
COPY products ./products
WORKDIR /app/products
EXPOSE 5002 5012
CMD ["node", "src/index.js"]
