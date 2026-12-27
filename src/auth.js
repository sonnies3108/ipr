import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const COST = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
export const MIN_PASSWORD = 12;

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const cleanEmail = (email) => email.trim().toLowerCase();

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password.normalize('NFC'), salt, 32, COST);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'hex'));
  return timingSafeEqual(await derive(password.normalize('NFC'), salt, 32, COST), key);
}

export function sameToken(a, b) {
  return typeof a === 'string' && typeof b === 'string'
    && timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
}

export function createAuth(db) {
  // Для невідомої пошти перевіряємо цей запис, щоб час відповіді не видавав, чи існує власник.
  const decoy = hashPassword(randomBytes(16).toString('hex'));

  return {
    // Створює власника або змінює пароль наявному. Старі входи при цьому скасовуються.
    async setOwner(email, password) {
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) throw new Error('Неправильна електронна пошта');
      if (password.length < MIN_PASSWORD) throw new Error(`Пароль має містити щонайменше ${MIN_PASSWORD} символів`);
      const hash = await hashPassword(password);
      db.transaction(() => {
        const { id } = db.prepare(`INSERT INTO users (email, password_hash) VALUES (?, ?)
          ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash RETURNING id`)
          .get(cleanEmail(email), hash);
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
      })();
    },

    async login(email, password, now = Date.now()) {
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail(email));
      const valid = await verifyPassword(password, user?.password_hash ?? await decoy);
      if (!user || !valid) return null;
      const token = randomBytes(32).toString('base64url');
      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)')
        .run(sha256(token), user.id, randomBytes(32).toString('base64url'), now + SESSION_MS);
      return { token, maxAge: SESSION_MS / 1000 };
    },

    session: (token, now = Date.now()) => (token
      ? db.prepare('SELECT user_id, csrf FROM sessions WHERE token_hash = ? AND expires_at > ?').get(sha256(token), now)
      : undefined),

    logout: (token) => db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token)),
  };
}
