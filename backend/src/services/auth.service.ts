import { Prisma, User, UserRole } from '@prisma/client';
import { ConflictError, UnauthorizedError } from '../errors/AppError';
import { UserRepository } from '../repositories/user.repository';
import { signAccessToken } from '../utils/jwt';
import { normalizeEmail } from '../utils/normalization';
import { hashPassword, verifyPassword } from '../utils/password';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

// Precomputed dummy bcrypt hash so missing-user login checks spend comparable CPU time
const DUMMY_PASSWORD_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8hN6P8P8b5e8f8K9z5b7F5R2xW2J2q';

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

  async login(input: LoginInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const user = await this.userRepository.findByEmail(email);

    const passwordMatches = await verifyPassword(
      input.password,
      user ? user.passwordHash : DUMMY_PASSWORD_HASH,
    );

    if (!user || !passwordMatches) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const token = signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: toSafeUser(user),
      token,
    };
  }
}
