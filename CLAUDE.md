`# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run setup       # First-time setup: install deps + prisma generate + migrations
npm run dev         # Start dev server with Turbopack (localhost:3000)
npm run build       # Production build
npm run lint        # ESLint
npm run test        # Run all Vitest tests
npm run db:reset    # Reset SQLite database
```

To run a single test file:
```bash
npx vitest run src/lib/__tests__/file-system.test.ts
```~

## Architecture

UIGen is a Next.js 15 app where users describe React components in natural language, Claude AI generates them via streaming, and a live preview renders the result instantly.

### 3-Panel Layout

`src/app/main-content.tsx` hosts the main UI:
- **Left (35%)**: Chat interface (`src/components/chat/`)
- **Right (65%)**: Tabbed view with live Preview and Monaco code editor (`src/components/editor/`, `src/components/preview/`)

### AI Generation Flow

1. User sends message → `POST /api/chat` (`src/app/api/chat/route.ts`)
2. Vercel AI SDK streams Claude Haiku 4.5 responses with two tools:
   - `str_replace_editor`: view/create/edit files in the virtual FS
   - `file_manager`: rename/delete files
3. Tool calls mutate the **virtual file system** (in-memory, no disk writes)
4. `FileSystemProvider` context broadcasts changes → `PreviewFrame` re-renders
5. `PreviewFrame` uses `@babel/standalone` to transpile JSX and renders the component live

### Virtual File System

`src/lib/file-system.ts` — an in-memory tree structure. All generated code lives here, never on disk. Supports `createFile`, `readFile`, `replaceInFile`, `deleteFile`, `rename`, and JSON serialization for DB persistence.

### State Management

Two React contexts (no external state library):
- `FileSystemProvider` (`src/lib/contexts/file-system-context.tsx`) — virtual FS state
- `ChatProvider` (`src/lib/contexts/chat-context.tsx`) — chat messages, wraps Vercel AI SDK's `useChat`

### Authentication & Persistence

- JWT sessions via `jose` + HttpOnly cookies (7-day expiry) — `src/lib/auth.ts`
- Anonymous users can generate but not save; authenticated users persist projects to SQLite via Prisma
- Projects store messages and file data as JSON blobs — `prisma/schema.prisma`
- Server actions in `src/actions/` handle auth (signup/login/logout) and project CRUD

### Key Config

- `ANTHROPIC_API_KEY` in `.env` — if empty, falls back to `MockLanguageModel` for static responses
- `src/lib/provider.ts` — switches between Anthropic and Mock providers
- `src/lib/prompts/generation.tsx` — system prompt instructing Claude to build React + Tailwind components
- Dev server requires `NODE_OPTIONS='--require ./node-compat.cjs'` (Node 25+ Web Storage SSR fix, already in npm scripts)

### UI Components

Shadcn UI (`new-york` style, neutral base) in `src/components/ui/`. Add new Shadcn components with `npx shadcn@latest add <component>`.
