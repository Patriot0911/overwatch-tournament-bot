import { Module } from '@nestjs/common';
import { MapsModule } from '../maps/maps.module';
import { BalanceListSessionStore } from './balance-list-session.store';
import { BalanceChooserService } from './balance-chooser.service';
import { BalancerWorkerService } from './balancer-worker.service';
import { BalancerService } from './balancer.service';
import { BalanceManagerCommand } from './commands/balance-manager.command';
import { BalanceTeamsCommand } from './commands/balance-teams.command';
import { DevActionsCommand } from './commands/dev-actions.command';
import { EditBalanceListCommand } from './commands/edit-balance-list.command';
import { IssueReportCommand } from './commands/issue-report.command';
import { PublicBalancerCommand } from './commands/public-balancer.command';
import { ManagerAccessService } from './manager-access.service';
import { PublicListService } from './public-list.service';
import { SettingsCommand } from './commands/settings.command';
import { SetupBalanceListCommand } from './commands/setup-balance-list.command';

@Module({
  imports: [MapsModule],
  providers: [
    BalancerService,
    BalancerWorkerService,
    BalanceListSessionStore,
    PublicListService,
    BalanceChooserService,
    ManagerAccessService,
    IssueReportCommand,
    SetupBalanceListCommand,
    EditBalanceListCommand,
    PublicBalancerCommand,
    BalanceManagerCommand,
    DevActionsCommand,
    SettingsCommand,
    BalanceTeamsCommand,
  ],
  exports: [BalancerService],
})
export class BalancerModule {}
