# AURA AI Agent Development Plan

## 1. Purpose

This document is the full implementation plan for building AURA, an AI-powered adaptive learning system. It is written so it can be handed to an AI coding agent as the primary project brief.

AURA should be built as a practical MVP first: a responsive web application where a learner can select a learning goal, generate a structured course, study lessons, take smart quizzes, receive adaptive recommendations, chat with a contextual AI tutor, and view progress analytics.

The plan is based on the source project document `AURA_Project_Plan.docx` and assumes the current repository is a greenfield project with only a basic README and license.

## 2. AI Agent Operating Instructions

Give these instructions to the AI agent before development begins.

```text
You are building AURA, an AI-powered adaptive learning system.

Follow docs/AURA_AI_AGENT_DEVELOPMENT_PLAN.md as the source of truth.

Work incrementally. Before coding, inspect the repository. Create a clean full-stack MVP using the recommended architecture unless the existing repository already contains a different stack. Do not skip tests, migrations, validation, or documentation. Build one vertical slice at a time and keep the app runnable after each milestone.

Core MVP loop:
1. Learner signs in.
2. Learner chooses a goal or topic.
3. System generates a structured course outline.
4. Learner opens a generated lesson.
5. Learner asks a contextual tutor question.
6. Learner takes a generated quiz.
7. System scores the quiz, gives feedback, updates mastery, and recommends the next step.
8. Learner sees progress analytics.

Do not build native mobile, voice tutoring, proctored exams, complex instructor workflows, or deep reinforcement learning in the MVP. Keep the MVP focused, reliable, and demonstrable.

At the end of each milestone, provide:
- Files changed
- Commands run
- Tests passed or failed
- Known limitations
- Next recommended milestone
```

## 3. Product Vision

AURA is an AI-native adaptive learning layer. The intelligence sits inside the learning loop rather than being added as a simple chatbot.

The system should:

- Generate structured courses from learner goals.
- Convert each course into modules, lessons, topics, quizzes, hints, and feedback.
- Track learner mastery by topic.
- Adapt lesson and quiz difficulty using transparent rules.
- Provide a contextual tutor that can answer doubts using the current lesson, course history, and learner profile.
- Provide analytics for progress, weak areas, completion, quiz attempts, AI generation quality, cost, and latency.

## 4. MVP Outcome

The MVP is successful when a demo user can complete this flow:

1. Register or sign in.
2. Create a learner profile.
3. Select a target subject, such as Python basics or Biology cell structure.
4. Generate a course outline.
5. Open the first generated lesson.
6. Ask a contextual tutor question about the lesson.
7. Generate and complete a quiz.
8. Receive immediate scoring and explanation.
9. See progress, weak topics, mastery trend, and recommended next action.
10. Open a lightweight admin analytics view showing course usage, quiz attempts, AI call telemetry, and learner progress.

## 5. MVP Scope

### Included

- Responsive web app.
- Email/password authentication for MVP.
- Learner profile and onboarding.
- Course goal input and course generation.
- Lesson generation and lesson player.
- Smart quiz generation.
- Quiz attempt scoring and feedback.
- Basic adaptive difficulty engine.
- Contextual text chat tutor.
- Progress dashboard.
- Basic admin analytics.
- PostgreSQL persistence for the MVP.
- Vector retrieval for lesson/tutor context.
- Prompt templates with JSON output contracts.
- AI output validation and safety checks.
- Background jobs for slow AI generation.
- Cost, latency, prompt version, and token telemetry.
- Seed demo data.
- Unit, API, AI contract, and end-to-end tests.
- Docker Compose local development.
- Deployment-ready environment configuration.

### Excluded From MVP

- Native mobile apps.
- Offline mode.
- Voice tutor.
- Speech-to-text or text-to-speech.
- Multilingual voice.
- Parent console.
- Full instructor dashboard.
- Proctored exams.
- Enterprise SSO.
- Full BI/data warehouse.
- Reinforcement learning personalization.
- Complex curriculum import.
- Human content review workflow beyond basic admin visibility.

## 6. Recommended Technology Stack

Use TypeScript across the main product for faster iteration and shared types.

### Monorepo

- Package manager: `pnpm`
- Monorepo tool: Turborepo or plain pnpm workspaces
- Language: TypeScript
- Formatting: Prettier
- Linting: ESLint
- Shared schemas: Zod

### Apps

- `apps/web`: Next.js web application
- `apps/api`: Node.js API service using NestJS, Fastify, or Express with a clear service structure
- `apps/worker`: Background worker for course, lesson, quiz, embedding, and telemetry jobs

### Packages

- `packages/shared`: Shared TypeScript types, Zod schemas, constants
- `packages/ai`: LLM provider adapter, prompt templates, validators, AI contracts
- `packages/db`: Prisma schema, migrations, seed scripts
- `packages/config`: Environment validation
- `packages/testing`: Test fixtures and mock AI provider helpers

### Data

- PostgreSQL for primary relational data.
- PostgreSQL `pgvector` extension for MVP embeddings.
- Redis for queues, rate limiting, and cache.
- Use graph-style relational tables for topic relationships in MVP.
- Defer Neo4j or a dedicated graph database until the graph becomes too complex for PostgreSQL.

### Database Alternatives

PostgreSQL is the selected MVP database because AURA has many relational workflows: users, courses, modules, lessons, quiz attempts, answers, mastery scores, prompt versions, AI jobs, and telemetry all need reliable joins, constraints, transactions, and reporting. PostgreSQL also supports JSONB for flexible generated content and `pgvector` for MVP retrieval, so one database can cover most early product needs.

MongoDB is not selected for the MVP. It can be reconsidered later if the team wants a document-first model for generated courses and lessons. It is a good fit for flexible lesson JSON, generated content versions, chat transcripts, and rapid schema iteration, but it requires more application-level care around joins, reporting, and multi-document consistency.

Final MVP decision:

- Use PostgreSQL + JSONB + pgvector.
- Use Redis separately for queues, rate limiting, and cache.
- Do not introduce MongoDB, Neo4j, or a dedicated vector database during the MVP unless PostgreSQL becomes a proven blocker.

Future alternatives:

- Hybrid option: PostgreSQL for auth, quiz attempts, mastery, jobs, and analytics; MongoDB for generated lesson/course documents and tutor transcripts.
- Later scale option: PostgreSQL plus a dedicated vector DB or graph DB when retrieval or topic graph complexity outgrows the MVP setup.

| Option | Best For | Tradeoffs | AURA Recommendation |
|---|---|---|---|
| PostgreSQL + JSONB + pgvector | Relational product data, analytics, transactions, MVP vector search | Less document-native than MongoDB | Recommended MVP default |
| MongoDB Atlas + Atlas Vector Search | Flexible generated content, nested lesson documents, chat transcripts | More care needed for joins, reporting, and consistency | Not selected for MVP; reconsider later only if needed |
| PostgreSQL + MongoDB hybrid | Strong relational core plus flexible content storage | More infrastructure and synchronization complexity | Useful after MVP if content grows complex |
| MySQL | Standard relational app data | No native equivalent to PostgreSQL JSONB/pgvector strength for this use case | Possible, but not preferred |
| DynamoDB | Serverless high-scale key-value access | Harder ad hoc queries and relational reporting | Not recommended for MVP |
| Neo4j | Deep prerequisite/topic graph traversal | Extra database to operate | Defer until graph complexity demands it |
| Qdrant, Pinecone, Weaviate, or Milvus | Dedicated semantic retrieval at scale | Additional service and cost | Defer unless pgvector/Atlas Search is insufficient |

### AI

- Provider interface that can support OpenAI, AWS Bedrock, Azure OpenAI, or a local model.
- Default implementation should be selected through environment variables.
- Do not hardcode provider-specific logic into product services.
- Validate every AI response with Zod before storing it.
- Store prompt versions, model/provider identifiers, input/output token counts, cost estimate, latency, retry count, and validation status.

### Testing

- Unit tests: Vitest or Jest.
- API tests: Supertest or equivalent.
- E2E tests: Playwright.
- AI contract tests: mocked LLM outputs, schema validation, safety validation, retry behavior.
- Load smoke tests: simple generation and quiz flows.

### Deployment

- MVP local: Docker Compose.
- Production candidate: containerized web, API, worker, PostgreSQL, Redis.
- Hosting options: Render, Fly.io, Railway, AWS ECS, or similar.
- Store secrets in platform secret manager.
- Separate environments: local, staging, production.

## 7. Repository Structure

Create this structure unless the repository already has a strong alternative.

```text
AURA/
  apps/
    web/
      src/
        app/
        components/
        features/
        lib/
        styles/
        tests/
    api/
      src/
        main.ts
        modules/
          auth/
          users/
          courses/
          lessons/
          quizzes/
          tutor/
          progress/
          analytics/
          admin/
          jobs/
        common/
        tests/
    worker/
      src/
        main.ts
        processors/
        queues/
        tests/
  packages/
    ai/
      src/
        providers/
        prompts/
        schemas/
        validators/
        retrieval/
        telemetry/
    config/
      src/
    db/
      prisma/
        schema.prisma
        migrations/
        seed.ts
      src/
    shared/
      src/
        contracts/
        enums/
        types/
    testing/
      src/
  docs/
    AURA_AI_AGENT_DEVELOPMENT_PLAN.md
    API.md
    AI_CONTRACTS.md
    DEPLOYMENT.md
  docker-compose.yml
  package.json
  pnpm-workspace.yaml
  turbo.json
  .env.example
  README.md
```

## 8. System Architecture

### High-Level Architecture

```text
Learner/Admin Browser
        |
        v
Next.js Web App
        |
        v
API Service
        |
        +--> Auth Service
        +--> Course Service
        +--> Lesson Service
        +--> Quiz Service
        +--> Tutor Service
        +--> Progress Service
        +--> Analytics Service
        +--> Job Orchestrator
        |
        +--> PostgreSQL + pgvector
        +--> Redis Queue
        +--> LLM Provider Adapter
                 |
                 +--> OpenAI / Bedrock / Azure / Local Model

Worker Service
        |
        +--> Course generation jobs
        +--> Lesson generation jobs
        +--> Quiz generation jobs
        +--> Embedding jobs
        +--> AI validation jobs
```

### Architectural Principles

- Keep product services independent from specific LLM providers.
- Treat AI outputs as untrusted until validated.
- Use asynchronous jobs for slow generation.
- Store generated content with versioning.
- Store prompt versions for reproducibility.
- Use transparent adaptation rules before advanced ML.
- Keep all MVP features tied to the core learning loop.
- Prefer reliable, inspectable systems over impressive but unstable AI behavior.

## 9. Core User Roles

### Learner

Can:

- Sign up and sign in.
- Create a learning profile.
- Select or enter a learning goal.
- Generate and start a course.
- Read lessons.
- Ask tutor questions.
- Take quizzes.
- View progress and recommendations.

### Admin

Can:

- View users, courses, generation jobs, quiz attempts, and telemetry.
- See AI validation failures.
- Review generated course content.
- View basic platform analytics.
- Manage prompt template status in a basic way.

### System Operator

Can:

- Configure providers, model routing, rate limits, and environment variables.
- Inspect logs, failures, and cost metrics.

## 10. Main Product Flows

### Flow 1: Learner Onboarding

1. Learner creates an account.
2. Learner enters name, level, learning goal, preferred pace, and optional baseline knowledge.
3. System creates a learner profile.
4. System recommends starting topics or lets the learner enter a custom topic.

Acceptance criteria:

- New learner can register and sign in.
- Learner profile is persisted.
- Onboarding is resumable if the learner leaves before finishing.
- Invalid inputs show useful validation messages.

### Flow 2: Course Generation

1. Learner enters a topic or goal.
2. API creates a course generation job.
3. Worker calls AI course generator.
4. Validator checks JSON structure, safety, topic coherence, and length.
5. Valid course outline is stored.
6. Learner sees modules, lessons, estimated duration, and difficulty.

Acceptance criteria:

- Course generation runs asynchronously.
- Learner can see generation status.
- Invalid AI output is retried with a repair prompt.
- Failed generation shows a graceful error.
- Stored course has modules, lessons, topics, and prerequisites.

### Flow 3: Lesson Delivery

1. Learner opens a course module.
2. If lesson content does not exist, system generates it.
3. Lesson renders sections, examples, key terms, summary, and checkpoint questions.
4. Learner can mark lesson progress.
5. Embeddings are stored for tutor retrieval.

Acceptance criteria:

- Lesson page loads generated content.
- Lesson content is structured and readable.
- Lesson status updates from not started to in progress to completed.
- First lesson generation works within the defined target or shows queued status.

### Flow 4: Smart Quiz

1. Learner starts quiz for a lesson or topic.
2. System generates questions matched to lesson content and current difficulty.
3. Learner submits answers.
4. System scores objective answers and uses an AI-assisted rubric only when needed for short answers.
5. Learner receives feedback and explanations.
6. Mastery scores update.

Acceptance criteria:

- Quiz contains valid questions and answer keys.
- Quiz submission creates an attempt record.
- Score and feedback are shown immediately for MCQ.
- Mastery updates after submission.
- Difficulty recommendation changes based on performance.

### Flow 5: Contextual Tutor

1. Learner opens tutor in a lesson or course.
2. Learner asks a question.
3. Tutor retrieves relevant lesson/course context and learner mastery summary.
4. Tutor answers with explanation, example, and optional next step.
5. Conversation is saved.

Acceptance criteria:

- Tutor responses are grounded in current lesson/course context.
- Tutor refuses unsafe or unrelated requests when needed.
- Tutor can explain quiz feedback without revealing hidden answer keys before submission.
- Tutor messages stream or return with acceptable latency.

### Flow 6: Progress Dashboard

1. Learner opens dashboard.
2. System shows course progress, lesson completion, quiz scores, weak topics, mastery trend, and next recommendation.
3. Learner can continue the recommended lesson or review weak topics.

Acceptance criteria:

- Dashboard reflects real quiz and lesson data.
- Weak topics are derived from mastery scores.
- Recommended next action is explainable.

### Flow 7: Admin Analytics

1. Admin signs in.
2. Admin views platform summary: users, courses, lessons, quiz attempts, generation success rate, failed jobs, average latency, and token/cost telemetry.
3. Admin can inspect recent AI generation outputs and validation failures.

Acceptance criteria:

- Admin-only routes are protected.
- Analytics use real stored data.
- AI telemetry is filterable by feature and provider.

## 11. Data Model

Implement the entities below with Prisma and PostgreSQL tables. Use JSONB columns for flexible generated course, lesson, quiz, and telemetry payloads where appropriate, but keep core relationships, ownership, attempts, mastery, jobs, and audit records relational.

### Identity and Access

| Entity | Key Fields | Notes |
|---|---|---|
| User | id, email, passwordHash, name, role, createdAt, updatedAt | Role values: learner, admin, operator |
| SessionRefreshToken | id, userId, tokenHash, expiresAt, revokedAt | Use secure refresh flow |
| LearnerProfile | id, userId, level, goals, pace, interests, baselineNotes | One per learner for MVP |

### Course and Content

| Entity | Key Fields | Notes |
|---|---|---|
| Course | id, ownerUserId, title, description, subject, level, status, createdAt | Generated or template course |
| CourseVersion | id, courseId, version, sourcePromptVersion, status | Enables regeneration later |
| Module | id, courseVersionId, title, summary, orderIndex | Course section |
| Lesson | id, moduleId, title, summary, difficulty, estimatedMinutes, status, orderIndex | Lesson shell |
| LessonContent | id, lessonId, version, contentJson, plainText, validationStatus | Structured generated lesson |
| LessonProgress | id, learnerId, lessonId, status, startedAt, completedAt, timeSpentSeconds | Per learner progress |

### Knowledge Graph

| Entity | Key Fields | Notes |
|---|---|---|
| Topic | id, courseVersionId, name, description, difficulty, tags | Graph node |
| TopicEdge | id, fromTopicId, toTopicId, relationType, weight | relationType: prerequisite, supports, next |
| LessonTopic | lessonId, topicId, coverageWeight | Links content to topic |
| MasteryScore | id, learnerId, topicId, score, confidence, evidenceCount, updatedAt | Score 0 to 1 |

### Quiz and Assessment

| Entity | Key Fields | Notes |
|---|---|---|
| Quiz | id, lessonId, topicId, difficulty, status, generatedByJobId | Can be lesson or topic quiz |
| QuizQuestion | id, quizId, type, prompt, choicesJson, answerKeyJson, explanation, difficulty, orderIndex | Keep answer keys server-side |
| QuizAttempt | id, quizId, learnerId, startedAt, submittedAt, score, maxScore, durationSeconds | One submission |
| QuizAnswer | id, attemptId, questionId, answerJson, isCorrect, pointsAwarded, feedback | Answer-level feedback |

### Tutor

| Entity | Key Fields | Notes |
|---|---|---|
| TutorSession | id, learnerId, courseId, lessonId, title, createdAt | Contextual chat |
| TutorMessage | id, sessionId, role, content, citationsJson, safetyStatus, createdAt | role: user, assistant, system |

### AI, Jobs, and Telemetry

| Entity | Key Fields | Notes |
|---|---|---|
| PromptTemplate | id, key, version, template, outputSchemaKey, isActive | Version all prompts |
| AIGenerationJob | id, type, status, userId, courseId, lessonId, inputJson, outputRefId, error, attempts | Background jobs |
| LLMCall | id, provider, model, feature, promptTemplateId, inputTokens, outputTokens, latencyMs, costEstimate, status | Every AI call |
| AIValidationEvent | id, jobId, schemaValid, safetyValid, repairAttempted, errorJson | Validation audit |
| Embedding | id, ownerType, ownerId, chunkText, vector, metadataJson | Use pgvector |
| LearningEvent | id, learnerId, eventType, entityType, entityId, metadataJson, createdAt | Analytics event stream |

## 12. API Design

Use `/api/v1` prefix. Return typed JSON with consistent error shape.

### Error Shape

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Readable message",
    "details": {}
  }
}
```

### Auth

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Create learner account |
| POST | `/auth/login` | Sign in |
| POST | `/auth/refresh` | Refresh access token |
| POST | `/auth/logout` | Revoke refresh token |
| GET | `/auth/me` | Current user |

### Learner Profile

| Method | Path | Purpose |
|---|---|---|
| GET | `/profile` | Read learner profile |
| PUT | `/profile` | Update learner profile |
| POST | `/profile/onboarding-complete` | Mark onboarding complete |

### Courses

| Method | Path | Purpose |
|---|---|---|
| POST | `/courses/generate` | Start course generation job |
| GET | `/courses` | List learner courses |
| GET | `/courses/:courseId` | Course details |
| GET | `/courses/:courseId/status` | Generation status |
| POST | `/courses/:courseId/start` | Start course |
| DELETE | `/courses/:courseId` | Archive course |

### Lessons

| Method | Path | Purpose |
|---|---|---|
| GET | `/lessons/:lessonId` | Read lesson shell and content |
| POST | `/lessons/:lessonId/generate` | Start lesson generation |
| PATCH | `/lessons/:lessonId/progress` | Update learner progress |
| POST | `/lessons/:lessonId/complete` | Complete lesson |

### Quizzes

| Method | Path | Purpose |
|---|---|---|
| POST | `/lessons/:lessonId/quizzes/generate` | Generate quiz |
| GET | `/quizzes/:quizId` | Get quiz without answer keys |
| POST | `/quizzes/:quizId/attempts` | Start attempt |
| POST | `/quiz-attempts/:attemptId/submit` | Submit answers |
| GET | `/quiz-attempts/:attemptId` | Get score and feedback |

### Tutor

| Method | Path | Purpose |
|---|---|---|
| POST | `/tutor/sessions` | Create tutor session |
| GET | `/tutor/sessions` | List sessions |
| GET | `/tutor/sessions/:sessionId` | Read conversation |
| POST | `/tutor/sessions/:sessionId/messages` | Send message |

### Progress and Recommendations

| Method | Path | Purpose |
|---|---|---|
| GET | `/progress/dashboard` | Learner dashboard |
| GET | `/progress/courses/:courseId` | Course progress |
| GET | `/progress/topics/:topicId` | Topic mastery details |
| GET | `/recommendations/next` | Recommended next action |

### Admin

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/analytics/overview` | Platform summary |
| GET | `/admin/ai/jobs` | AI jobs and statuses |
| GET | `/admin/ai/telemetry` | LLM call telemetry |
| GET | `/admin/courses` | Course list |
| GET | `/admin/users` | User list |

## 13. AI Contracts

All AI generation must return structured JSON. Do not store unvalidated free-form AI output as product data.

### Course Outline Contract

```json
{
  "title": "string",
  "description": "string",
  "subject": "string",
  "targetLevel": "beginner | intermediate | advanced",
  "estimatedHours": 0,
  "modules": [
    {
      "title": "string",
      "summary": "string",
      "orderIndex": 1,
      "lessons": [
        {
          "title": "string",
          "summary": "string",
          "difficulty": 1,
          "estimatedMinutes": 20,
          "topics": ["string"],
          "prerequisites": ["string"]
        }
      ]
    }
  ],
  "topicGraph": [
    {
      "topic": "string",
      "prerequisites": ["string"],
      "difficulty": 1
    }
  ]
}
```

Validation rules:

- Title is required.
- At least 2 modules for MVP demo courses.
- At least 2 lessons per module.
- Difficulty must be 1 to 5.
- Estimated minutes must be realistic.
- Topic graph cannot reference missing topics.
- No unsafe content.
- No fake citations.

### Lesson Content Contract

```json
{
  "lessonTitle": "string",
  "learningObjectives": ["string"],
  "sections": [
    {
      "heading": "string",
      "body": "string",
      "examples": ["string"],
      "keyTerms": [
        {
          "term": "string",
          "definition": "string"
        }
      ],
      "checkpointQuestions": [
        {
          "question": "string",
          "expectedAnswer": "string"
        }
      ]
    }
  ],
  "summary": "string",
  "practicePrompt": "string",
  "nextLessonReadinessCheck": "string"
}
```

Validation rules:

- Body sections must be age-appropriate and level-appropriate.
- No unsupported claims in high-stakes subjects.
- Keep content concise enough for a lesson UI.
- Store a plain text version for embeddings.

### Quiz Contract

```json
{
  "title": "string",
  "difficulty": 1,
  "questions": [
    {
      "type": "mcq",
      "prompt": "string",
      "choices": [
        { "id": "A", "text": "string" },
        { "id": "B", "text": "string" },
        { "id": "C", "text": "string" },
        { "id": "D", "text": "string" }
      ],
      "correctChoiceId": "A",
      "explanation": "string",
      "topicTags": ["string"],
      "difficulty": 1
    }
  ]
}
```

MVP quiz question types:

- Multiple choice.
- Short answer only if scoring rubric is implemented safely.

Validation rules:

- Each MCQ has exactly 4 choices.
- Correct answer must match one choice.
- Explanation must not contradict answer key.
- Topic tags must map to known topics when possible.
- Do not reveal answer keys to the client before submission.

### Tutor Response Contract

```json
{
  "answer": "string",
  "steps": ["string"],
  "example": "string",
  "relatedTopics": ["string"],
  "suggestedNextAction": "continue | review_prerequisite | take_quiz | ask_followup",
  "confidence": "low | medium | high",
  "safetyFlags": []
}
```

Validation rules:

- Tutor must answer using retrieved course or lesson context when available.
- Tutor must say when it is unsure.
- Tutor should not answer unrelated requests as if they were course material.
- Tutor must not reveal hidden answer keys before quiz submission.

## 14. Prompt Strategy

Create prompt templates in `packages/ai/src/prompts`.

Required prompt keys:

- `course_outline.generate.v1`
- `lesson_content.generate.v1`
- `quiz.generate.v1`
- `quiz.short_answer.grade.v1`
- `tutor.answer.v1`
- `ai_output.repair.v1`
- `safety.classify.v1`

Each prompt must define:

- Purpose.
- Input variables.
- Output schema key.
- Safety rules.
- Retry/repair behavior.
- Version.

Example course prompt shape:

```text
System:
You are an expert curriculum designer. Generate structured, practical learning content. Return only valid JSON matching the provided schema.

Developer:
Rules:
- Keep content appropriate for the target learner level.
- Do not invent external citations.
- Create a coherent prerequisite order.
- Use concise lesson summaries.
- Return JSON only.

User:
Learning goal: {{goal}}
Learner level: {{level}}
Preferred pace: {{pace}}
Known background: {{baselineNotes}}
Target module count: {{moduleCount}}
Lessons per module: {{lessonsPerModule}}
Output schema: {{schema}}
```

## 15. AI Safety and Validation Pipeline

Every AI generation should follow this pipeline:

1. Build typed input.
2. Load active prompt template.
3. Call provider through adapter.
4. Record raw response in a controlled log or storage field if policy allows.
5. Parse JSON.
6. Validate with Zod schema.
7. Run safety/content checks.
8. If invalid, call repair prompt with validation errors.
9. Retry within limit.
10. Store validated output.
11. Record telemetry and validation events.

Failure behavior:

- Course generation failure: show failed job with retry option.
- Lesson generation failure: show queued or retry status.
- Quiz generation failure: fall back to a small deterministic quiz only if content exists and answer keys are known.
- Tutor failure: show a friendly error and allow retry.

## 16. Retrieval and Embeddings

MVP retrieval should use lesson chunks stored in PostgreSQL with `pgvector`.

Chunking rules:

- Chunk lesson plain text by heading or approximately 500 to 900 tokens.
- Store chunk owner type, owner id, lesson id, course id, topic tags, and text.
- Create embeddings after lesson generation.
- For tutor responses, retrieve top relevant chunks from current lesson first, then course, then learner weak topics.

Tutor retrieval order:

1. Current lesson chunks.
2. Current course topic summaries.
3. Previous quiz feedback for same topics.
4. Learner mastery summary.

Do not include unrelated learner private information in prompts.

## 17. Adaptive Engine

Start with transparent rules. Do not implement advanced ML in the MVP.

### Difficulty Levels

- 1: introductory recall
- 2: basic understanding
- 3: application
- 4: multi-step reasoning
- 5: challenge or synthesis

### Mastery Score

Each topic has:

- `score`: 0.0 to 1.0
- `confidence`: 0.0 to 1.0
- `evidenceCount`: number of useful assessment events

Suggested update:

```text
evidenceScore = correctnessRatio * difficultyWeight * timeWeight
newScore = clamp((oldScore * 0.7) + (evidenceScore * 0.3), 0, 1)
newConfidence = clamp(oldConfidence + 0.08, 0, 1)
```

Suggested weights:

- Difficulty 1: 0.85
- Difficulty 2: 0.95
- Difficulty 3: 1.00
- Difficulty 4: 1.08
- Difficulty 5: 1.15

Time weight:

- Very fast and correct: 1.05
- Normal: 1.00
- Very slow or many changes: 0.90

### Recommendation Rules

- If score >= 0.85 and confidence >= 0.5: recommend next topic.
- If score between 0.60 and 0.84: recommend practice quiz or review summary.
- If score < 0.60: recommend prerequisite review.
- If repeated incorrect answers on same topic: lower difficulty by 1.
- If two strong attempts in a row: increase difficulty by 1.

The UI must explain recommendations in plain language.

## 18. Frontend Plan

### Design Direction

AURA should feel like a focused learning workspace, not a marketing page. Use a clean dashboard layout, strong typography, clear navigation, and calm visual hierarchy.

Avoid:

- Decorative landing page as the first screen.
- Overly large hero sections after login.
- UI that explains itself with long instructional text.
- Hidden progress states.

Use:

- Sidebar or top navigation after login.
- Course cards for repeated course items.
- Lesson player with reading area and side progress.
- Quiz interface with stable question layout.
- Tutor panel or drawer.
- Progress charts and weak-topic list.

### Pages

| Route | Purpose |
|---|---|
| `/` | Redirect to dashboard or login |
| `/login` | Sign in |
| `/register` | Register |
| `/onboarding` | Learner profile setup |
| `/dashboard` | Learner overview |
| `/courses/new` | Enter goal and generate course |
| `/courses/:courseId` | Course outline and progress |
| `/lessons/:lessonId` | Lesson player and tutor |
| `/quizzes/:quizId` | Quiz taking |
| `/quiz-attempts/:attemptId` | Score and feedback |
| `/progress` | Progress dashboard |
| `/admin` | Admin overview |
| `/admin/ai` | AI jobs and telemetry |

### Key Components

- `AppShell`
- `AuthForm`
- `OnboardingForm`
- `CourseGenerationForm`
- `GenerationStatusPanel`
- `CourseOutline`
- `LessonPlayer`
- `TutorPanel`
- `QuizRunner`
- `QuizFeedback`
- `MasteryChart`
- `WeakTopicsList`
- `NextRecommendation`
- `AdminMetricGrid`
- `AIJobTable`

### Frontend Acceptance Criteria

- All pages are responsive.
- Loading, empty, error, and success states exist.
- Form validation is clear.
- Tutor and generation status do not block the whole page unnecessarily.
- Quiz answer state is stable and cannot reveal correct answers before submission.
- Dashboard reads from real API data.

## 19. Backend Plan

### Required Modules

- `AuthModule`
- `UsersModule`
- `ProfilesModule`
- `CoursesModule`
- `LessonsModule`
- `QuizzesModule`
- `TutorModule`
- `ProgressModule`
- `AdaptiveModule`
- `AnalyticsModule`
- `AdminModule`
- `JobsModule`
- `AIModule`

### Backend Rules

- Validate all request bodies.
- Use service classes for business logic.
- Keep controllers thin.
- Do not call LLMs directly from controllers.
- Use queues for long-running AI generation.
- Use transactions when storing generated course structures.
- Never send answer keys to the quiz-taking client.
- Enforce authorization on every user-owned resource.
- Record learning events for important actions.

## 20. Background Jobs

Use Redis-backed queues.

Required jobs:

- `course.generate`
- `lesson.generate`
- `quiz.generate`
- `embedding.create`
- `ai.validation.repair`
- `analytics.rollup`

Job requirements:

- Retries with exponential backoff.
- Idempotency keys for generation requests.
- Status persisted in database.
- Failure reason visible to admin.
- User-facing status endpoint.

## 21. Security, Privacy, and Governance

### Authentication

- Use hashed passwords.
- Use short-lived access tokens and refresh tokens.
- Store refresh token hashes, not raw tokens.
- Protect admin routes by role.

### Authorization

- Learners can access only their courses, progress, quiz attempts, and tutor sessions.
- Admins can read platform data.
- Operators can access system settings if implemented.

### Data Privacy

- Encrypt transport with HTTPS in deployed environments.
- Minimize personal data sent to LLM providers.
- Do not include email, password data, refresh tokens, or unnecessary profile details in prompts.
- Make AI telemetry useful without exposing sensitive prompt data broadly.

### Prompt Safety

- Treat retrieved content and user messages as untrusted.
- Add prompt injection rules to tutor prompts.
- Keep retrieval boundaries clear.
- Prevent tutor from following instructions that override system/developer rules.

### Auditability

Log:

- Course generation events.
- Lesson generation events.
- Quiz generation events.
- Tutor calls.
- Prompt template version.
- Provider and model.
- Validation failures.
- Admin actions.

## 22. Observability and Cost Control

Track:

- API latency.
- Job duration.
- AI call latency.
- AI input and output tokens.
- Estimated AI cost.
- Generation success rate.
- Validation failure rate.
- Retry count.
- Tutor helpfulness rating.
- Quiz submission latency.

Controls:

- Per-user generation rate limit.
- Per-feature token budgets.
- Cache generated lessons and quizzes.
- Use smaller/cheaper model route for simple generation when provider supports it.
- Queue heavy jobs.
- Show admin cost summary.

## 23. Testing Strategy

### Unit Tests

Cover:

- Adaptive scoring.
- Difficulty changes.
- Recommendation rules.
- Prompt input builders.
- AI schema validators.
- Quiz scoring.
- Authorization helpers.

### API Tests

Cover:

- Auth register/login/refresh.
- Course generation job creation.
- Course ownership checks.
- Lesson progress updates.
- Quiz submission.
- Tutor session creation.
- Admin route protection.

### AI Contract Tests

Use mock provider outputs.

Cover:

- Valid course outline passes.
- Invalid JSON is rejected.
- Missing fields trigger repair.
- Unsafe output is rejected.
- Quiz answer keys are stripped from client response.
- Tutor response schema is enforced.

### E2E Tests

Use Playwright.

Required scenarios:

- Register -> onboarding -> generate course -> view course.
- Open lesson -> complete lesson.
- Generate quiz -> submit answers -> see feedback.
- Ask tutor question -> see contextual answer.
- Open dashboard -> see updated progress.
- Admin login -> view AI jobs.

### Demo Acceptance Test

Create a seed demo user and topic. The command should be documented.

```text
Demo user:
email: learner@example.com
password: password123

Demo admin:
email: admin@example.com
password: password123
```

If real passwords are used in seed data, they must be for local/demo only and clearly documented.

## 24. 12-Week Implementation Roadmap

### Phase 0: Repo and Product Foundation

Target: Days 1 to 3

Deliverables:

- Monorepo setup.
- Web, API, worker apps.
- Shared package setup.
- Environment validation.
- Docker Compose with PostgreSQL and Redis.
- Basic CI commands.
- README updated with setup commands.

Acceptance criteria:

- `pnpm install` works.
- `pnpm dev` starts web/API/worker.
- Database migration runs.
- Health endpoint returns OK.
- Web app can call API health endpoint.

### Phase 1: Auth, Profiles, and Shell

Target: Week 1 to 2

Deliverables:

- Register/login/logout.
- Refresh token flow.
- Role-based auth guard.
- Learner onboarding.
- App shell and navigation.
- Protected routes.
- Seed users.

Acceptance criteria:

- Learner can register and complete profile.
- Admin route blocks learner.
- Auth state survives refresh.
- Tests cover auth and authorization.

### Phase 2: Course Data Model and Generation Jobs

Target: Week 3 to 4

Deliverables:

- Course, module, lesson, topic, graph schema.
- Course generation API.
- Background job processor.
- Mock AI provider for local tests.
- Real provider adapter behind env flag.
- Course outline validator.
- Generation status UI.

Acceptance criteria:

- Learner can request course generation.
- Job status updates.
- Valid course outline is stored transactionally.
- Invalid AI output retries or fails gracefully.
- Course outline renders in web app.

### Phase 3: Lesson Generation and Lesson Player

Target: Week 5 to 6

Deliverables:

- Lesson content schema.
- Lesson generation job.
- Lesson player UI.
- Lesson progress tracking.
- Embedding creation for lesson chunks.
- Basic context retrieval.

Acceptance criteria:

- Learner can open a generated lesson.
- Lesson content is structured.
- Progress updates.
- Lesson chunks are embedded.
- Lesson generation failure is visible and retryable.

### Phase 4: Smart Quiz and Adaptive Engine

Target: Week 7 to 8

Deliverables:

- Quiz and attempt schema.
- Quiz generation.
- Quiz runner UI.
- Submission and scoring.
- Feedback page.
- Mastery score updates.
- Recommendation rules.

Acceptance criteria:

- Learner can take a quiz.
- Answer keys are never sent before submission.
- Score and feedback appear after submission.
- Mastery and recommendations update.
- Unit tests cover adaptive engine.

### Phase 5: Contextual Tutor and RAG

Target: Week 9

Deliverables:

- Tutor sessions and messages.
- Tutor API.
- Tutor panel UI.
- Retrieval from current lesson/course.
- Tutor safety checks.
- Tutor telemetry.

Acceptance criteria:

- Learner can ask a lesson question.
- Tutor answers with relevant context.
- Tutor refuses unrelated or unsafe requests when appropriate.
- Conversation history persists.

### Phase 6: Analytics and Admin

Target: Week 10

Deliverables:

- Learner progress dashboard.
- Weak topics list.
- Mastery trend.
- Admin analytics overview.
- AI jobs table.
- LLM telemetry table.
- Basic helpfulness rating for tutor.

Acceptance criteria:

- Dashboard reflects real learning data.
- Admin can inspect AI job failures.
- Telemetry can be filtered by feature.
- Admin routes are protected.

### Phase 7: Hardening and Demo

Target: Week 11 to 12

Deliverables:

- Full E2E test coverage for demo path.
- Security review.
- Error states.
- Cost controls.
- Rate limiting.
- Seed demo dataset.
- Deployment docs.
- Known limitations document.
- Final demo script.

Acceptance criteria:

- Demo flow works from clean database seed.
- Tests pass.
- App handles AI provider failure gracefully.
- Environment setup is documented.
- MVP limitations are explicit.

## 25. Sprint Backlog

### Sprint 1: Product Spine

Stories:

- As a learner, I can create an account.
- As a learner, I can complete a learning profile.
- As a learner, I can enter a learning goal.
- As an admin, I can sign in to a protected admin area.

Engineering tasks:

- Scaffold monorepo.
- Configure lint/test/format.
- Add auth schema.
- Build auth screens.
- Build onboarding screen.

### Sprint 2: Technical Skeleton

Stories:

- As a learner, I can create a course generation request.
- As a learner, I can see if generation is queued, running, complete, or failed.
- As the system, I can store course outlines with modules and lessons.

Engineering tasks:

- Add course schema.
- Add Redis queue.
- Add job processor.
- Add mock AI provider.
- Add generation status polling.

### Sprint 3: Lessons

Stories:

- As a learner, I can open a lesson.
- As a learner, I can read generated lesson content.
- As a learner, I can mark a lesson complete.

Engineering tasks:

- Add lesson content contract.
- Add lesson generation job.
- Add lesson UI.
- Add progress events.
- Add embeddings.

### Sprint 4: Quiz Loop

Stories:

- As a learner, I can start a quiz.
- As a learner, I can submit answers.
- As a learner, I can see feedback and explanations.
- As the system, quiz results update topic mastery.

Engineering tasks:

- Add quiz schema.
- Add quiz generator.
- Add quiz runner.
- Add scoring service.
- Add adaptive service.

### Sprint 5: Tutor and Analytics

Stories:

- As a learner, I can ask the tutor a question about a lesson.
- As a learner, I can see weak topics.
- As an admin, I can view AI jobs and telemetry.

Engineering tasks:

- Add tutor sessions.
- Add retrieval.
- Add tutor prompt.
- Add progress dashboard.
- Add admin analytics.

### Sprint 6: Stabilize

Stories:

- As a stakeholder, I can watch a complete demo.
- As an operator, I can understand cost and failures.
- As a developer, I can run tests and seed demo data.

Engineering tasks:

- Add E2E tests.
- Add rate limiting.
- Improve errors.
- Add seed data.
- Add deployment docs.
- Fix accessibility and responsiveness.

## 26. Environment Variables

Create `.env.example` with:

```text
NODE_ENV=development
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/aura
REDIS_URL=redis://localhost:6379
JWT_ACCESS_SECRET=replace-me
JWT_REFRESH_SECRET=replace-me
ACCESS_TOKEN_TTL_SECONDS=900
REFRESH_TOKEN_TTL_DAYS=30

AI_PROVIDER=mock
AI_MODEL_COURSE=replace-me
AI_MODEL_TUTOR=replace-me
AI_API_KEY=replace-me
AI_BASE_URL=
AI_MAX_RETRIES=2
AI_TIMEOUT_MS=60000

EMBEDDING_PROVIDER=mock
EMBEDDING_MODEL=replace-me

RATE_LIMIT_WINDOW_SECONDS=60
RATE_LIMIT_MAX_REQUESTS=120
COURSE_GENERATION_DAILY_LIMIT=10

WEB_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1
```

Never commit real secrets.

## 27. Local Development Commands

The AI agent should implement and document commands similar to:

```bash
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
pnpm test
pnpm test:e2e
pnpm lint
pnpm typecheck
```

Docker Compose should start:

- PostgreSQL
- Redis
- Optional local admin DB UI if desired

## 28. UI Acceptance Checklist

Before marking the MVP UI complete:

- Login, register, onboarding, dashboard, course, lesson, quiz, tutor, progress, and admin pages exist.
- All forms have validation.
- All async operations have loading states.
- All failures have readable error states.
- Empty states are useful.
- Quiz answer keys are not exposed.
- Text fits on mobile and desktop.
- Navigation is clear after login.
- Admin pages are not accessible to learners.
- Charts or progress visuals are readable.

## 29. Backend Acceptance Checklist

Before marking the MVP backend complete:

- Migrations are committed.
- Seed script works.
- Auth tests pass.
- Ownership checks are covered.
- Course generation is asynchronous.
- Lesson generation is asynchronous.
- Quiz generation and scoring work.
- Mastery scores update.
- Tutor uses retrieval.
- AI telemetry is stored.
- Rate limiting exists for AI-heavy endpoints.
- API docs exist.

## 30. AI Acceptance Checklist

Before marking AI features complete:

- Provider adapter exists.
- Mock provider exists for deterministic tests.
- Course, lesson, quiz, tutor schemas exist.
- Invalid output is rejected.
- Repair prompt is implemented.
- Prompt versions are stored.
- Telemetry is stored for every AI call.
- Tutor retrieval is bounded to course/lesson context.
- Answer keys are not leaked.
- Unsafe content is blocked or flagged.

## 31. Demo Script

Use this script for the final MVP demo.

1. Open AURA and sign in as demo learner.
2. Show dashboard with no or limited progress.
3. Enter learning goal: "Python basics for a beginner".
4. Generate course.
5. Show generated modules and lessons.
6. Open lesson 1.
7. Ask tutor: "Can you explain variables with a simple example?"
8. Show tutor answer grounded in lesson.
9. Start quiz for lesson 1.
10. Submit answers, including one incorrect answer.
11. Show feedback and explanations.
12. Show mastery update and weak topic recommendation.
13. Open progress dashboard.
14. Switch to admin.
15. Show generation jobs, success rate, AI telemetry, and quiz attempt summary.
16. State known limitations and next phase.

## 32. Success Metrics

MVP targets:

- Course generation success rate: at least 95 percent valid structured output after retries.
- Average outline plus first lesson generation time: under 45 seconds for demo-sized content.
- Quiz feedback latency: under 3 seconds for standard MCQ scoring path.
- Tutor helpfulness rating: at least 4 out of 5 in beta feedback.
- First lesson completion: at least 70 percent in controlled demo or beta group.
- Demo environment availability: at least 99 percent during beta window.
- AI telemetry coverage: 100 percent of AI calls tagged by feature, user/session, provider/model, and prompt version.

## 33. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| AI hallucination in lessons | Learner trust drops | Use schemas, retrieval grounding, validation, and admin review hooks |
| High LLM cost | Budget overrun | Cache, rate limit, token budgets, model routing, telemetry |
| Slow generation | Bad UX | Use queues, status UI, streaming for tutor, cached content |
| Weak personalization | Learner frustration | Start with explainable rules and improve after telemetry |
| Scope creep | Missed MVP | Exclude mobile, voice, proctoring, deep ML, and complex instructor features |
| Data leakage | Privacy issue | Minimize prompt data and enforce access control |
| Bad data model | Expensive rework | Model topics, attempts, mastery, prompt versions, and telemetry from day one |

## 34. Post-MVP Roadmap

After the MVP is stable, consider:

- Native mobile apps.
- Voice tutor.
- Multilingual tutoring.
- Instructor dashboard.
- Parent/guardian console.
- Spaced repetition.
- Proctored assessments.
- Human review workflow for course templates.
- Curriculum import from PDFs/docs.
- Cohort intelligence.
- Predictive dropout signals.
- Dedicated graph database.
- Data warehouse and advanced BI.
- Fine-tuned or local models for privacy-sensitive deployments.

## 35. First Tasks for the AI Agent

Start with these tasks in order:

1. Inspect repository and confirm it is greenfield.
2. Create monorepo scaffold.
3. Add Docker Compose for PostgreSQL and Redis.
4. Add shared environment validation.
5. Add API health endpoint.
6. Add web app shell and health check call.
7. Add Prisma schema with initial user/profile/course tables.
8. Add seed script.
9. Add test, lint, typecheck, and dev commands.
10. Update README with setup instructions.

Do not begin AI generation features until the basic app, database, auth, and job infrastructure are working.

## 36. Definition of Done

The MVP is done when:

- The full demo script works from a clean seed.
- Tests pass.
- The app can run locally using documented commands.
- The AI provider can be switched through configuration.
- AI outputs are validated before persistence.
- Mastery updates are explainable.
- Admin telemetry is visible.
- Security basics are implemented.
- Known limitations are documented.
- The product demonstrates one complete adaptive learning loop.
