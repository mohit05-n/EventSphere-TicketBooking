import { Prisma, User, UserRole } from '@prisma/client';
import { ConflictError } from '../errors/AppError';
import { UserRepository } from '../repositories/user.repository';
import { signAccessToken } from '../utils/jwt';
import { normalizeEmail } from '../utils/normalization';
import { hashPassword } from '../utils/password';
import { RegisterInput } from '../validators/auth.validator';

export interface SafeUserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface AuthResult {
  user: SafeUserDto;
  token: string;
}

export function toSafeUser(user: User): SafeUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export class AuthService {
  constructor(private readonly userRepository: UserRepository) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const existing = await this.userRepository.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await hashPassword(input.password);

    try {
      const user = await this.userRepository.create({
        name: input.name.trim(),
        email,
        passwordHash,
        role: UserRole.USER,
      });

      const token = signAccessToken({
        sub: user.id,
        email: user.email,
        role: user.role,
      });

      return {
        user: toSafeUser(user),
        token,
      };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError(
          'An account with this email already exists',
          'EMAIL_ALREADY_EXISTS',
        );
      }
      throw err;
    }
  }
}
