FROM node:24-bookworm-slim
WORKDIR /app
COPY server.mjs admin.mjs admin.js admin.html admin.css ./
RUN mkdir /data && chown node:node /data
USER node
ENV HOST=0.0.0.0 PORT=4000 DATA_DIR=/data
EXPOSE 4000
CMD ["node","server.mjs"]

