import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { join, dirname, relative, sep, isAbsolute } from 'path';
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

  /**
   * Supprime le dossier d'un média (`<ownerType>/<uuid>/original.ext` → `<ownerType>/<uuid>/`).
   * Sécurité : refuse tout dossier qui ne serait pas propre à un seul média (racine des uploads, dossier
   * d'un type comme `pos/`, ou chemin hors des uploads), pour ne jamais effacer les fichiers d'autres médias.
   */
  async delete(key: string): Promise<void> {
    try {
      const dir = dirname(join(this.uploadDir, key));
      const rel = relative(this.uploadDir, dir);
      if (!rel || rel.startsWith('..') || isAbsolute(rel) || rel.split(sep).length < 2) {
        this.logger.warn(`Suppression ignorée : « ${key} » n'est pas dans un dossier propre au média.`);
        return;
      }
      await rm(dir, { recursive: true, force: true });
    } catch (error) {
      this.logger.error(`Erreur suppression fichier ${key}`, error);
    }
  }
}
