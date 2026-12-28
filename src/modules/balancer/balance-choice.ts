import {
  ALGORITHM_NAMES,
  VARIETY_LEVELS,
  type AlgorithmName,
  type VarietyLevel,
} from './balancer.constants';

/**
 * `rotating` is the only mode of algorithms that are random by design. `best`
 * ignores who sat out before; every other mode lets those players play first.
 */
export type BalanceMode = 'accurate' | 'best' | 'rotating' | VarietyLevel;

export const BEST_BALANCE: BalanceChoice = {
  algorithm: 'simulated-annealing',
  mode: 'best',
};

export interface BalanceChoice {
  algorithm: AlgorithmName;
  mode: BalanceMode;
}

const SEPARATOR = '.';

/** Fits into a select value or a button custom id (no colons). */
export function encodeChoice({ algorithm, mode }: BalanceChoice): string {
  return mode === 'accurate' ? algorithm : `${algorithm}${SEPARATOR}${mode}`;
}

/** Whether running the same choice again may give other teams. */
export function isRandomChoice({ mode }: BalanceChoice): boolean {
  return mode !== 'accurate' && mode !== 'best';
}

export function parseChoice(value: string): BalanceChoice | undefined {
  const [algorithm, mode = 'accurate'] = value.split(SEPARATOR);

  const isAlgorithm = (ALGORITHM_NAMES as readonly string[]).includes(
    algorithm,
  );
  const isMode =
    ['accurate', 'best', 'rotating'].includes(mode) || mode in VARIETY_LEVELS;
  if (!isAlgorithm || !isMode) return undefined;

  return { algorithm: algorithm as AlgorithmName, mode: mode as BalanceMode };
}
