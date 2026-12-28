import type { RankDisplay } from '../balancer.constants';
import { formatRankShort } from '../rank-parser';

export function formatRankCell(rating: number, display: RankDisplay): string {
  return display === 'number' ? String(rating) : formatRankShort(rating);
}
