import { Global, Module } from '@nestjs/common';
import { ScopeService } from './scope.service';
import { MediaOwnerGuard } from './media-owner.guard';

/** Contrôle de périmètre (OKARE_SPEC.md 5.3), disponible dans tous les modules. */
@Global()
@Module({
  providers: [ScopeService, MediaOwnerGuard],
  exports: [ScopeService, MediaOwnerGuard],
})
export class ScopeModule {}
