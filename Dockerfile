FROM node:24-alpine AS build
WORKDIR /app
COPY client/package*.json client/
RUN npm --prefix client ci
COPY client client
RUN npm --prefix client run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY server/package*.json server/
RUN npm --prefix server ci --omit=dev
COPY server server
RUN npm --prefix server run generate
COPY data/courses.json data/
COPY --from=build /app/client/dist client/dist
EXPOSE 3000
# Apply any new database migrations, then start.
CMD ["sh", "-c", "cd server && npm run migrate && exec node src/index.js"]
