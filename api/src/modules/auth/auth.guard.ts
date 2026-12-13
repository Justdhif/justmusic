import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';

export interface AuthenticatedRequest extends Request {
  authUser?: {
    id: string;
    email?: string;
    name?: string;
  };
}

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let cachedBaseUrl: string | undefined;

function getJwks(baseUrl: string) {
  if (!cachedJwks || cachedBaseUrl !== baseUrl) {
    cachedBaseUrl = baseUrl;
    const normalized = baseUrl.replace(/\/+$/, '');
    cachedJwks = createRemoteJWKSet(new URL(`${normalized}/.well-known/jwks.json`));
  }
  return cachedJwks;
}

@Injectable()
export class AuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const baseUrl = process.env.NEON_AUTH_BASE_URL?.trim();
    if (!baseUrl) {
      throw new UnauthorizedException('Neon Auth is not configured');
    }

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Bearer token required');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException('Bearer token required');
    }

    try {
      const { payload } = await jwtVerify(token, getJwks(baseUrl));
      if (!payload.sub) {
        throw new UnauthorizedException('Token missing subject');
      }

      req.authUser = {
        id: payload.sub,
        email: typeof payload.email === 'string' ? payload.email : undefined,
        name: typeof payload.name === 'string' ? payload.name : undefined,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired Neon Auth token');
    }
  }
}
