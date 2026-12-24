import { Transform } from 'class-transformer';
import { IsInt, Min } from 'class-validator';
import { toInteger } from '../../common/transformers/to-integer.transform';
import { AuthContext } from '../../context/AuthContext';
import { useContext } from 'react';

export class AssignTechnicianDto {
  @Transform(toInteger)
  @IsInt()
  @Min(1)
  technicianId: number;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
