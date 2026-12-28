import type { PoolAnalysis } from '../core/pool-analysis';

export type AnalysisState =
  | { status: 'pending' }
  | { status: 'ready'; analysis: PoolAnalysis }
  | { status: 'failed' };
