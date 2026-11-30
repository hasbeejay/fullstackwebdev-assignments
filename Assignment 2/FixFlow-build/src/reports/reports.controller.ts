import { Controller, Get } from '@nestjs/common';
import { AuthUser } from '../auth/auth-user.interface';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../storage/entities';
import { ReportsService } from './reports.service';

@Controller()
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.reportsService.dashboard(user);
  }

  @Get('reports/technicians')
  @Roles(Role.DISPATCHER)
  technicianReport() {
    return this.reportsService.technicianReport();
  }
}
