import { createHmac, randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import type { PrismaClient, User } from '@aura/db';
import {
  authResponseSchema,
  errorResponseSchema,
  loginRequestSchema,
  meResponseSchema,
  messageResponseSchema,
  registerRequestSchema,
} from '@aura/shared';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

export interface AuthConfig {
  accessSecret: string;
  accessTtlSeconds: number;
  refreshCookieName: string;
  refreshSecret: string;
  refreshTtlDays: number;
  secureCookies: boolean;
}

interface AuthRoutesOptions {
  auth: AuthConfig;
  database: PrismaClient;
}

interface AccessTokenPayload {
  email: string;
  role: User['role'];
  sub: string;
}

const publicUser = (user: User) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role,
});

const hashRefreshToken = (token: string, secret: string) =>
  createHmac('sha256', secret).update(token).digest('hex');

const createRefreshToken = () => randomBytes(48).toString('base64url');

function refreshExpiry(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1_000);
}

function setRefreshCookie(reply: FastifyReply, token: string, auth: AuthConfig) {
  reply.setCookie(auth.refreshCookieName, token, {
    expires: refreshExpiry(auth.refreshTtlDays),
    httpOnly: true,
    path: '/api/v1/auth',
    sameSite: 'lax',
    secure: auth.secureCookies,
  });
}

function unauthorized(reply: FastifyReply, message = 'Authentication is required') {
  return reply.code(401).send({
    error: { code: 'UNAUTHORIZED', details: {}, message },
  });
}

export async function registerAuthRoutes(
  app: FastifyInstance,
  { auth, database }: AuthRoutesOptions,
) {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  const signAccessToken = (user: User) =>
    app.jwt.sign(
      { email: user.email, role: user.role, sub: user.id } satisfies AccessTokenPayload,
      { expiresIn: auth.accessTtlSeconds },
    );

  const createSession = async (user: User, reply: FastifyReply) => {
    const refreshToken = createRefreshToken();
    await database.sessionRefreshToken.create({
      data: {
        expiresAt: refreshExpiry(auth.refreshTtlDays),
        tokenHash: hashRefreshToken(refreshToken, auth.refreshSecret),
        userId: user.id,
      },
    });
    setRefreshCookie(reply, refreshToken, auth);

    return {
      accessToken: signAccessToken(user),
      expiresIn: auth.accessTtlSeconds,
      user: publicUser(user),
    };
  };

  routes.post(
    '/register',
    {
      schema: {
        body: registerRequestSchema,
        response: {
          201: authResponseSchema,
          409: errorResponseSchema,
        },
        tags: ['Authentication'],
      },
    },
    async (request, reply) => {
      const existing = await database.user.findUnique({ where: { email: request.body.email } });
      if (existing) {
        return reply.code(409).send({
          error: {
            code: 'EMAIL_ALREADY_REGISTERED',
            details: {},
            message: 'An account already uses this email address',
          },
        });
      }

      const user = await database.user.create({
        data: {
          email: request.body.email,
          name: request.body.name,
          passwordHash: await argon2.hash(request.body.password, { type: argon2.argon2id }),
        },
      });

      return reply.code(201).send(await createSession(user, reply));
    },
  );

  routes.post(
    '/login',
    {
      schema: {
        body: loginRequestSchema,
        response: { 200: authResponseSchema, 401: errorResponseSchema },
        tags: ['Authentication'],
      },
    },
    async (request, reply) => {
      const user = await database.user.findUnique({ where: { email: request.body.email } });
      if (!user || !(await argon2.verify(user.passwordHash, request.body.password))) {
        return unauthorized(reply, 'Email or password is incorrect');
      }

      return reply.send(await createSession(user, reply));
    },
  );

  routes.post(
    '/refresh',
    {
      schema: {
        response: { 200: authResponseSchema, 401: errorResponseSchema },
        tags: ['Authentication'],
      },
    },
    async (request, reply) => {
      const token = request.cookies[auth.refreshCookieName];
      if (!token) return unauthorized(reply);

      const tokenHash = hashRefreshToken(token, auth.refreshSecret);
      const stored = await database.sessionRefreshToken.findUnique({
        include: { user: true },
        where: { tokenHash },
      });

      if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
        return unauthorized(reply, 'Session has expired');
      }

      const nextToken = createRefreshToken();
      await database.$transaction([
        database.sessionRefreshToken.update({
          data: { revokedAt: new Date() },
          where: { id: stored.id },
        }),
        database.sessionRefreshToken.create({
          data: {
            expiresAt: refreshExpiry(auth.refreshTtlDays),
            tokenHash: hashRefreshToken(nextToken, auth.refreshSecret),
            userId: stored.userId,
          },
        }),
      ]);
      setRefreshCookie(reply, nextToken, auth);

      return reply.send({
        accessToken: signAccessToken(stored.user),
        expiresIn: auth.accessTtlSeconds,
        user: publicUser(stored.user),
      });
    },
  );

  routes.post(
    '/logout',
    {
      schema: {
        response: { 200: messageResponseSchema },
        tags: ['Authentication'],
      },
    },
    async (request, reply) => {
      const token = request.cookies[auth.refreshCookieName];
      if (token) {
        await database.sessionRefreshToken.updateMany({
          data: { revokedAt: new Date() },
          where: {
            revokedAt: null,
            tokenHash: hashRefreshToken(token, auth.refreshSecret),
          },
        });
      }
      reply.clearCookie(auth.refreshCookieName, { path: '/api/v1/auth' });
      return reply.send({ message: 'Signed out' });
    },
  );

  routes.get(
    '/me',
    {
      schema: {
        response: { 200: meResponseSchema, 401: errorResponseSchema },
        tags: ['Authentication'],
      },
    },
    async (request, reply) => {
      let payload: AccessTokenPayload;
      try {
        payload = await request.jwtVerify<AccessTokenPayload>();
      } catch {
        return unauthorized(reply);
      }

      const user = await database.user.findUnique({ where: { id: payload.sub } });
      if (!user) return unauthorized(reply);
      return reply.send({ user: publicUser(user) });
    },
  );
}
