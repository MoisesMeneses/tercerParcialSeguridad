import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateNoteDto {
  @IsString()
  @IsNotEmpty({ message: 'El título de la nota es requerido.' })
  @MaxLength(100, { message: 'El título no puede superar los 100 caracteres.' })
  title!: string;

  @IsString()
  @IsNotEmpty({ message: 'El contenido de la nota no puede estar vacío.' })
  content!: string;
}
