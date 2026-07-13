import type { UserRole } from '@aura/db';
import type { FastifyReply, FastifyRequest } from 'fastify';

export interface AccessTokenPayload {
  email: string;
  role: UserRole;
  sub: string;
}

export async function requireAccessToken(request: FastifyRequest, reply: FastifyReply) {
  try {
    return await request.jwtVerify<AccessTokenPayload>();
  } catch {
    await reply.code(401).send({
      error: { code: 'UNAUTHORIZED', details: {}, message: 'Authentication is required' },
    });
    return null;
  }
}
