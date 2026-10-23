import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

/**
 * Encrypts private writing (journal text, moods, check-in answers, chats) before it reaches the database (AES-256-GCM).
 * Key: DATA_ENCRYPTION_KEY (any long random string). If it is missing in development we derive one from JWT_SECRET;
 * in production a missing key is an error, so private data is never stored unprotected by accident.
 */
@Injectable()
export class CryptoService {
  private readonly key: Buffer;
  constructor(config: ConfigService) {
    const k = config.get<string>('DATA_ENCRYPTION_KEY');
    if (!k && config.get('NODE_ENV') === 'production') throw new Error('DATA_ENCRYPTION_KEY must be set in production');
    if (!k) new Logger('Crypto').warn('DATA_ENCRYPTION_KEY not set: deriving a development key from JWT_SECRET');
    this.key = createHash('sha256').update(k ?? `dev:${config.get<string>('JWT_SECRET') ?? 'dev'}`).digest();
  }

  encrypt(value: unknown): string {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.key, iv);
    const data = Buffer.concat([c.update(JSON.stringify(value), 'utf8'), c.final()]);
    return `v1.${iv.toString('base64')}.${c.getAuthTag().toString('base64')}.${data.toString('base64')}`;
  }

  decrypt<T>(blob: string): T {
    const [v, iv, tag, data] = blob.split('.');
    if (v !== 'v1') throw new Error('Unknown format');
    const d = createDecipheriv('aes-256-gcm', this.key, Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8')) as T;
  }
}

@Global()
@Module({ providers: [CryptoService], exports: [CryptoService] })
export class CryptoModule {}
