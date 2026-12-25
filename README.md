# Edcounsellor

Next.js education counselling app using MongoDB, WorkOS AuthKit, and OpenAI. Node.js 22.11 or later is required.

## Setup

1. Copy `.env.example` to `.env`, preserving your existing credentials.
2. Set `DATABASE_URL` to your MongoDB database, and fill in `OPENAI_API_KEY`, `WORKOS_CLIENT_ID`, and `WORKOS_API_KEY`.
3. Set `WORKOS_COOKIE_PASSWORD` to a random secret of at least 32 characters. Generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and save it only in `.env`.
4. Set `NEXT_PUBLIC_WORKOS_REDIRECT_URI` to `http://localhost:3000/callback` for local development.
5. In your WorkOS application dashboard, configure the redirect URI as `http://localhost:3000/callback`, the initiate login URI as `http://localhost:3000/sign-in`, and an allowed sign-out URI as `http://localhost:3000/sign-in`. Use your deployed origin for these URLs in production.
6. Run `npm install`, then `npm run db:setup` once to create application database indexes.
7. Run `npm run dev` and open http://localhost:3000.

The development command starts Next.js directly. Start MongoDB separately or use Atlas. Keep all real API keys and cookie secrets in `.env`; `.env.example` contains placeholders only.

## Providers

Third-party service configuration lives in `src/providers`:

- `mongodb.js`: shared MongoDB client, IDs, serialization, and chat database indexes.
- `workos.js`: WorkOS sessions, hosted sign-in, callback, and sign-out.
- `workos-middleware.js`: WorkOS session refresh middleware.
- `workos-user.js`: maps WorkOS user profiles to the application's user shape.
- `openai.js`: OpenAI model listing, streaming, and text generation.

WorkOS manages users and authentication sessions. MongoDB stores chat data. New chats use the authenticated WorkOS user ID for ownership; old authentication sessions are not reused, and linking previous accounts to WorkOS requires an explicit data migration.

Chat persistence lives in `src/modules/chat/data`. `OPENAI_MODEL` defaults to `gpt-4o-mini`; API usage is billed by OpenAI.

## Checks

Run `npm test`, `npm run lint`, and `npm run build`.
