import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify from 'fastify';
import type { FastifyError, FastifyServerOptions } from 'fastify';
import type { PrismaClient } from '@aura/db';
import { errorResponseSchema, healthResponseSchema } from '@aura/shared';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';
import { registerAuthRoutes } from './modules/auth/auth.routes.js';
import type { AuthConfig } from './modules/auth/auth.routes.js';
import { registerProfileRoutes } from './modules/profiles/profile.routes.js';
import { registerCourseRoutes } from './modules/courses/course.routes.js';
import type { GenerationQueue } from './modules/courses/course.routes.js';
import { registerQuizRoutes } from './modules/quizzes/quiz.routes.js';
import { registerLessonRoutes } from './modules/lessons/lesson.routes.js';
import { registerTutorRoutes } from './modules/tutor/tutor.routes.js';
import type { TutorAIConfig } from './modules/tutor/tutor.routes.js';
import { registerProgressRoutes } from './modules/progress/progress.routes.js';
import { registerAdminRoutes } from './modules/admin/admin.routes.js';
import { registerJobRoutes } from './modules/jobs/job.routes.js';
import { registerCareerRoutes } from './modules/careers/career.routes.js';
import type { UsageLimits } from './common/usage-limits.js';

export type CreateAppOptions = Pick<FastifyServerOptions, 'logger'> & {
  auth?: AuthConfig;
  ai?: TutorAIConfig;
  database?: PrismaClient;
  generationQueue?: GenerationQueue;
  generalRateLimitPerMinute?: number;
  usageLimits?: UsageLimits;
  webOrigin?: string;
};

export function createApp(options: CreateAppOptions = {}) {
  const app = Fastify({
    logger: options.logger ?? true,
    genReqId: (request) => request.headers['x-request-id']?.toString() ?? crypto.randomUUID(),
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.addHook('onRoute', (route) => {
    const url = typeof route.url === 'string' ? route.url : '';
    if (url.startsWith('/api/') && !route.schema) {
      throw new Error(`API route ${route.method.toString()} ${url} must declare a schema`);
    }
  });

  app.setErrorHandler((caught, request, reply) => {
    const error = caught as FastifyError;
    const statusCode = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
    request.log[statusCode >= 500 ? 'error' : 'warn'](
      { err: error, requestId: request.id },
      'request failed',
    );
    return reply.code(statusCode).send({
      error: {
        code:
          statusCode === 429
            ? 'RATE_LIMIT_EXCEEDED'
            : statusCode >= 500
              ? 'INTERNAL_SERVER_ERROR'
              : 'REQUEST_INVALID',
        details: statusCode >= 500 ? {} : { validation: error.validation ?? undefined },
        message:
          statusCode === 429
            ? 'This action is happening too quickly. Please wait and try again.'
            : statusCode >= 500
              ? 'AURA could not complete this request.'
              : error.message,
      },
    });
  });

  void app.register(helmet);
  void app.register(cors, {
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    origin: options.webOrigin ?? 'http://localhost:3000',
  });
  void app.register(cookie);
  void app.register(rateLimit, {
    global: true,
    keyGenerator: (request) => request.headers.authorization ?? request.ip,
    max: options.generalRateLimitPerMinute ?? 120,
    timeWindow: '1 minute',
  });
  void app.register(swagger, {
    openapi: {
      info: {
        description: 'Typed HTTP API for the AURA adaptive learning workspace.',
        title: 'AURA API',
        version: '0.1.0',
      },
    },
    transform: jsonSchemaTransform,
  });
  void app.register(swaggerUi, { routePrefix: '/documentation' });

  if (options.auth && options.database) {
    void app.register(jwt, { secret: options.auth.accessSecret });
    void app.register(registerAuthRoutes, {
      auth: options.auth,
      database: options.database,
      prefix: '/api/v1/auth',
    });
    void app.register(registerProfileRoutes, {
      database: options.database,
      prefix: '/api/v1/profile',
    });
    if (options.generationQueue) {
      void app.register(registerCourseRoutes, {
        database: options.database,
        generationQueue: options.generationQueue,
        usageLimits: options.usageLimits,
        prefix: '/api/v1/courses',
      });
    }
    void app.register(registerQuizRoutes, {
      database: options.database,
      generationQueue: options.generationQueue,
      usageLimits: options.usageLimits,
      prefix: '/api/v1',
    });
    void app.register(registerLessonRoutes, {
      database: options.database,
      generationQueue: options.generationQueue,
      usageLimits: options.usageLimits,
      prefix: '/api/v1/lessons',
    });
    if (options.ai) {
      void app.register(registerTutorRoutes, {
        ai: options.ai,
        database: options.database,
        usageLimits: options.usageLimits,
        webOrigin: options.webOrigin,
        prefix: '/api/v1/tutor',
      });
    }
    void app.register(registerProgressRoutes, {
      database: options.database,
      prefix: '/api/v1/progress',
    });
    void app.register(registerCareerRoutes, {
      database: options.database,
      prefix: '/api/v1/courses',
    });
    void app.register(registerAdminRoutes, {
      database: options.database,
      generationQueue: options.generationQueue,
      prefix: '/api/v1/admin',
    });
    void app.register(registerJobRoutes, {
      database: options.database,
      prefix: '/api/v1/jobs',
    });
  }

  app.get(
    '/api/v1/health',
    { schema: { response: { 200: healthResponseSchema }, tags: ['Operations'] } },
    async () => ({
      service: 'api' as const,
      status: 'ok' as const,
      timestamp: new Date().toISOString(),
    }),
  );

  app.get(
    '/api/v1/ready',
    {
      schema: {
        response: { 200: healthResponseSchema, 503: errorResponseSchema },
        tags: ['Operations'],
      },
    },
    async (_request, reply) => {
      if (!options.database) {
        return reply.send({
          service: 'api' as const,
          status: 'ok' as const,
          timestamp: new Date().toISOString(),
        });
      }
      try {
        await options.database.$queryRaw`SELECT 1`;
        return reply.send({
          service: 'api' as const,
          status: 'ok' as const,
          timestamp: new Date().toISOString(),
        });
      } catch {
        return reply.code(503).send({
          error: {
            code: 'DEPENDENCY_UNAVAILABLE',
            details: { database: 'unavailable' },
            message: 'AURA is not ready to receive traffic.',
          },
        });
      }
    },
  );

  return app;
}
