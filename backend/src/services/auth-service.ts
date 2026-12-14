import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import type { createDatabase } from '../config/database.js';
import type { AuthUser, LoginRequest, SignupRequest } from '../shared/index.js';
import { AppError } from '../utils/app-error.js';

type Database = ReturnType<typeof createDatabase>;

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, salt, 64);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

async function verifyPassword(password: string, stored: string) {
  const [algorithm, salt, hash] = stored.split('$');
  if (algorithm !== 'scrypt' || !salt || !hash) return false;
  const derived = await scryptAsync(password, salt, Buffer.from(hash, 'hex').length);
  const expected = Buffer.from(hash, 'hex');
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

export function toAuthUser(user: {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt.toISOString(),
  };
}

export class AuthService {
  constructor(private readonly db: Database) {}

  async signup(input: SignupRequest) {
    const email = input.email.trim().toLowerCase();
    const existing = await this.db.user.findUnique({ where: { email } });
    if (existing)
      throw new AppError('An account with that email already exists', 409, 'EMAIL_IN_USE');

    const passwordHash = await hashPassword(input.password);
    const user = await this.db.user.create({
      data: { id: randomUUID(), email, name: input.name.trim(), passwordHash },
    });
    const token = await this.createSession(user.id);
    return { user: toAuthUser(user), token };
  }

  async login(input: LoginRequest) {
    const email = input.email.trim().toLowerCase();
    const user = await this.db.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(input.password, user.passwordHash)))
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');

    const token = await this.createSession(user.id);
    return { user: toAuthUser(user), token };
  }

  async verifySession(token: string) {
    const tokenHash = hashToken(token);
    const now = new Date();
    const session = await this.db.session.findFirst({
      where: { tokenHash, expiresAt: { gt: now } },
      include: { user: true },
    });
    if (!session) {
      await this.db.session.deleteMany({ where: { tokenHash, expiresAt: { lte: now } } });
      return null;
    }
    return { token, user: toAuthUser(session.user) };
  }

  async logout(token: string) {
    await this.db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  private async createSession(userId: string) {
    const token = randomBytes(32).toString('base64url');
    await this.db.session.create({
      data: {
        id: randomUUID(),
        userId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
    });
    return token;
  }
}
