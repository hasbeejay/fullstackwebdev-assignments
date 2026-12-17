import { Controller, Get } from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../storage/entities';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /** Dispatcher-only helper used when choosing a technician to assign. */
  @Get('technicians')
  @Roles(Role.DISPATCHER)
  listTechnicians() {
    return this.usersService.listTechnicians();
  }
}
