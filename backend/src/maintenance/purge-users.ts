/**
 * Lancement manuel du cycle de vie des comptes :
 *  1. bloqués depuis au moins USER_BLOCKED_DELETE_AFTER_DAYS jours (60) → supprimés (deletedAt) ;
 *  2. supprimés depuis au moins USER_PURGE_AFTER_DAYS jours (30) → effacés définitivement.
 *
 *   npm run purge:users              → applique et affiche le bilan
 *   npm run purge:users -- --dry-run → liste seulement les comptes concernés, sans rien modifier
 */
import 'reflect-metadata';
import * as dotenv from 'dotenv';
dotenv.config();

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { UserPurgeService } from './user-purge.service';

const iso = (d: Date | null) => (d ? new Date(d).toISOString() : '—');

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const service = app.get(UserPurgeService);
    if (dryRun) {
      const c = await service.findCandidates();
      console.log(`Bloqués le ${c.blockedCutoff.toISOString()} ou avant (${service.blockedDays} jours) → à supprimer : ${c.blocked.length}`);
      for (const u of c.blocked) console.log(` - ${u.id}  ${u.role}  (bloqué le ${iso(u.blockedAt)})`);
      console.log(`Supprimés le ${c.purgeCutoff.toISOString()} ou avant (${service.retentionDays} jours) → à effacer : ${c.expired.length}`);
      for (const u of c.expired) console.log(` - ${u.id}  ${u.role}  (supprimé le ${iso(u.deletedAt)})`);
      return;
    }
    const r = await service.run();
    console.log(`Bloqués le ${r.blockedCutoff} ou avant → ${r.softDeleted.length} compte(s) supprimé(s).`);
    for (const id of r.softDeleted) console.log(` ✓ ${id}`);
    console.log(`Supprimés le ${r.purgeCutoff} ou avant → ${r.purged.length} compte(s) effacé(s).`);
    for (const u of r.purged) {
      console.log(` ✓ ${u.id} (${u.role}) — avis ${u.reviews}, signalements ${u.reports}, revendications ${u.claimRequests}, médias ${u.media}`);
    }
    for (const f of r.failed) console.log(` ✗ ${f.id} [${f.step}] — ${f.error}`);
    if (r.failed.length) process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main().catch((e) => {
  Logger.error(e);
  process.exit(1);
});
