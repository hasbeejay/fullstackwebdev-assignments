import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { LifecycleTraceInterceptor } from '../common/interceptors/lifecycle-trace.interceptor';
import { PositiveIntPipe } from '../common/pipes/positive-int.pipe';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import { RequestsService } from './requests.service';

@Controller('requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @Get()
  list(@Query() query: ListRequestsQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.requestsService.list(query, user);
  }

  /**
   * Instrumented protected route used for the lifecycle evidence:
   * middleware -> guard -> interceptor -> pipe -> controller/service -> interceptor.
   */
  @Get(':id')
  @UseInterceptors(LifecycleTraceInterceptor)
  getOne(@Param('id', PositiveIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.requestsService.getDetails(id, user);
  }

  @Post()
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateRequestDto, @CurrentUser() user: AuthenticatedUser) {
    return this.requestsService.create(dto, user);
  }

  @Patch(':id')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  update(
    @Param('id', PositiveIntPipe) id: number,
    @Body() dto: UpdateRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.update(id, dto, user);
  }

  @Post(':id/cancel')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  cancel(@Param('id', PositiveIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.requestsService.cancel(id, user);
  }

  @Post(':id/assign')
  @Roles(Role.DISPATCHER)
  @HttpCode(HttpStatus.OK)
  assign(
    @Param('id', PositiveIntPipe) id: number,
    @Body() dto: AssignTechnicianDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.assign(id, dto, user);
  }

  @Post(':id/start')
  @Roles(Role.TECHNICIAN)
  @HttpCode(HttpStatus.OK)
  start(@Param('id', PositiveIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.requestsService.start(id, user);
  }

  @Post(':id/resolve')
  @Roles(Role.TECHNICIAN)
  @HttpCode(HttpStatus.OK)
  resolve(
    @Param('id', PositiveIntPipe) id: number,
    @Body() dto: ResolveRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.resolve(id, dto, user);
  }

  @Post(':id/close')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  close(@Param('id', PositiveIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.requestsService.close(id, user);
  }

  @Post(':id/reopen')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  reopen(
    @Param('id', PositiveIntPipe) id: number,
    @Body() dto: ReopenRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.reopen(id, dto, user);
  }

  @Post(':id/feedback')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.CREATED)
  submitFeedback(
    @Param('id', PositiveIntPipe) id: number,
    @Body() dto: SubmitFeedbackDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.submitFeedback(id, dto, user);
  }
}
