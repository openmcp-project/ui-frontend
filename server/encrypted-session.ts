import fastifyCookie from '@fastify/cookie';
import secureSession from '@fastify/secure-session';
import fastifySession from '@fastify/session';
import fp from 'fastify-plugin';
import crypto from 'node:crypto';
import { ExpectedAuthError } from './auth/errors.js';

const isLocalDev = process.argv.includes('--local-dev');

// name of the request decorator this plugin exposes. Using request.encryptedSession can be used with set, get, clear delete
// functions and the encryption will then be handled in this plugin.
export const REQUEST_DECORATOR = 'encryptedSession';
// name of the request decorator of the secure-session library that stores its session data in an encrypted cookie on user side.
export const ENCRYPTED_COOKIE_REQUEST_DECORATOR = 'encryptedSessionInternal';
// name of the request decorator of the session library that is used as underlying store for this library.
export const UNDERLYING_SESSION_NAME_REQUEST_DECORATOR = 'underlyingSessionNotPerUserEncrypted';

// name of the secure-session cookie that stores the encryption key on user side (__Host- prefix in production prevents cookie tossing from subdomains).
export const ENCRYPTION_KEY_COOKIE_NAME = isLocalDev ? 'session-encryption-key' : '__Host-session-encryption-key';
// the key used to store the encryption key in the secure-session cookie on user side.
export const ENCRYPTED_COOKIE_KEY_ENCRYPTION_KEY = 'encryptionKey';
// name of the cookie that stores the session identifier on user side (__Host- prefix in production prevents cookie tossing from subdomains).
export const SESSION_COOKIE_NAME = isLocalDev ? 'session' : '__Host-session';

// Cookie attributes must match between set and clear — exported for logout cookie clearing
export const COOKIE_OPTIONS = isLocalDev
  ? { path: '/', httpOnly: true, sameSite: 'Lax', secure: false }
  : { path: '/', httpOnly: true, sameSite: 'None', partitioned: true, secure: true };

export interface EncryptedSessionData {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
  delete(key: string): void;
  clear(): void;
}

type MutationOptions = { regenerate?: boolean; destroy?: boolean };
const responseSessionLock = Symbol('responseSessionLock');

// @ts-ignore
async function encryptedSession(fastify) {
  const { COOKIE_SECRET, SESSION_SECRET } = fastify.config;
  const mutations = new Map<string, Promise<void>>();

  async function lock(sessionId: string) {
    const previous = mutations.get(sessionId);
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    mutations.set(sessionId, current);
    await previous;
    return () => {
      release();
      if (mutations.get(sessionId) === current) mutations.delete(sessionId);
    };
  }

  // Run before the session plugins can save or emit cookies from an obsolete request snapshot.
  fastify.addHook('onSend', async (request: any, reply: any) => {
    const session = request.session;
    if (!session?.sessionId || request[responseSessionLock]) return;
    const secureCookie = request[ENCRYPTED_COOKIE_REQUEST_DECORATOR];
    if (
      request.cookies?.[SESSION_COOKIE_NAME] &&
      request.cookies[SESSION_COOKIE_NAME] !== session.encryptedSessionId &&
      !session.isSaved() &&
      !session.isModified()
    ) {
      // Fastify otherwise emits a deletion cookie even for an unmodified replacement session.
      discardRequestSession(request);
      return;
    }
    if (!session.isSaved() && !session.isModified() && !secureCookie?.changed) return;
    const release = await lock(session.sessionId);
    try {
      if (session.get('encryptedStore') && !(await readStoredSession(request))) discardRequestSession(request);
      const releaseResponse = () => {
        reply.raw.off('close', releaseResponse);
        request[responseSessionLock] = undefined;
        release();
      };
      request[responseSessionLock] = releaseResponse;
      reply.raw.once('close', releaseResponse);
      if (reply.raw.destroyed) releaseResponse();
    } catch (error) {
      release();
      throw error;
    }
  });
  fastify.addHook('onResponse', async (request: any) => {
    request[responseSessionLock]?.();
    request[responseSessionLock] = undefined;
  });

  await fastify.register(fastifyCookie);

  // @fastify/secure-session expects maxAge in seconds; @fastify/session expects milliseconds
  const secureSessionCookieOptions = { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 24 }; // 24 hours in seconds
  const sessionCookieOptions = { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 1000 }; // 24 hours in ms

  fastify.register(secureSession, {
    secret: Buffer.from(COOKIE_SECRET, 'hex'),
    cookieName: ENCRYPTION_KEY_COOKIE_NAME,
    sessionName: ENCRYPTED_COOKIE_REQUEST_DECORATOR,
    cookie: secureSessionCookieOptions,
  });
  fastify.register(fastifySession, {
    secret: SESSION_SECRET,
    cookieName: SESSION_COOKIE_NAME,
    cookie: sessionCookieOptions,
    rolling: false,
    saveUninitialized: false,
  });

  await fastify.decorateRequest(REQUEST_DECORATOR, {
    getter() {
      return createStore(this, lock);
    },
  });
}

export default fp(encryptedSession);

// @ts-ignore
function createStore(request, lock: (sessionId: string) => Promise<() => void>) {
  // The callback is synchronous so upstream I/O cannot block an account switch.
  async function mutate<T>(change: (session: EncryptedSessionData) => T, options: MutationOptions = {}): Promise<T> {
    const originalSession = request.session;
    if (!originalSession) throw expiredSession();
    const release = await lock(originalSession.sessionId);
    try {
      // Every request has its own Fastify snapshot. A destroyed ID must never be recreated.
      const stored = await readStoredSession(request);
      if (!stored && originalSession.get('encryptedStore')) {
        discardRequestSession(request);
        throw expiredSession();
      }
      if (stored) await request.session.reload();
      const data = readSessionData(request);
      let changed = false;
      const result = change({
        get: (key) => data[key],
        set: (key, value) => {
          data[key] = value;
          changed = true;
        },
        delete: (key) => {
          if (Object.hasOwn(data, key)) {
            delete data[key];
            changed = true;
          }
        },
        clear: () => {
          const keys = Object.keys(data);
          if (keys.length > 0) {
            for (const key of keys) delete data[key];
            changed = true;
          }
        },
      });
      if (options.destroy) {
        await request.session.destroy();
        return result;
      }
      if (!changed && !options.regenerate) return result;
      let encryptionKey = getUserEncryptionKeyFromUserCookie(request);
      if (options.regenerate) await request.session.regenerate();
      if (!encryptionKey || options.regenerate) {
        encryptionKey = generateSecureEncryptionKey().toString('base64');
        setUserEncryptionKeyIntoUserCookie(request, encryptionKey);
      }
      request.session.set(
        'encryptedStore',
        encryptSymetric(JSON.stringify(data), Buffer.from(encryptionKey, 'base64')),
      );
      await request.session.save();
      return result;
    } finally {
      release();
    }
  }

  return {
    get: (key: string) => readSessionData(request)[key],
    set: (key: string, value: unknown) => mutate((session) => session.set(key, value)),
    delete: (key: string) => mutate((session) => session.delete(key)),
    clear: () => mutate((session) => session.clear()),
    regenerate: () => mutate(() => {}, { regenerate: true }),
    mutate,
  };
}

function expiredSession() {
  return new ExpectedAuthError('The original session is no longer active.', {
    code: 'session_expired',
    statusCode: 401,
    publicMessage: 'Session expired.',
  });
}

function discardRequestSession(request: any) {
  request.session = null;
  request[ENCRYPTED_COOKIE_REQUEST_DECORATOR].changed = false;
}

function readStoredSession(request: any): Promise<unknown> {
  return new Promise((resolve, reject) => {
    request.sessionStore.get(request.session.sessionStoreId, (error: unknown, session: unknown) => {
      if (error) reject(error);
      else resolve(session);
    });
  });
}

function readSessionData(request: any): Record<string, unknown> {
  const key = getUserEncryptionKeyFromUserCookie(request);
  const encrypted = request.session?.get('encryptedStore');
  if (!key || !encrypted) return {};
  try {
    return JSON.parse(decryptSymetric(encrypted.cipherText, encrypted.iv, encrypted.tag, Buffer.from(key, 'base64')));
  } catch {
    request.log.error({ plugin: 'encrypted-session' }, 'Failed to parse encrypted session store');
    return {};
  }
}

// @ts-ignore
function getUserEncryptionKeyFromUserCookie(request) {
  return request[ENCRYPTED_COOKIE_REQUEST_DECORATOR].get(ENCRYPTED_COOKIE_KEY_ENCRYPTION_KEY);
}

// @ts-ignore
function setUserEncryptionKeyIntoUserCookie(request, key) {
  request[ENCRYPTED_COOKIE_REQUEST_DECORATOR].set(ENCRYPTED_COOKIE_KEY_ENCRYPTION_KEY, key.toString('base64'));
}

// generates a secure encryption key for aes-256-gcm.
// Returns a buffer of 32 bytes (256 bits).
function generateSecureEncryptionKey() {
  // Generates a secure random encryption key of 32 bytes (256 bits)
  return crypto.randomBytes(32);
}

// uses authenticated symetric encryption (aes-256-gcm) to encrypt the plaintext with the key.
// If no adequate key is given, it throws an error
// The key needs to be 32bytes (256bits) as type buffer. Needs to be cryptographically secure random generated e.g. with `crypto.randomBytes(32)`
// it outputs cipherText (bas64 encoded string), the initialisation vector (iv) (hex string) and the authentication tag (hex string).
// @ts-ignore
function encryptSymetric(plaintext, key) {
  if (key == undefined) {
    throw new Error('Key must be provided');
  }
  if (key.length < 32) {
    throw new Error('Key must be at least 32 byte = 256 bits long');
  }

  if (!(key instanceof Buffer)) {
    throw new Error('Key must be a Buffer');
  }

  if (plaintext == undefined) {
    throw new Error('Plaintext must be provided');
  }

  if (typeof plaintext !== 'string') {
    throw new Error('Plaintext must be a string utf8 encoded');
  }

  if (!crypto.getCiphers().includes('aes-256-gcm')) {
    throw new Error('Cipher suite aes-256-gcm is not available');
  }

  // initialisation vector. Needs to be stored along the cipherText.
  // MUST NOT be reused and MUST be randomly generated for EVERY encryption operation. Otherwise using the same key would be insecure.
  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let cipherText = cipher.update(plaintext, 'utf8', 'base64');
  cipherText += cipher.final('base64');

  // the authentication tag is used to verify the integrity of the ciphertext (that it has not been tampered with).
  // stored alongside the ciphertext and iv as it can only be changed with the secret key
  const tag = cipher.getAuthTag();

  return {
    cipherText,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
  };
}

// uses authenticated symetric encryption (aes-256-gcm) to decrypt the ciphertext with the key.
// requires the ciphertext, the initialisation vector (iv)(hex string), the authentication tag (tag) (hex string)  and the key (buffer) to be provided.
//it thows an error if the decryption or tag verification fails
// @ts-ignore
function decryptSymetric(cipherText, iv, tag, key) {
  if (key == undefined) {
    throw new Error('Key must be provided');
  }
  if (key.length < 32) {
    throw new Error('Key must be at least 32 byte = 256 bits long');
  }

  if (!(key instanceof Buffer)) {
    throw new Error('Key must be a Buffer');
  }

  if (cipherText == undefined) {
    throw new Error('Ciphertext must be provided');
  }

  if (typeof cipherText !== 'string') {
    throw new Error('Ciphertext must be a string utf8 encoded');
  }

  if (!crypto.getCiphers().includes('aes-256-gcm')) {
    throw new Error('Cipher suite aes-256-gcm is not available');
  }

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));

  let decrypted = decipher.update(cipherText, 'base64', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}
