import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { NotesService } from './notes.service'; // Añadido
import { NotesController } from './notes.controller'; // Añadido
import { User } from './entities/user.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { Note } from './entities/note.entity'; // Añadido
import { AccessTokenStrategy } from './strategies/access-token.strategy';
import { RefreshTokenStrategy } from './strategies/refresh-token.strategy';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, RefreshToken, Note]), // Agregada la entidad Note aquí
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({}),
  ],
  providers: [
    AuthService,
    NotesService,
    AccessTokenStrategy,
    RefreshTokenStrategy,
  ], // Agregado NotesService
  controllers: [AuthController, NotesController], // Agregado NotesController
  exports: [PassportModule, AccessTokenStrategy, RefreshTokenStrategy],
})
export class AuthModule {}
