FROM node:24-alpine
WORKDIR /app
COPY www/ ./www/
COPY package.json server.js ./
RUN mkdir /data && chown node:node /data
USER node
ENV DB=/data/orbit.sqlite PORT=3080
EXPOSE 3080
CMD ["node", "server.js"]
