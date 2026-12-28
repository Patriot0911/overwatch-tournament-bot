import type { ZodIssue } from 'zod';
import type { BalancerInputIssue } from '../modules/balancer/core/errors';

const plural = (count: number, one: string, many = `${one}s`): string =>
  count === 1 ? one : many;

const buttons = {
  join: 'Join',
  leave: 'Leave',
  callManager: 'Call Manager',
  showFullList: 'Show full list',
  addPlayer: 'Add Player',
  editList: 'Edit List',
  balance: 'Balance',
  settings: 'Settings',
  dev: 'Dev',
  back: 'Back',
  cancel: 'Cancel',
  previous: 'Previous',
  next: 'Next',
  refresh: 'Refresh',
  editRanks: 'Edit ranks',
  removePlayer: 'Remove player',
  confirmTeams: 'Confirm teams',
  nextGame: 'Next game',
  undoConfirm: 'Undo confirm',
  undoLastGame: 'Undo last game',
  reroll: 'Re-roll',
  balanceAgain: 'Balance again',
  changeAlgorithm: 'Change algorithm',
  changeComposition: 'Change composition',
  showRankNames: 'Show rank names',
  showNumbers: 'Show numbers',
  copyJson: 'Copy JSON',
  applyJson: 'Apply JSON',
  respawn: 'Respawn',
  setOwner: 'Set owner',
  endSession: 'End session',
  endSessionConfirm: 'Yes, end session',
  randomMap: 'Random map',
  anotherMap: 'Another map',
  chooseMaps: 'Choose maps',
  allStandardMaps: 'All standard maps',
  closeRandomizer: 'Close randomizer',
};

const modes = {
  accurate: 'Accurate',
  best: 'Best balance',
  varied: 'Varied',
  wide: 'Wide',
  rotating: 'Random line-up',
};

const algorithms = {
  guaranteed: {
    label: 'Guaranteed',
    description:
      'Always finds teams if any exist and rotates who plays; balance comes second.',
  },
  'snake-draft': {
    label: 'Snake draft',
    description:
      'Fast baseline: sort each role pool by rating, deal to teams in snake order.',
  },
  greedy: {
    label: 'Greedy',
    description:
      'Greedy: most valuable role-weighted player first, to the weakest team with a free slot in that role.',
  },
  exhaustive: {
    label: 'Exhaustive',
    description:
      'Checks every bench choice, split and role placement; provably optimal, only for small pools (e.g. 2 teams of 5).',
  },
  'simulated-annealing': {
    label: 'Simulated annealing',
    description:
      'Simulated annealing over swaps and 3-cycles, seeded from greedy; scales to any pool size.',
  },
};

export const en = {
  buttons,
  modes,
  algorithms,
  roles: { tank: 'Tank', damage: 'Damage', support: 'Support' },

  commands: {
    ping: 'Check whether the bot is alive and see its latency',
    setupBalancer: 'Set up the balancer and prepare its list of players',
    setupBalancerImport: 'Paste a JSON array of players before setting up',
    balanceTeams: 'Balance players into teams based on their role ratings',
    balanceTeamsAlgorithm: 'Balancing algorithm (default: simulated-annealing)',
    setupMaps: 'Choose which maps can be drawn in this channel',
    randomMap: 'Draw a random map from the maps of this channel',
  },

  common: {
    pong: (latency: number) => `Pong! Latency: ${latency}ms`,
    unexpectedError:
      'Something went wrong, the action may not have been completed. Please try again.',
    sessionExpired: 'Session expired. Please run /setup-balancer again.',
    managersOnly:
      'Only administrators or the owner of this balancer can manage it.',
    playerNotFound: 'Player not found, the list may have changed.',
    emptyList: 'The list is empty.',
    notInList: 'You are not in the list.',
    alreadyInList: (discordId: string) =>
      `Player ${discordId} is already in the list. Use "${buttons.editList}" to change their ranks.`,
  },

  forms: {
    joinTitle: 'Join the balancer',
    updateRanksTitle: 'Update your ranks',
    addPlayerTitle: 'Add player',
    editRanksTitle: (username: string) => `Edit ranks: ${username}`,
    discordId: 'Discord ID',
    username: 'Username',
    setupTitle: 'Setup balancer',
    balanceTeamsTitle: 'Balance teams',
    playersJson: 'Players JSON',
    playersJsonReplace: 'Players JSON (replaces the whole list)',
    optionsJson: 'Options JSON (optional)',
    applyJsonTitle: 'Apply JSON',
    compositionTitle: 'Team composition',
    playersPerTeam: {
      tank: 'Tank players per team',
      damage: 'Damage players per team',
      support: 'Support players per team',
    },
    teamCount: 'Teams (empty = as many as possible)',
  },

  validation: {
    formRejected: 'The form was not saved:',
    invalidJson: 'Invalid JSON. Please check the format and try again.',
    invalidJsonUnchanged: 'Invalid JSON. The list was not changed.',
    invalidPlayersJson:
      'Invalid players JSON. Please check the format and try again.',
    invalidOptionsJson:
      'Invalid options JSON. Please check the format and try again.',
    invalidPlayers: 'Invalid players data:',
    invalidPlayersUnchanged: 'Invalid players data, the list was not changed:',
    invalidOptions: 'Invalid options:',
    compositionRejected: 'The composition was not changed:',
    invalidRank:
      'Invalid rank: expected a positive natural number or a valid Overwatch rank (e.g. "Gold 3", "Emerald 1", "Champion")',
    discordIdTooLong: 'discordId is too long',
    noRoles: 'At least one of tank, damage or support must be provided',
    duplicateIds: 'discordId values must be unique',
    wholeNumber: (min: number, max: number) =>
      `must be a whole number from ${min} to ${max}`,
    emptyTeam: 'A team needs at least one player',
    issue: (issue: ZodIssue): string => issue.message,
    range: (from: number, to: number, total: number) =>
      `Problems ${from}-${to} of ${total}`,
    reportExpired: 'This report is no longer available. Submit the data again.',
  },

  balancerIssue: (issue: BalancerInputIssue): string => {
    switch (issue.code) {
      case 'invalid-composition':
        return `Composition for ${issue.role} must be a non-negative integer`;
      case 'invalid-role-weight':
        return `Role weight for ${issue.role} must be a positive number`;
      case 'empty-composition':
        return 'Team composition is empty';
      case 'invalid-team-count':
        return 'teamCount must be an integer >= 2';
      case 'not-enough-players':
        return `Not enough players for ${issue.teamCount} teams of ${issue.teamSize}: need at least ${issue.teamCount * issue.teamSize}, got ${issue.playerCount}`;
      case 'not-enough-for-role':
        return `Not enough players who can play ${issue.role}: need ${issue.needed}, have ${issue.available}`;
      case 'roles-conflict':
        return "The players' role choices cannot fill every role slot together (some role is covered only by players who are needed elsewhere)";
      case 'unsupported-pool':
        return `Algorithm "${issue.algorithm}" cannot handle a pool of this size`;
      case 'no-variety':
        return `Algorithm "${issue.algorithm}" cannot produce varied results`;
      case 'search-timeout':
        return 'The search took too long. Try another algorithm.';
    }
  },

  list: {
    title: 'Balance list',
    endedTitle: 'Balance list · session ended',
    movedTitle: 'Balance list · moved',
    moved: (url: string) =>
      `This balancer was posted again further down the channel.\n[Jump to the current message](${url})`,
    fullTitle: (page: number, total: number) =>
      `Full list · page ${page} of ${total}`,
    summary: (count: number, roleCounts: string) =>
      `**${count}** ${plural(count, 'player')} · can play ${roleCounts}`,
    empty: 'No players.',
    emptyPublic: `No players yet. Press **${buttons.join}** to sign up.`,
    more: (count: number) => `…and ${count} more player(s)`,
    playerColumn: 'Player',
    selectPlayer: 'Select a player to edit or remove',
    composition: (teamSize: number, roles: string) =>
      `Team of **${teamSize}**: ${roles}`,
  },

  availability: {
    pending: 'Checking which teams are possible…',
    failed: 'Could not check which teams are possible.',
    notEnough: (teams: number) => `Not enough players for ${teams} teams`,
    possible: (teams: number, maxTeams: number) =>
      `**${teams}** ${teams < maxTeams ? `of **${maxTeams}** ` : ''}possible teams`,
    bench: (count: number) => `**${count}** on the bench`,
    tooManyWanted: (wanted: number, maxTeams: number) =>
      `**${wanted}** teams wanted, only **${maxTeams}** possible`,
    /** `roles` is missing when players of any role are meant. */
    limit: (teams: number, needed: number, available: number, roles?: string) =>
      `${teams} teams need **${needed}** ${roles ? `${roles} ` : ''}players, there are **${available}**`,
    playFirst: (names: string, hidden: number) =>
      `Play first: ${names}${hidden > 0 ? ` and ${hidden} more` : ''}`,
  },

  chooser: {
    title: 'Balance teams',
    players: (count: number) => `**${count}** players`,
    pick: 'Pick an algorithm and a mode',
    guaranteedHelp: `**${algorithms.guaranteed.label}**: always finds teams, a different line-up each time`,
    accurateHelp: `**${modes.accurate}**: the single best split found`,
    variedHelp: (percent: string) =>
      `**${modes.varied}**: a random pick among all distinct splits up to ${percent} off the best`,
    wideHelp: (percent: string) =>
      `**${modes.wide}**: the same, with up to ${percent} room`,
    priorityHelp: (bestEmoji: string) =>
      `Players who sat out before play first. Only ${bestEmoji} **${modes.best}** ignores that.`,
    roleNeed: (role: string, needed: number, available: number) =>
      `${role}: need **${needed}**, can play **${available}**`,
    singleLineup: (teams: number) =>
      `Only one line-up makes **${teams}** teams: the same people play the same roles every time.`,
    fewerTeams: 'Choose fewer teams for more variety.',
    /** Counts come with their short text, e.g. 12345 and "12k+". */
    variety: (
      lineups: number,
      lineupsText: string,
      splits: number,
      splitsText: string,
    ) =>
      `${lineupsText} ${plural(lineups, 'line-up')} · ${splitsText} ${plural(splits, 'team split')}`,
    randomPick: (percent: string) =>
      `Random pick among distinct splits up to ${percent} off the best`,
    bestDescription: 'The most even teams, whoever sat out before',
    algorithmPlaceholder: 'Choose algorithm and mode',
    teams: (count: number) => `${count} teams`,
    upToTeams: (count: number) => `Up to ${count} teams`,
    maxTeams: (count: number) => `As many teams as possible (${count})`,
    unknownChoice: 'Unknown algorithm choice.',
    unknownAlgorithm: (name: string) => `Unknown algorithm "${name}".`,
  },

  result: {
    title: 'Balanced teams',
    metrics: (score: number, total: number, roles: number, stars: number) =>
      `Score **${score}** · total spread **${total}** · roles **${roles}** · stars **${stars}**`,
    variety: (count: number, tolerance: number, bestScore: number) =>
      `Picked 1 of **${count}** distinct ${plural(count, 'split')} within **${tolerance}** of the best score (**${bestScore}**)`,
    tryWide: `Only one split is that close. Try **${modes.wide}** for more variety.`,
    priorityIgnored: 'Who sat out before was ignored.',
    priority: (played: number, total: number) =>
      `**${played}** of **${total}** priority points play`,
    hiddenTeams: (count: number) => `${count} more team(s) do not fit here.`,
    team: (number: number, rating: number) => `Team ${number} · ${rating}`,
    bench: (count: number) => `Bench · ${count}`,
    confirmed:
      'Confirmed and posted: players on the bench play first next time',
    outdated: 'These teams are outdated. Balance again before confirming.',
    playersMissing: (names: string) =>
      `Not confirmed: ${names} left or no longer plays the assigned role. Balance again to get current teams.`,
    postFailed:
      'Could not post the teams in this channel, so they are not confirmed. Check that the bot is allowed to send messages and embeds here, then try again.',
    onlyLastUndo: 'Only the last confirmed game can be undone.',
    postedTitle: 'Teams for the game',
    postedTitlePage: (page: number, total: number) =>
      `Teams for the game · ${page} of ${total}`,
    map: (map: string) => `Map: ${map}`,
    cancelledTitle: 'Teams cancelled',
    cancelled: 'A manager took these teams back. Wait for new ones.',
  },

  settings: {
    title: 'Settings',
    teams: (limit: number | undefined) =>
      `Teams: **${limit === undefined ? 'as many as possible' : `up to ${limit}`}**`,
    ranksAsNumbers: 'Ranks are shown as **numbers**',
    ranksAsNames: 'Ranks are shown as **names**',
  },

  dev: {
    title: 'Dev actions',
    owner: (mention: string | undefined) => `Owner: ${mention ?? '*unknown*'}`,
    players: (count: number) => `**${count}** player(s) in the list`,
    copyJsonHelp: `**${buttons.copyJson}**: post the current list as JSON`,
    applyJsonHelp: `**${buttons.applyJson}**: replace the whole list with a JSON array`,
    respawnHelp: `**${buttons.respawn}**: post the balancer again at the bottom of the channel and close the old message`,
    setOwnerHelp: `**${buttons.setOwner}**: choose who can manage this balancer besides admins`,
    endSessionHelp: `**${buttons.endSession}**: close the public message and discard the list (asks to confirm)`,
    pickOwner:
      'Pick the user who should be able to open the manager of this balancer (admins always can).',
    pickOwnerWarning:
      'If you are the owner and not an admin, you lose access once you pick someone else.',
    ownerPlaceholder: 'Select the new owner',
    botOwner: 'A bot cannot own the balancer.',
    transferredTitle: 'Ownership transferred',
    transferred: (mention: string) => `${mention} now manages this balancer.`,
    endTitle: 'End the session?',
    endWarning: (count: number) =>
      [
        'This will:',
        `• remove **${buttons.join}**, **${buttons.leave}** and **${buttons.callManager}** from the public message (it stays as the final list)`,
        `• discard the list of **${count}** player(s)`,
        '',
        `**This cannot be undone.** Use **${buttons.copyJson}** first if you may need the list again.`,
      ].join('\n'),
    endedTitle: 'Session ended',
    ended: 'The public message is now closed and the list was discarded.',
    respawnFailed:
      'Could not post a new message in this channel. Check that the bot is allowed to send messages here.',
    respawned: (url: string) => `Respawned: ${url}`,
    jsonAttached:
      'The list is too long for a message, so it is attached as a file.',
    applied: (count: number) => `Applied ${count} player(s).`,
  },

  maps: {
    title: (count: number) => `Maps of this channel · ${count}`,
    lastDrawn: (maps: string) => `Last drawn: ${maps}`,
    closedTitle: 'Maps of this channel · closed',
    moved: 'It was set up again in a newer message in this channel.',
    reopen: 'Run `/setup-maps` to open it again.',
    all: (count: number) => `all ${count}`,
    filterTitle: (count: number) => `Maps to play · ${count}`,
    filterHelp:
      'Tick the map types in the first menu. To drop single maps, open their type in the second one. Changes apply at once.',
    typesPlaceholder: 'Map types to play',
    customOnly: 'Not in Quick Play or Competitive, for custom games',
    detailsPlaceholder: 'Pick single maps of a type…',
    mapsOf: (mode: string) => `Maps of ${mode}`,
    inPool: (enabled: number, total: number) =>
      `${enabled} of ${total} in the pool`,
    noMaps: (mode: string) => `No ${mode} maps`,
    closed: 'The map randomizer is closed.',
    lastMap: 'At least one map must stay in the pool.',
    drawerOnly:
      'Only the person who drew this map, the person who set up the maps and administrators can change it.',
    managersOnly:
      'Only administrators or the person who set up this randomizer can use it.',
    inactive:
      'This map randomizer is no longer active. Please run /setup-maps again.',
  },
};

export type Messages = typeof en;
