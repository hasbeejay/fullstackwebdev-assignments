import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth-user.interface';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../storage/entities';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { FeedbackDto } from './dto/feedback.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import { RequestsService } from './requests.service';

@Controller('requests')
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @Post()
  @Roles(Role.REQUESTER)
  create(@Body() dto: CreateRequestDto, @CurrentUser() user: AuthUser) {
    return this.requestsService.create(dto, user);
  }

  @Get()
  list(@Query() query: ListRequestsQueryDto, @CurrentUser() user: AuthUser) {
    return this.requestsService.list(query, user);
  }

  @Get(':id')
  details(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requestsService.details(id, user);
  }

  @Patch(':id')
  @Roles(Role.REQUESTER)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRequestDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requestsService.update(id, dto, user);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @Roles(Role.REQUESTER)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requestsService.cancel(id, user);
  }

  @Post(':id/assign')
  @HttpCode(200)
  @Roles(Role.DISPATCHER)
  assign(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignTechnicianDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requestsService.assign(id, dto, user);
  }

  @Post(':id/start')
  @HttpCode(200)
  @Roles(Role.TECHNICIAN)
  start(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requestsService.start(id, user);
  }

  @Post(':id/resolve')
  @HttpCode(200)
  @Roles(Role.TECHNICIAN)
  resolve(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResolveRequestDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requestsService.resolve(id, dto, user);
  }

  @Post(':id/close')
  @HttpCode(200)
  @Roles(Role.REQUESTER)
  close(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requestsService.close(id, user);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  @Roles(Role.REQUESTER)
  reopen(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReopenRequestDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requestsService.reopen(id, dto, user);
  }

  @Post(':id/feedback')
  @Roles(Role.REQUESTER)
  feedback(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: FeedbackDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requestsService.submitFeedback(id, dto, user);
  }
}
