import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';

@Injectable()
export class RefreshTokenStrategy extends PassportStrategy(
  Strategy,
  'jwt-refresh',
) {
  constructor(private configService: ConfigService) {
    // 1. Extraemos la configuración en una constante 'any' para saltar el bug de tipos
    const strategyOptions: any = {
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => {
          return req?.cookies?.refreshToken || null;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey:
        configService.get<string>('JWT_REFRESH_SECRET') ??
        'fallback_secret_key',
      passReqToCallback: true,
    };

    // 2. Se lo pasamos limpio a la clase padre
    super(strategyOptions);
  }

  // 3. Tu función de validación (el 'req' va de primero obligatoriamente)
  async validate(req: Request, payload: { sub: string; email: string }) {
    const refreshToken = req?.cookies?.refreshToken;
    return { id: payload.sub, email: payload.email, refreshToken };
  }
}
