FROM node:24-alpine AS build
WORKDIR /app
COPY client/package*.json client/
RUN npm --prefix client ci
# Rules shared by the page and the server, such as the contact form's checks.
COPY shared shared
COPY client client
RUN npm --prefix client run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY server/package*.json server/
RUN npm --prefix server ci --omit=dev
COPY server server
COPY shared shared
RUN npm --prefix server run generate
COPY data/courses.json data/
# The cleaned Padlet reviews and their course map, for db:import-padlet (#8).
COPY data/padlet-clean/reviews.csv data/padlet-clean/course-map.json data/padlet-clean/
COPY --from=build /app/client/dist client/dist
COPY documents documents
EXPOSE 3000
# Apply any new database migrations, then start.
CMD ["sh", "-c", "cd server && npm run migrate && exec node src/index.js"]
