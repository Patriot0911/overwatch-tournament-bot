import {
  DEFAULT_COMPOSITION,
  DEFAULT_RANK_DISPLAY,
  type RankDisplay,
  type RoleComposition,
} from './balancer.constants';

export interface SessionSettings {
  rankDisplay: RankDisplay;
  composition: RoleComposition;
  /** Wanted number of teams; as many as possible when missing. */
  teamCount?: number;
}

export const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  rankDisplay: DEFAULT_RANK_DISPLAY,
  composition: DEFAULT_COMPOSITION,
};
