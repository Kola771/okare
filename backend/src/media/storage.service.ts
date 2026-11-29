import {
  Injectable,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';
import * as path from 'path';
import * as fs from 'fs/promises';
import { randomUUID } from 'crypto';

export interface ImageVariants {
  original: string;
  large: string;
  medium: string;
  thumb: string;
}

export interface ProcessedImage {
  key: string;
  variants: ImageVariants;
  width: number;
  height: number;
}

const SIZES = {
  large: 1200,
  medium: 600,
  thumb: 150,
} as const;

/**
 * Service de stockage local d'images.
 *
 * - Convertit en WebP (qualité 85 %) et génère 3 variantes (large 1200, medium 600, thumb 150 px).
 * - Stocke dans le dossier uploads/{folder}/{uuid}/ sur le disque local.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly uploadDir: string;

  constructor(private readonly config: ConfigService) {
    this.uploadDir = this.config.get<string>('UPLOAD_DIR')
      || path.join(process.cwd(), 'uploads');
  }

  /** Compresse l'image, génère les variantes et les stocke sur le disque. */
  async processAndStore(
    file: Express.Multer.File,
    folder: string,
  ): Promise<ProcessedImage> {
    try {
      const id = randomUUID();
      const ext = '.webp';
      const dir = path.join(this.uploadDir, folder, id);
      await fs.mkdir(dir, { recursive: true });

      const metadata = await sharp(file.buffer).metadata();
      const width = metadata.width ?? 0;
      const height = metadata.height ?? 0;

      const originalPath = path.join(dir, `original${ext}`);
      await sharp(file.buffer)
        .webp({ quality: 85 })
        .toFile(originalPath);

      const variants: ImageVariants = {
        original: `${folder}/${id}/original${ext}`,
        large: '',
        medium: '',
        thumb: '',
      };

      for (const [name, maxWidth] of Object.entries(SIZES)) {
        const variantPath = path.join(dir, `${name}${ext}`);
        await sharp(file.buffer)
          .resize(maxWidth, undefined, { withoutEnlargement: true })
          .webp({ quality: 80 })
          .toFile(variantPath);
        variants[name as keyof typeof SIZES] = `${folder}/${id}/${name}${ext}`;
      }

      return {
        key: `${folder}/${id}/original${ext}`,
        variants,
        width,
        height,
      };
    } catch (error) {
      this.logger.error('Erreur lors du traitement de l\'image', error);
      throw new InternalServerErrorException('Impossible de traiter cette image.');
    }
  }

  /** Supprime le dossier complet d'une image (original + variantes). */
  async delete(key: string): Promise<void> {
    try {
      const dir = path.dirname(path.join(this.uploadDir, key));
      await fs.rm(dir, { recursive: true, force: true });
    } catch (error) {
      this.logger.error(`Erreur lors de la suppression du fichier ${key}`, error);
    }
  }

  /** Retourne le chemin absolu du dossier d'uploads. */
  getUploadDir(): string {
    return this.uploadDir;
  }
}
