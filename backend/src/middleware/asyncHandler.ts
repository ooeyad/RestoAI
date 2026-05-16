import { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Tiny wrapper so async route handlers' rejected promises hit Express' error pipeline.
 */
export const asyncHandler =
  <T = unknown>(fn: (req: Request, res: Response, next: NextFunction) => Promise<T>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };
