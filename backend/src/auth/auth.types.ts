import { Role, User } from '@/entities/user.entity';

/** Utilisateur injecté dans req.user par JwtStrategy, avec l'id de la session du jeton. */
export type AuthUser = User & { sessionId: string };

/** Contexte de la requête utilisé pour créer une session. */
export interface RequestMeta {
  ip: string | null;
  userAgent: string | null;
  deviceId: string | null;
}

/**
 * Profil du compte connecté — exactement le type `Me` du front (frontend/src/lib/api/dto.ts).
 * `roles` est un tableau d'un seul élément : la base stocke un rôle unique, le front attend un tableau.
 */
export interface Me {
  id: string;
  phoneMasked: string;
  phoneVerified: boolean;
  email: string | null;
  fullName: string | null;
  role: Role;
  roles: Role[];
  homeZoneId: string | null;
  homeZoneName: string | null;
  budgetMaxXof: number | null;
  notifyFavorites: boolean;
  askFollowUp: boolean;
  notifyNews: boolean;
  createdAt: string;
  hasGoogle: boolean;
  stats: { contacts: number; favorites: number; reviews: number };
}

/** Réponse de login / register : le jeton (gardé par le serveur Next en cookie httpOnly) et le profil. */
export interface AuthResult {
  token: string;
  me: Me;
}
