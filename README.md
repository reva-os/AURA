# AURA

AURA is a local-first adaptive-learning MVP for learners aged 16 and above. It generates structured private courses with a real OpenAI-compatible provider, prepares lessons on demand, adapts quiz difficulty from mastery evidence, and provides a lesson-grounded tutor with internal citations.

## Local demo

Requirements: Node.js 22+, pnpm 11.12.0, and Docker with Docker Compose v2.

For complete, beginner-friendly prerequisite and installation instructions for Windows and Linux, read [AURA local installation prerequisites](PREREQUISITES.md).

1. Copy `.env.example` to `.env` and configure `AI_BASE_URL`, `AI_API_KEY`, all five chat model names, and `EMBEDDING_MODEL`. The provider must expose OpenAI-compatible `/v1/chat/completions` and `/v1/embeddings` endpoints.
2. Start PostgreSQL/pgvector and Redis: `docker compose up -d`.
3. Install and prepare data:

   ```bash
   pnpm install --frozen-lockfile
   pnpm db:generate
   pnpm build
   pnpm --filter @aura/db migrate:deploy
   pnpm db:seed
   ```

4. Start the web, API, and worker: `pnpm dev`.
5. Open `http://localhost:3000`. API documentation is at `http://localhost:4000/documentation`; health and readiness are at `/api/v1/health` and `/api/v1/ready`.

Seeded accounts are `learner@aura.local` and `admin@aura.local`; both use `DEMO_PASSWORD`. The documented local-only default is `AuraDemo!2026`. Seeding refuses that default under `NODE_ENV=production`.

The seeded Python course is a reliable offline demonstration of lesson, quiz, mastery, tutor history, and analytics. Fresh generation never silently substitutes synthetic content: provider failures remain visible and retryable.

## Provider configuration

`AI_PROVIDER` is fixed to `openai-compatible` at runtime. Model routing is independent through `AI_MODEL_COURSE`, `AI_MODEL_LESSON`, `AI_MODEL_QUIZ`, `AI_MODEL_TUTOR`, `AI_MODEL_SAFETY`, and `EMBEDDING_MODEL`. Runtime startup fails clearly when any provider credential or model is absent.

The opt-in provider smoke suite makes live calls and prints token and latency metrics:

```bash
pnpm test:ai:live
```

Tests and CI may use deterministic provider doubles; development and production runtime paths do not.

## Safety, privacy, and limits

AURA permits general academic, technical, creative, and professional learning. It blocks personalized medical, legal, financial, dangerous, and explicitly harmful instruction. High-stakes topics are available only as visibly limited general education. Generation uses deterministic input checks, prompt-level rules, model safety classification, and output validation; ambiguous failures fail closed.

Raw prompts and responses are not stored by default. Telemetry stores prompt-template versions, redacted summaries, provider/model identifiers, token counts, latency, cost estimates, validation outcomes, and response references. `AI_LOG_RAW_PAYLOADS` is development-only and must remain off unless explicitly needed; secrets and personal data still require redaction.

Defaults are 10 courses per user per day, 30 lesson/quiz generations per day, 60 tutor messages per hour, and 120 general requests per minute. All are configurable in `.env`; administrators inspect limits but do not bypass them.

Courses and tutor sessions use recoverable soft deletion. Full account deletion, public sharing, email verification, and password reset are outside this local MVP. Demo accounts can be restored by reseeding.

## Verification and containers

Run local quality gates with:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Production-shaped images can be built independently:

```bash
docker build -f apps/web/Dockerfile .
docker build -f apps/api/Dockerfile .
docker build -f apps/worker/Dockerfile .
```

`docker-compose.prod.yml` verifies that those images can be assembled into a later deployment. It requires non-default production secrets and real provider values; it does not replace the faster host-app local workflow.

The detailed product and engineering decisions are preserved in [the development plan](docs/AURA_AI_AGENT_DEVELOPMENT_PLAN.md).
