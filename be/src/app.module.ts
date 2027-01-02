import { randomUUID } from 'node:crypto'
import { type DynamicModule, Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { TypeOrmModule } from '@nestjs/typeorm'
import { LoggerModule } from 'nestjs-pino'
import { ENV, type Env } from './config/env'
import { databaseOptions } from './database/options'
import { AI_CLIENT } from './modules/ai/ai.client'
import { AiRepository } from './modules/ai/ai.repository'
import { AiService } from './modules/ai/ai.service'
import { OpenAiClient } from './modules/ai/openai.client'
import { AuditRepository } from './modules/audit/audit.repository'
import { AuditService } from './modules/audit/audit.service'
import { AuthController } from './modules/auth/auth.controller'
import { AuthGuard } from './modules/auth/auth.guard'
import { AuthRepository } from './modules/auth/auth.repository'
import { AuthRoute } from './modules/auth/auth.route'
import { AuthService } from './modules/auth/auth.service'
import { BANK_CLIENT } from './modules/bank/bank.client'
import { BankController } from './modules/bank/bank.controller'
import { BankRepository } from './modules/bank/bank.repository'
import { BankRoute } from './modules/bank/bank.route'
import { BankSchedule } from './modules/bank/bank.schedule'
import { BankService } from './modules/bank/bank.service'
import { SepayClient } from './modules/bank/sepay.client'
import { BillingController } from './modules/billing/billing.controller'
import { BillingRepository } from './modules/billing/billing.repository'
import { BillingRoute } from './modules/billing/billing.route'
import { BillingService } from './modules/billing/billing.service'
import { DraftsController } from './modules/drafts/drafts.controller'
import { DraftsRoute } from './modules/drafts/drafts.route'
import { DraftsService } from './modules/drafts/drafts.service'
import { ExpensesController } from './modules/expenses/expenses.controller'
import { ExpensesRepository } from './modules/expenses/expenses.repository'
import { ExpensesRoute } from './modules/expenses/expenses.route'
import { ExpensesService } from './modules/expenses/expenses.service'
import { HealthController } from './modules/health/health.controller'
import { HealthRepository } from './modules/health/health.repository'
import { HealthRoute } from './modules/health/health.route'
import { HealthService } from './modules/health/health.service'
import { ImportsController } from './modules/imports/imports.controller'
import { ImportsRepository } from './modules/imports/imports.repository'
import { ImportsRoute } from './modules/imports/imports.route'
import { ImportsService } from './modules/imports/imports.service'
import { InvoicesController } from './modules/invoices/invoices.controller'
import { InvoicesRepository } from './modules/invoices/invoices.repository'
import { InvoicesRoute } from './modules/invoices/invoices.route'
import { InvoicesService } from './modules/invoices/invoices.service'
import { LeasesController } from './modules/leases/leases.controller'
import { LeasesRepository } from './modules/leases/leases.repository'
import { LeasesRoute } from './modules/leases/leases.route'
import { LeasesSchedule } from './modules/leases/leases.schedule'
import { LeasesService } from './modules/leases/leases.service'
import { MetersRepository } from './modules/meters/meters.repository'
import { MetersService } from './modules/meters/meters.service'
import { MoveOutsController } from './modules/move-outs/move-outs.controller'
import { MoveOutsRepository } from './modules/move-outs/move-outs.repository'
import { MoveOutsRoute } from './modules/move-outs/move-outs.route'
import { MoveOutsService } from './modules/move-outs/move-outs.service'
import { OverviewController } from './modules/overview/overview.controller'
import { OverviewRepository } from './modules/overview/overview.repository'
import { OverviewRoute } from './modules/overview/overview.route'
import { OverviewService } from './modules/overview/overview.service'
import { PaymentsRepository } from './modules/payments/payments.repository'
import { PaymentsService } from './modules/payments/payments.service'
import { PricesController } from './modules/prices/prices.controller'
import { PricesRepository } from './modules/prices/prices.repository'
import { PricesRoute } from './modules/prices/prices.route'
import { PricesService } from './modules/prices/prices.service'
import { RoomsController } from './modules/rooms/rooms.controller'
import { RoomsRepository } from './modules/rooms/rooms.repository'
import { RoomsRoute } from './modules/rooms/rooms.route'
import { RoomsService } from './modules/rooms/rooms.service'
import { SessionsRepository } from './modules/sessions/sessions.repository'
import { SessionsService } from './modules/sessions/sessions.service'
import { SettingsController } from './modules/settings/settings.controller'
import { SettingsRepository } from './modules/settings/settings.repository'
import { SettingsRoute } from './modules/settings/settings.route'
import { SettingsService } from './modules/settings/settings.service'
import { TenantPageController } from './modules/tenant-page/tenant-page.controller'
import { TenantPageRoute } from './modules/tenant-page/tenant-page.route'
import { TenantPageService } from './modules/tenant-page/tenant-page.service'
import { TenantsRepository } from './modules/tenants/tenants.repository'
import { TenantsService } from './modules/tenants/tenants.service'
import { UsersController } from './modules/users/users.controller'
import { UsersRepository } from './modules/users/users.repository'
import { UsersRoute } from './modules/users/users.route'
import { UsersService } from './modules/users/users.service'

@Module({})
// biome-ignore lint/complexity/noStaticOnlyClass: a Nest module needs a class
export class AppModule {
  static with(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        TypeOrmModule.forRoot(databaseOptions(env.DATABASE_URL)),
        LoggerModule.forRoot({
          pinoHttp: {
            level: env.LOG_LEVEL,
            // Error pages show this ID, so that the matching log line can be found.
            genReqId: (_, response) => {
              const id = randomUUID().slice(0, 8)
              response.setHeader('X-Request-Id', id)
              return id
            },
            // A failed query carries its values, such as a phone number. Only what helps to find it is kept.
            serializers: {
              // Whoever knows the address of a bill can open it, so it stays out of the log.
              req: (req) => ({ ...req, url: req.url?.replace(/^\/h\/.+/, '/h/[hidden]'), params: undefined }),
              err: ({ type, message, stack, code, constraint }) => ({
                type,
                message,
                stack,
                code,
                constraint,
              }),
            },
            redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
            autoLogging: { ignore: (req) => req.url === '/api/health' },
          },
        }),
      ],
      // Nest calls the classes with HTTP decorators controllers. Here they are the routes.
      controllers: [
        AuthRoute,
        BankRoute,
        BillingRoute,
        DraftsRoute,
        ExpensesRoute,
        HealthRoute,
        ImportsRoute,
        InvoicesRoute,
        LeasesRoute,
        MoveOutsRoute,
        OverviewRoute,
        PricesRoute,
        RoomsRoute,
        SettingsRoute,
        TenantPageRoute,
        UsersRoute,
      ],
      providers: [
        { provide: ENV, useValue: env },
        {
          provide: AI_CLIENT,
          useFactory: () =>
            env.OPENAI_API_KEY && env.OPENAI_MODEL
              ? new OpenAiClient(env.OPENAI_API_KEY, env.OPENAI_MODEL, env.AI_TIMEOUT_SECONDS)
              : null,
        },
        AiRepository,
        AiService,
        { provide: APP_GUARD, useClass: AuthGuard },
        AuditRepository,
        AuditService,
        AuthController,
        AuthRepository,
        AuthService,
        {
          provide: BANK_CLIENT,
          useFactory: () => (env.SEPAY_API_KEY ? new SepayClient(env.SEPAY_API_KEY) : null),
        },
        BankController,
        BankRepository,
        BankSchedule,
        BankService,
        BillingController,
        BillingRepository,
        BillingService,
        DraftsController,
        DraftsService,
        ExpensesController,
        ExpensesRepository,
        ExpensesService,
        HealthController,
        HealthRepository,
        HealthService,
        ImportsController,
        ImportsRepository,
        ImportsService,
        InvoicesController,
        InvoicesRepository,
        InvoicesService,
        LeasesController,
        LeasesRepository,
        LeasesSchedule,
        LeasesService,
        MetersRepository,
        MetersService,
        MoveOutsController,
        MoveOutsRepository,
        MoveOutsService,
        OverviewController,
        OverviewRepository,
        OverviewService,
        PaymentsRepository,
        PaymentsService,
        PricesController,
        PricesRepository,
        PricesService,
        RoomsController,
        RoomsRepository,
        RoomsService,
        SessionsRepository,
        SessionsService,
        SettingsController,
        SettingsRepository,
        SettingsService,
        TenantPageController,
        TenantPageService,
        TenantsRepository,
        TenantsService,
        UsersController,
        UsersRepository,
        UsersService,
      ],
    }
  }
}
