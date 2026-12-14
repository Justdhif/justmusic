import type { Request, RequestHandler, Response } from 'express';
import type { ZodType } from 'zod';
import type { AuthUser } from '../../domain/auth-user.js';
import { BadRequestException } from '../../domain/errors.js';

export type AuthenticatedRequest = Request & { authUser: AuthUser };

export function parseBody<T>(schema: ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new BadRequestException(parsed.error.flatten());
  }
  return parsed.data;
}

export function asyncHandler(
  handler: (
    req: Request,
    res: Response,
  ) => unknown | Promise<unknown>,
  statusCode = 200,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve()
      .then(() => handler(req, res))
      .then((result) => {
        if (!res.headersSent) res.status(statusCode).json(result);
      })
      .catch(next);
  };
}

export function getAuthUser(req: Request): AuthUser {
  return (req as AuthenticatedRequest).authUser;
}

export function getPathParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== 'string') {
    throw new BadRequestException(`Invalid ${name} path parameter`);
  }
  return value;
}
