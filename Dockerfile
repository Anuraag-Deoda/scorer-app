FROM oven/bun:1
WORKDIR /app

# Copy package.json and bun.lock to leverage Docker's layer caching.
COPY package.json bun.lock ./

RUN bun install --frozen-lockfile

COPY . .

RUN bunx prisma generate
RUN bunx prisma db push

EXPOSE 3050

CMD ["bunx", "next", "dev", "--turbopack", "-p", "3050", "-H", "0.0.0.0"]