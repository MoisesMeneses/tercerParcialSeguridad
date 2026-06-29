import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    // 1. Carga de variables de entorno globales
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    // 2. Configuración asíncrona de conexión a PostgreSQL (ÚNICA E INTENSA)
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_NAME'),
        autoLoadEntities: true,
        synchronize: true, // Deja que TypeORM cree tus tablas automáticamente
      }),
    }),

    // 3. Tus módulos de la aplicación
    AuthModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
