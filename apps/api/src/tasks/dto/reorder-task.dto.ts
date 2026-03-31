import { IsNumber, Min } from 'class-validator';

export class ReorderTaskDto {
  @IsNumber()
  @Min(0)
  toPosition!: number;
}
