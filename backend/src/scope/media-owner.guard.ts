import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { MediaOwner } from '@/entities/media.entity';
import { ScopeService } from './scope.service';

/**
 * Vérifie le propriétaire visé par /media/…/:ownerType/:ownerId.
 * C'est un guard (et non un appel dans la route) pour refuser AVANT que l'intercepteur n'écrive le fichier sur le disque.
 */
@Injectable()
export class MediaOwnerGuard implements CanActivate {
  constructor(private readonly scope: ScopeService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    await this.scope.assertMediaOwner(req.user, req.params.ownerType as MediaOwner, req.params.ownerId);
    return true;
  }
}
