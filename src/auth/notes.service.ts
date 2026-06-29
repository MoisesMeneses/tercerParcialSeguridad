import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Note } from './entities/note.entity';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateNoteDto } from './dto/update-note.dto';

@Injectable()
export class NotesService {
  constructor(
    @InjectRepository(Note)
    private readonly noteRepository: Repository<Note>,
  ) {}

  // 1. Crear una nota vinculada al usuario autenticado
  async create(createNoteDto: CreateNoteDto, ownerId: string) {
    const note = this.noteRepository.create({
      ...createNoteDto,
      ownerId,
    });
    return this.noteRepository.save(note);
  }

  // 2. Listar ÚNICAMENTE las notas del usuario autenticado
  async findAll(ownerId: string) {
    return this.noteRepository.find({
      where: { ownerId },
      order: { createdAt: 'DESC' },
    });
  }

  // 3. Obtener una nota específica (Mitigación IDOR/BOLA)
  async findOne(id: string, ownerId: string) {
    // Buscamos la nota asegurando que tanto el ID de la nota como el ownerId coincidan
    const note = await this.noteRepository.findOne({ where: { id, ownerId } });

    // Si la nota es de otro usuario o no existe, devolvemos 404 de forma genérica
    // Requisito explícito de la sección 5.5: "no se debe filtrar la existencia del recurso"
    if (!note) {
      throw new NotFoundException(
        'La nota solicitada no existe o no tienes permisos para acceder a ella.',
      );
    }
    return note;
  }

  // 4. Actualizar una nota propia
  async update(id: string, updateNoteDto: UpdateNoteDto, ownerId: string) {
    const note = await this.findOne(id, ownerId); // Reutiliza la validación anti-IDOR

    Object.assign(note, updateNoteDto);
    return this.noteRepository.save(note);
  }

  // 5. Eliminar una nota propia
  async remove(id: string, ownerId: string) {
    const note = await this.findOne(id, ownerId); // Reutiliza la validación anti-IDOR
    await this.noteRepository.remove(note);
    return { message: 'Nota eliminada exitosamente.' };
  }
}
