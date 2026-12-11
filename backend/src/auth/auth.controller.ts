import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { ForgotPasswordDto, LoginDto, RegisterDto, UpdateMeDto } from './dto/auth.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import { AuthThrottle } from './decorators/auth-throttle.decorator';
import type { AuthUser, RequestMeta } from './auth.types';

/** En-tête envoyé par le serveur Next : identifiant d'appareil (cookie okare_device). */
const DEVICE_HEADER = 'x-okare-device';

function meta(req: Request): RequestMeta {
  const device = req.headers[DEVICE_HEADER];
  return {
    ip: req.ip ?? null,
    userAgent: req.headers['user-agent'] ?? null,
    deviceId: typeof device === 'string' ? device : null,
  };
}

/**
 * Authentification — /api/v1/auth
 *
 * POST register · POST login · POST logout · POST forgot-password  (public sauf logout)
 * GET me · PATCH me · DELETE me                                     (connecté)
 *
 * login/register renvoient { token, me } : le serveur Next garde le jeton en cookie httpOnly
 * et le renvoie en `Authorization: Bearer` sur les appels suivants.
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}

  @Post('register')
  @AuthThrottle()
  register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.service.register(dto, meta(req));
  }

  @Post('login')
  @HttpCode(200)
  @AuthThrottle()
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.service.login(dto, meta(req));
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  logout(@CurrentUser() user: AuthUser) {
    return this.service.logout(user.sessionId);
  }

  @Post('forgot-password')
  @HttpCode(200)
  @AuthThrottle()
  forgotPassword(@Body() _dto: ForgotPasswordDto) {
    return this.service.forgotPassword();
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMe(@CurrentUser() user: AuthUser) {
    return this.service.getMe(user);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateMeDto) {
    return this.service.updateMe(user, dto);
  }

  @Delete('me')
  @UseGuards(JwtAuthGuard)
  deleteMe(@CurrentUser() user: AuthUser) {
    return this.service.deleteMe(user);
  }
}
