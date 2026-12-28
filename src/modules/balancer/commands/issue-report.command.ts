import { Injectable } from '@nestjs/common';
import type { ButtonInteraction, ModalSubmitInteraction } from 'discord.js';
import type { ZodError } from 'zod';
import { t } from '../../../i18n';
import { ButtonClick } from '../../discord/decorators/button.decorator';
import { ISSUE_PAGE_BUTTON_ID } from '../balancer.constants';
import { zodIssueLines } from '../dto/balancer-input.schema';
import { buildPagerRow, clampPage } from '../views/pager.view';

const PAGE_SIZE = 8;
const MAX_STORED_REPORTS = 100;

interface IssueReport {
  intro: string;
  lines: string[];
}

/** Private, paged replies listing what is wrong with submitted data. */
@Injectable()
export class IssueReportCommand {
  private readonly reports = new Map<string, IssueReport>();

  async reply(
    interaction: ModalSubmitInteraction,
    intro: string,
    error: ZodError,
  ): Promise<void> {
    const report = { intro, lines: zodIssueLines(error) };
    const page = buildReportPage(report, 0);

    if (interaction.deferred) await interaction.editReply(page);
    else await interaction.reply({ ...page, ephemeral: true });

    if (report.lines.length > PAGE_SIZE) {
      const message = await interaction.fetchReply();
      this.remember(message.id, report);
    }
  }

  @ButtonClick(ISSUE_PAGE_BUTTON_ID)
  async handlePage(interaction: ButtonInteraction): Promise<void> {
    const report = this.reports.get(interaction.message.id);
    if (!report) {
      await interaction.reply({
        content: t().validation.reportExpired,
        ephemeral: true,
      });
      return;
    }

    const page = Number(interaction.customId.split(':').pop());
    await interaction.update(buildReportPage(report, page));
  }

  private remember(messageId: string, report: IssueReport): void {
    this.reports.set(messageId, report);
    if (this.reports.size > MAX_STORED_REPORTS) {
      const [oldest] = this.reports.keys();
      this.reports.delete(oldest);
    }
  }
}

function buildReportPage({ intro, lines }: IssueReport, requestedPage: number) {
  const totalPages = Math.ceil(lines.length / PAGE_SIZE);
  const page = clampPage(requestedPage, totalPages);
  const start = page * PAGE_SIZE;
  const shown = lines.slice(start, start + PAGE_SIZE);
  const content = [intro, ...shown];
  if (totalPages > 1) {
    content.push(
      `*${t().validation.range(start + 1, start + shown.length, lines.length)}*`,
    );
  }

  return {
    content: content.join('\n'),
    components:
      totalPages > 1
        ? [buildPagerRow(ISSUE_PAGE_BUTTON_ID, page, totalPages)]
        : [],
  };
}
