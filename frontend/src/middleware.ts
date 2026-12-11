/**
 * Transmet le chemin demandé (en-tête `x-okare-path`) aux layouts serveur, pour que les gardes d'accès
 * (/seller, /dashboard) renvoient vers `/login?next=<page demandée>`. Aucun contrôle ici : le rôle vient de
 * l'API (`getMe`), lu dans lib/auth-guard.ts.
 */
import { NextResponse, type NextRequest } from 'next/server';

const PATH_HEADER = 'x-okare-path';

export function middleware(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set(PATH_HEADER, req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ['/seller/:path*', '/dashboard/:path*'] };
