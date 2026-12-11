import { SetMetadata } from '@nestjs/common';

export const AUTH_THROTTLE_KEY = 'authThrottle';

/**
 * Applique la limite stricte « auth » (THROTTLE_AUTH_LIMIT req / THROTTLE_AUTH_TTL) à la route.
 * Sans ce décorateur, seule la limite « default » s'applique (voir AppThrottleModule).
 */
export const AuthThrottle = () => SetMetadata(AUTH_THROTTLE_KEY, true);
