import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { join, dirname } from 'path';
import { mkdirSync, existsSync } from 'fs';
import { rm } from 'fs/promises';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  readonly uploadDir: string;

  constructor(private readonly config: ConfigService) {
    this.uploadDir = this.config.get<string>('UPLOAD_DIR')
      || join(process.cwd(), 'uploads');
  }

  ensureDir(dir: string): void {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  }

  async delete(key: string): Promise<void> {
    try {
      const dir = dirname(join(this.uploadDir, key));
      await rm(dir, { recursive: true, force: true });
    } catch (error) {
      this.logger.error(`Erreur suppression fichier ${key}`, error);
    }
  }
}
