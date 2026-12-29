FROM node:22-alpine

WORKDIR /app

COPY package.json ./

RUN npm install --omit=dev --fetch-retries=5 --fetch-timeout=120000 

COPY app.js ./

EXPOSE 80

CMD ["npm", "start"]
