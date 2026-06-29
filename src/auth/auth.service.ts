import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import * as argon2 from 'argon2';
import { User } from './entities/user.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly tokenRepository: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(registerDto: RegisterDto) {
    const { email, password } = registerDto;

    const existingUser = await this.userRepository.findOne({
      where: { email },
    });
    if (existingUser) {
      throw new BadRequestException(
        'El correo electrónico ya está registrado.',
      );
    }

    const passwordHash = await argon2.hash(password);

    const user = this.userRepository.create({ email, passwordHash });
    await this.userRepository.save(user);

    return {
      id: user.id,
      email: user.email,
      createdAt: user.createdAt,
    };
  }

  async validateUser(loginDto: LoginDto) {
    const { email, password } = loginDto;
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new UnauthorizedException('Credenciales inválidas.');

    const isPasswordValid = await argon2.verify(user.passwordHash, password);
    if (!isPasswordValid)
      throw new UnauthorizedException('Credenciales inválidas.');

    return user;
  }

  // Generación simultánea de ambos tokens
  async generateTokens(userId: string, email: string) {
    const payload = { sub: userId, email };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret:
        this.configService.get<string>('JWT_ACCESS_SECRET') ??
        'fallback_access',
      expiresIn: (this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ??
        '15m') as any,
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret:
        this.configService.get<string>('JWT_REFRESH_SECRET') ??
        'fallback_refresh',
      expiresIn: (this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ??
        '7d') as any,
    });

    return { accessToken, refreshToken };
  }

  // Persistencia de la sesión en base de datos (Bloque Avanzado inicial)
  async saveRefreshToken(userId: string, token: string, userAgent: string) {
    const hashedToken = await argon2.hash(token);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // Expira en 7 días según el .env

    const session = this.tokenRepository.create({
      userId,
      hashedToken,
      userAgent,
      expiresAt,
    });

    await this.tokenRepository.save(session);
  }

  // Seteo seguro de la cookie httpOnly
  setCookie(res: Response, token: string) {
    res.cookie('refreshToken', token, {
      httpOnly: true,
      secure: false, // Cambiar a true en producción si usas HTTPS
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 días en milisegundos
      path: '/auth', // Acotado solo a las rutas de autenticación exigido en la sección 6.5
    });
  }
  // 1. Lógica crítica de Refresh, Rotación y Detección de Reúso
  async refreshSession(
    userId: string,
    email: string,
    plainRefreshToken: string,
    res: Response,
  ) {
    // Buscar todas las sesiones activas del usuario
    const activeSessions = await this.tokenRepository.find({
      where: { userId },
    });

    let currentSession: RefreshToken | null = null;

    // Identificar cuál sesión de la BD coincide con el token que nos están mandando
    for (const session of activeSessions) {
      const isMatch = await argon2.verify(
        session.hashedToken,
        plainRefreshToken,
      );
      if (isMatch) {
        currentSession = session;
        break;
      }
    }

    // 🚨 DETECCIÓN DE REÚSO (Brecha de Seguridad / Robo de Token)
    // Si Passport validó la firma del JWT pero no encontramos ninguna sesión activa con ese hash,
    // significa que este token ya fue rotado (sobrescrito) o revocado previamente.
    if (!currentSession || currentSession.revoked) {
      // Castigo inmediato exigido por la sección 6.3: Revocar ABSOLUTAMENTE TODAS las sesiones del usuario
      await this.tokenRepository.update({ userId }, { revoked: true });
      throw new UnauthorizedException(
        'Alerta de seguridad: Intento de reúso detectado. Todas las sesiones han sido revocadas.',
      );
    }

    // 2. ROTACIÓN: Generar un nuevo par de tokens
    const tokens = await this.generateTokens(userId, email);

    // Actualizar la sesión actual en la base de datos con el nuevo hash del token rotado
    currentSession.hashedToken = await argon2.hash(tokens.refreshToken);
    currentSession.expiresAt = new Date();
    currentSession.expiresAt.setDate(currentSession.expiresAt.getDate() + 7);
    await this.tokenRepository.save(currentSession);

    // Re-inyectar la nueva cookie con el token actualizado
    this.setCookie(res, tokens.refreshToken);

    return { accessToken: tokens.accessToken };
  }

  // 2. Revocar sesión actual (Logout)
  async logout(userId: string, plainRefreshToken: string, res: Response) {
    const activeSessions = await this.tokenRepository.find({
      where: { userId, revoked: false },
    });

    for (const session of activeSessions) {
      const isMatch = await argon2.verify(
        session.hashedToken,
        plainRefreshToken,
      );
      if (isMatch) {
        // Marcamos como revocada en el servidor
        session.revoked = true;
        await this.tokenRepository.save(session);
        break;
      }
    }

    // Limpiar la cookie del cliente
    res.clearCookie('refreshToken', { path: '/auth' });
    return { message: 'Sesión cerrada exitosamente.' };
  }

  // 3. Listar sesiones activas del usuario
  async getActiveSessions(userId: string) {
    const sessions = await this.tokenRepository.find({
      where: { userId, revoked: false },
      select: {
        id: true,
        userAgent: true,
        createdAt: true,
        expiresAt: true,
      },
      order: { createdAt: 'DESC' },
    });

    return sessions.map((s) => ({
      sessionId: s.id,
      userAgent: s.userAgent,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
    }));
  }
}
