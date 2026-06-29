import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { Note } from './note.entity'; // Ya que moviste note.entity a la misma carpeta
import { RefreshToken } from './refresh-token.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  passwordHash: string; // Guardará el hash generado con argon2

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => Note, (note) => note.owner)
  notes: Note[];

  @OneToMany(() => RefreshToken, (token) => token.user)
  refreshTokens: RefreshToken[];
}
