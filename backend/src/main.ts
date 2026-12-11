import 'reflect-metadata';
import * as dotenv from 'dotenv';
dotenv.config();

import { NestFactory } from '@nestjs/core';
import { ValidationPipe, BadRequestException, Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import * as path from 'path';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });

  // Les appels arrivent du serveur Next (BFF) qui transmet l'IP du client dans X-Forwarded-For :
  // en dev on fait confiance au loopback, en prod au premier proxy. Surchargeable par TRUST_PROXY.
  app.set(
    'trust proxy',
    process.env.TRUST_PROXY ?? (process.env.NODE_ENV === 'production' ? 1 : 'loopback'),
  );

  app.use(
    helmet({
      hsts:
        process.env.NODE_ENV === 'production'
          ? { maxAge: 31_536_000, includeSubDomains: true }
          : false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:4000',
    credentials: true,
  });

  const uploadDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
  app.useStaticAssets(uploadDir, { prefix: '/uploads/' });

  app.setGlobalPrefix('api/v1');

  app.useGlobalFilters(new GlobalExceptionFilter());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => {
        const messages = errors.flatMap((e) =>
          Object.values(e.constraints ?? {}),
        );
        // details : premier message par champ, pour afficher l'erreur sous le bon champ côté front.
        const details = Object.fromEntries(
          errors.map((e) => [e.property, Object.values(e.constraints ?? {})[0] ?? 'Valeur invalide.']),
        );
        return new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: messages,
          details,
          error: 'Erreur de validation',
        });
      },
    }),
  );

  app.enableShutdownHooks();

  const port = process.env.PORT ?? 4001;
  await app.listen(port);
  Logger.log(`OKARE API — http://localhost:${port}/api/v1`, 'Bootstrap');
}

bootstrap();
