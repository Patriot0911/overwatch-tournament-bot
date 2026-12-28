import { t } from '../../../i18n';
import { ROLES, type RankDisplay } from '../balancer.constants';
import type { BalancerPlayerInput } from '../dto/balancer-input.schema';
import { formatRankCell } from './rank-display';
import { truncate } from './text';

// Phones wrap longer code block lines, which breaks the columns.
const MAX_ROW_WIDTH = 32;
const MAX_NAME_WIDTH = 16;
const MIN_NAME_WIDTH = 6;
const FENCE_OVERHEAD = '```\n\n```'.length;
const ROLE_HEADERS = { tank: 'TNK', damage: 'DPS', support: 'SUP' };

const textWidth = (text: string): number => [...text].length;

/** Keeps a name on one line and unable to close the code block. */
function codeBlockName(username: string): string {
  return username.replace(/`/g, "'").replace(/\s+/g, ' ').trim();
}

/** One row per player; rows that do not fit into `limit` are left out. */
export function buildPlayerTable(
  players: BalancerPlayerInput[],
  {
    rankDisplay,
    limit,
    firstNumber = 1,
  }: { rankDisplay: RankDisplay; limit: number; firstNumber?: number },
): { table: string; shown: number } {
  const cells = players.map((player) =>
    ROLES.map((role) => {
      const rating = player[role];
      return rating === undefined ? '·' : formatRankCell(rating, rankDisplay);
    }),
  );
  const cellWidths = ROLES.map((role, column) =>
    Math.max(
      ROLE_HEADERS[role].length,
      ...cells.map((playerCells) => playerCells[column].length),
    ),
  );
  const numberWidth = String(firstNumber + players.length - 1).length;

  const otherColumns =
    numberWidth + 1 + cellWidths.reduce((sum, width) => sum + width + 1, 0);
  const maxNameWidth = Math.max(
    MIN_NAME_WIDTH,
    Math.min(MAX_NAME_WIDTH, MAX_ROW_WIDTH - otherColumns),
  );
  const names = players.map((player) =>
    truncate(codeBlockName(player.username), maxNameWidth),
  );
  const nameHeader = t().list.playerColumn;
  const nameWidth = Math.max(
    MIN_NAME_WIDTH,
    ...[nameHeader, ...names].map(textWidth),
  );

  const row = (number: string, name: string, values: string[]): string =>
    [
      number.padStart(numberWidth),
      name + ' '.repeat(nameWidth - textWidth(name)),
      ...values.map((value, column) =>
        rankDisplay === 'number'
          ? value.padStart(cellWidths[column])
          : value.padEnd(cellWidths[column]),
      ),
    ]
      .join(' ')
      .trimEnd();

  const lines = [
    row(
      '#',
      nameHeader,
      ROLES.map((role) => ROLE_HEADERS[role]),
    ),
  ];
  let length = FENCE_OVERHEAD + lines[0].length;

  for (const [index, name] of names.entries()) {
    const line = row(String(firstNumber + index), name, cells[index]);
    if (length + line.length + 1 > limit) break;
    lines.push(line);
    length += line.length + 1;
  }

  return {
    table: `\`\`\`\n${lines.join('\n')}\n\`\`\``,
    shown: lines.length - 1,
  };
}
