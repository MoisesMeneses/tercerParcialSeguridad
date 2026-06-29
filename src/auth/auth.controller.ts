import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Res,
  Req,
} from '@nestjs/common';
import { Response, Request } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { Get, UseGuards } from '@nestjs/common';
import { AccessJwtGuard } from './guards/access-jwt.guard';
import { RefreshJwtGuard } from './guards/refresh-jwt.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    // 1. Validar las credenciales
    const user = await this.authService.validateUser(loginDto);

    // 2. Generar tokens independientes
    const tokens = await this.authService.generateTokens(user.id, user.email);

    // 3. Persistir la sesión en BD (Bloque Avanzado)
    const userAgent = req.headers['user-agent'] || 'Desconocido';
    await this.authService.saveRefreshToken(
      user.id,
      tokens.refreshToken,
      userAgent,
    );

    // 4. Inyectar la Cookie httpOnly
    this.authService.setCookie(res, tokens.refreshToken);

    // 5. Responder con el Access Token (La contraseña o hash nunca se exponen)
    return {
      accessToken: tokens.accessToken,
      user: {
        id: user.id,
        email: user.email,
      },
    };
  }
  // Endpoint: Renovar el Access Token usando el Refresh Token de la Cookie
  @UseGuards(RefreshJwtGuard)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    // req.user viene cargado desde nuestra RefreshTokenStrategy
    return this.authService.refreshSession(
      req.user.id,
      req.user.email,
      req.user.refreshToken,
      res,
    );
  }

  // Endpoint: Logout (Revoca la sesión del lado del servidor)
  @UseGuards(RefreshJwtGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    return this.authService.logout(req.user.id, req.user.refreshToken, res);
  }

  // Endpoint: Obtener los datos del perfil del usuario autenticado
  @UseGuards(AccessJwtGuard)
  @Get('me')
  async getMe(@Req() req: any) {
    return {
      id: req.user.id,
      email: req.user.email,
    };
  }

  // Endpoint: Listar las sesiones activas del dispositivo
  @UseGuards(AccessJwtGuard)
  @Get('sessions')
  async getSessions(@Req() req: any) {
    return this.authService.getActiveSessions(req.user.id);
  }
}
