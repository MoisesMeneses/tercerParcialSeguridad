import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Configuración de validación estricta exigida
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Remueve propiedades que no tengan decoradores en el DTO
      forbidNonWhitelisted: true, // Lanza error si se envían propiedades no permitidas
      transform: true, // Transforma automáticamente los tipos de datos en los DTOs
    }),
  );

  // Middleware obligatorio para manejar las cookies httpOnly del Refresh Token
  app.use(cookieParser());

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Aplicación ejecutándose en el puerto: ${port}`);
}
bootstrap();
