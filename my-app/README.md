# CSEvent

SvelteKit site and API for KMITL Computer Science short courses, deployed on Vercel.

- **Pages** are in `src/routes`.
- **API** is an [Elysia](https://elysiajs.com) app in `src/lib/server/api`, served under `/api` by
  `src/routes/api/[...path]/+server.ts`.
- **Database** is Neon Postgres. The Drizzle schema is `src/lib/server/db/schema.ts`; migrations are
  in `drizzle/`.
- **Course posters** are in `static/courses`. A course's `course_img` can be a path there, such as
  `/courses/36.webp`, or a full URL.
- **Certificate files** (PDFs and template images) are in Supabase Storage.

## Development

```bash
cp .env.example .env.local   # then fill it in
pnpm install
pnpm dev
```

## Database

After editing the schema, generate a migration and apply it. Commands read `DATABASE_URL` from
`.env.local` unless it is already set in the shell.

```bash
pnpm db:generate
pnpm db:migrate
```

## Admin accounts

Passwords are stored hashed, so accounts are added with a script rather than by editing the table.
Running it for an existing username resets that password. The role is `admin` (default) or `staff`.

```bash
pnpm admin:create <username> [admin|staff]
```
