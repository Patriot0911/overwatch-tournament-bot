import { BalanceChooserService } from '../../../src/modules/balancer/balance-chooser.service';
import { BalanceListSessionStore } from '../../../src/modules/balancer/balance-list-session.store';
import type { BalancerWorkerService } from '../../../src/modules/balancer/balancer-worker.service';
import { BalancerService } from '../../../src/modules/balancer/balancer.service';
import { BalanceManagerCommand } from '../../../src/modules/balancer/commands/balance-manager.command';
import { DevActionsCommand } from '../../../src/modules/balancer/commands/dev-actions.command';
import { EditBalanceListCommand } from '../../../src/modules/balancer/commands/edit-balance-list.command';
import { IssueReportCommand } from '../../../src/modules/balancer/commands/issue-report.command';
import { PublicBalancerCommand } from '../../../src/modules/balancer/commands/public-balancer.command';
import { SettingsCommand } from '../../../src/modules/balancer/commands/settings.command';
import { SetupBalanceListCommand } from '../../../src/modules/balancer/commands/setup-balance-list.command';
import { ManagerAccessService } from '../../../src/modules/balancer/manager-access.service';
import { MapRandomizerService } from '../../../src/modules/maps/map-randomizer.service';
import { PublicListService } from '../../../src/modules/balancer/public-list.service';

/** Does the work in the test's own thread. */
export function inlineWorker(): BalancerWorkerService {
  const service = new BalancerService();
  const worker: Pick<BalancerWorkerService, 'analyze' | 'balance'> = {
    analyze: (players, composition) =>
      Promise.resolve(service.analyzePool(players, composition)),
    // `then` turns a thrown error into a rejection.
    balance: (players, options) =>
      Promise.resolve().then(() => service.balanceTeams(players, options)),
  };
  return worker as BalancerWorkerService;
}

/** Every handler class, wired the way the module does it. */
export function createPanel(worker = inlineWorker()) {
  const store = new BalanceListSessionStore();
  const access = new ManagerAccessService(store);
  const report = new IssueReportCommand();
  const publicList = new PublicListService(store, worker);
  const chooser = new BalanceChooserService(
    store,
    publicList,
    new BalancerService(),
  );

  const mapRandomizers = new MapRandomizerService();

  return {
    store,
    mapRandomizers,
    publicList,
    commands: {
      edit: new EditBalanceListCommand(store, access, publicList, report),
      setup: new SetupBalanceListCommand(store, access, publicList, report),
      balance: new BalanceManagerCommand(
        store,
        access,
        worker,
        publicList,
        chooser,
        mapRandomizers,
      ),
      settings: new SettingsCommand(store, access, publicList, chooser, report),
      dev: new DevActionsCommand(store, access, publicList, report),
      join: new PublicBalancerCommand(store, access, publicList, report),
    },
  };
}
