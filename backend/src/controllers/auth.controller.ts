import { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from '../errors/AppError';
import { AuthService } from '../services/auth.service';
import { loginSchema, registerSchema } from '../validators/auth.validator';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (
        body &&
        typeof body === 'object' &&
        'role' in body &&
        body.role !== undefined &&
        body.role !== 'USER'
      ) {
        throw new ForbiddenError('Public registration cannot assign privileged roles');
      }

      const input = registerSchema.parse(req.body);
      const result = await this.authService.register(input);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = loginSchema.parse(req.body);
      const result = await this.authService.login(input);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  me = async (req: Request, res: Response): Promise<void> => {
    res.status(200).json({ user: req.user });
  };
}
