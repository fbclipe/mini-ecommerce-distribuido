FROM node:20-alpine
WORKDIR /app
COPY shared/package.json ./shared/
RUN npm install --prefix shared --production
COPY shared ./shared
COPY users/package.json ./users/
RUN npm install --prefix users --production
COPY users ./users
WORKDIR /app/users
EXPOSE 5001
CMD ["node", "src/index.js"]
