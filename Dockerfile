FROM node:24-alpine AS build
WORKDIR /app
# npm workspaces: one lockfile in the root, and every workspace's package.json.
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
COPY shared/package.json shared/
COPY .husky/install.mjs .husky/
RUN npm ci --workspace client
# Rules shared by the page and the server, such as the contact form's checks.
COPY shared shared
# The class timetable, built into the page.
COPY data/timetable-2569-2.json data/
COPY client client
RUN npm --workspace client run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
COPY shared/package.json shared/
COPY .husky/install.mjs .husky/
RUN npm ci --workspace server --omit=dev
COPY server server
COPY shared shared
RUN npm --workspace server run generate
COPY data/courses.json data/
# The cleaned Padlet reviews and their course map, for db:import-padlet (#8).
COPY data/padlet-clean/reviews.csv data/padlet-clean/course-map.json data/padlet-clean/
COPY --from=build /app/client/dist client/dist
COPY documents documents
EXPOSE 3000
# Apply any new database migrations, then start.
CMD ["sh", "-c", "cd server && npm run migrate && exec node src/index.js"]
