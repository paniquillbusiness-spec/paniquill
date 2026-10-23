import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { UPLOADS_DIR } from './uploads/uploads';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { AppModule } from './app.module';

/** In production, refuse to start with weak or missing secrets rather than run unsafely. */
function checkProductionSecrets() {
  if (process.env.NODE_ENV !== 'production') return;
  const problems: string[] = [];
  if ((process.env.JWT_SECRET ?? '').length < 24) problems.push('JWT_SECRET must be a random string of at least 24 characters');
  if ((process.env.DATA_ENCRYPTION_KEY ?? '').length < 24) problems.push('DATA_ENCRYPTION_KEY must be a random string of at least 24 characters');
  if (/change-me|change-this/i.test(`${process.env.JWT_SECRET}${process.env.DATA_ENCRYPTION_KEY}${process.env.ADMIN_PASSWORD}`)) problems.push('replace the example values (change-me...) in your .env');
  if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length < 12) problems.push('ADMIN_PASSWORD should be at least 12 characters');
  if (problems.length) { console.error('\nCannot start safely:\n - ' + problems.join('\n - ') + '\n'); process.exit(1); }
}

async function bootstrap() {
  checkProductionSecrets();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  // Behind a hosting proxy every visitor would otherwise share one IP and share one rate limit.
  // TRUST_PROXY = how many proxies sit in front of the API (Render + web server = 2; web server only = 1).
  app.set('trust proxy', Number(process.env.TRUST_PROXY ?? (process.env.NODE_ENV === 'production' ? 2 : 0)));
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.useStaticAssets(UPLOADS_DIR, { prefix: '/uploads', maxAge: '7d', setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff') });
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: (process.env.CORS_ORIGIN ?? 'http://localhost:4200').split(','),
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
}
bootstrap();
