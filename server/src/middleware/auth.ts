import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, IUser, UserRole } from '../models/User';
import { AppError } from '../utils/errors';

export const AUTH_COOKIE_NAME = 'foodloop_session';

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
    }
  }
}

export function signAuthToken(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  });
}

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (cookieToken && typeof cookieToken === 'string') return cookieToken;
  return null;
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
    const user = await User.findById(decoded.sub);
    if (user && user.status === 'active') {
      req.user = user;
    }
  } catch {
    // ignore invalid/expired token for optional auth
  }
  return next();
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(new AppError(401, 'Authentication required. Please sign in.', 'UNAUTHORIZED'));
    }

    const decoded = jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
    const user = await User.findById(decoded.sub);
    if (!user) {
      return next(new AppError(401, 'Account not found. Please sign in again.', 'UNAUTHORIZED'));
    }

    if (user.status === 'suspended') {
      return next(
        new AppError(403, 'Your account has been suspended by an administrator.', 'ACCOUNT_SUSPENDED')
      );
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(new AppError(401, 'Session expired or invalid. Please sign in again.', 'UNAUTHORIZED'));
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required.', 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          `Access denied. This action requires one of these roles: ${allowedRoles.join(', ')}.`,
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}

export function requireApproved(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) {
    return next(new AppError(401, 'Authentication required.', 'UNAUTHORIZED'));
  }
  if (req.user.role === 'admin' || req.user.role === 'donor') {
    return next();
  }
  if (req.user.verificationStatus !== 'approved') {
    return next(
      new AppError(
        403,
        req.user.verificationStatus === 'rejected'
          ? 'Your verification application was rejected. Contact the administrator for details.'
          : 'Your account is pending administrator verification. Please wait for approval.',
        'VERIFICATION_REQUIRED'
      )
    );
  }
  return next();
}
