/**
 * Lancement manuel de la purge des points de vente supprimés depuis au moins POS_PURGE_AFTER_DAYS jours (30).
 *
 *   npm run purge:pos              → purge et affiche le bilan
 *   npm run purge:pos -- --dry-run → liste seulement ce qui serait purgé, sans rien supprimer
 */
import 'reflect-metadata';
import * as dotenv from 'dotenv';
dotenv.config();

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { PosPurgeService } from './pos-purge.service';

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const purge = app.get(PosPurgeService);
    if (dryRun) {
      const { cutoff, list } = await purge.findExpired();
      console.log(`Supprimés le ${cutoff.toISOString()} ou avant (${purge.retentionDays} jours) : ${list.length} point(s) de vente.`);
      for (const p of list) console.log(` - ${p.id}  ${p.name}  (supprimé le ${new Date(p.deletedAt!).toISOString()})`);
      return;
    }
    const r = await purge.purge();
    console.log(`Purge (supprimés le ${r.cutoff} ou avant) : ${r.purged.length} purgé(s), ${r.failed.length} échec(s).`);
    for (const p of r.purged) {
      console.log(` ✓ ${p.name} (${p.id}) — plats ${p.dishes}, médias ${p.media}, signalements ${p.reports}, stats ${p.dailyStats}+${p.dishStats}`);
    }
    for (const f of r.failed) console.log(` ✗ ${f.id} — ${f.error}`);
    if (r.failed.length) process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main().catch((e) => {
  Logger.error(e);
  process.exit(1);
});
