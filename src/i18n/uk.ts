import type { ZodIssue } from 'zod';
import type { BalancerInputIssue } from '../modules/balancer/core/errors';
import type { Messages } from './en';

const pluralRules = new Intl.PluralRules('uk');

/** 1 гравець, 2 гравці, 5 гравців. */
function plural(count: number, one: string, few: string, many: string): string {
  const rule = pluralRules.select(count);
  if (rule === 'one') return one;
  return rule === 'few' ? few : many;
}

const players = (count: number): string =>
  plural(count, 'гравець', 'гравці', 'гравців');
const teams = (count: number): string =>
  plural(count, 'команда', 'команди', 'команд');

const buttons: Messages['buttons'] = {
  join: 'Долучитися',
  leave: 'Вийти',
  callManager: 'Керування',
  showFullList: 'Увесь список',
  addPlayer: 'Додати гравця',
  editList: 'Редагувати список',
  balance: 'Збалансувати',
  settings: 'Налаштування',
  dev: 'Службове',
  back: 'Назад',
  cancel: 'Скасувати',
  previous: 'Попередня',
  next: 'Наступна',
  refresh: 'Оновити',
  editRanks: 'Змінити ранги',
  removePlayer: 'Видалити гравця',
  confirmTeams: 'Підтвердити команди',
  nextGame: 'Наступна гра',
  undoConfirm: 'Скасувати підтвердження',
  undoLastGame: 'Скасувати останню гру',
  reroll: 'Перекинути',
  balanceAgain: 'Збалансувати ще раз',
  changeAlgorithm: 'Змінити алгоритм',
  changeComposition: 'Змінити склад',
  showRankNames: 'Показувати назви рангів',
  showNumbers: 'Показувати числа',
  copyJson: 'Скопіювати JSON',
  applyJson: 'Застосувати JSON',
  respawn: 'Опублікувати знову',
  setOwner: 'Змінити власника',
  endSession: 'Завершити сесію',
  endSessionConfirm: 'Так, завершити',
  randomMap: 'Випадкова мапа',
  anotherMap: 'Інша мапа',
  chooseMaps: 'Вибрати мапи',
  allStandardMaps: 'Усі стандартні мапи',
  closeRandomizer: 'Закрити рандомайзер',
};

const modes: Messages['modes'] = {
  accurate: 'Точний',
  best: 'Найкращий баланс',
  varied: 'Різноманітний',
  wide: 'Широкий',
  rotating: 'Випадковий склад',
};

const algorithms: Messages['algorithms'] = {
  guaranteed: {
    label: 'Гарантований',
    description:
      'Завжди знаходить команди, якщо вони можливі, і чергує гравців; баланс другорядний.',
  },
  'snake-draft': {
    label: 'Змійка',
    description:
      'Швидкий: сортує гравців кожної ролі за рейтингом і роздає командам змійкою.',
  },
  greedy: {
    label: 'Жадібний',
    description:
      'Найсильніші гравці першими йдуть до найслабшої команди з вільним місцем на їхній ролі.',
  },
  exhaustive: {
    label: 'Повний перебір',
    description:
      'Перевіряє всі варіанти й точно знаходить найкращий; лише для малих списків (2 команди по 5).',
  },
  'simulated-annealing': {
    label: 'Імітація відпалу',
    description:
      'Поступово покращує поділ, міняючи гравців місцями; підходить для списків будь-якого розміру.',
  },
};

const roles: Messages['roles'] = {
  tank: 'Танк',
  damage: 'ДПС',
  support: 'Підтримка',
};

const TYPE_NAMES: Record<string, string> = {
  array: 'масив',
  boolean: 'логічне значення',
  integer: 'ціле число',
  float: 'дробове число',
  null: 'null',
  number: 'число',
  object: "об'єкт",
  string: 'рядок',
};

const typeName = (type: string): string => TYPE_NAMES[type] ?? type;

function describeZodIssue(issue: ZodIssue): string {
  switch (issue.code) {
    case 'invalid_type':
      return issue.received === 'undefined'
        ? "Обов'язкове поле"
        : `Очікується ${typeName(issue.expected)}, отримано ${typeName(issue.received)}`;
    case 'unrecognized_keys':
      return `Невідомі ключі: ${issue.keys.map((key) => `'${key}'`).join(', ')}`;
    case 'invalid_union':
      return 'Некоректне значення';
    case 'too_small': {
      const limit = `${issue.inclusive ? 'щонайменше' : 'більше ніж'} ${issue.minimum}`;
      if (issue.type === 'array')
        return `Кількість елементів має бути ${limit}`;
      if (issue.type === 'string')
        return `Кількість символів має бути ${limit}`;
      return `Число має бути ${limit}`;
    }
    default:
      return issue.message;
  }
}

function describeBalancerIssue(issue: BalancerInputIssue): string {
  switch (issue.code) {
    case 'invalid-composition':
      return `Кількість гравців на ролі «${roles[issue.role]}» має бути цілим невід'ємним числом`;
    case 'invalid-role-weight':
      return `Вага ролі «${roles[issue.role]}» має бути додатним числом`;
    case 'empty-composition':
      return 'Склад команди порожній';
    case 'invalid-team-count':
      return 'teamCount має бути цілим числом, не меншим за 2';
    case 'not-enough-players':
      return `Замало гравців (команд: ${issue.teamCount}, гравців у команді: ${issue.teamSize}): потрібно щонайменше ${issue.teamCount * issue.teamSize}, є ${issue.playerCount}`;
    case 'not-enough-for-role':
      return `Замало гравців на роль «${roles[issue.role]}»: потрібно ${issue.needed}, є ${issue.available}`;
    case 'roles-conflict':
      return 'З обраними ролями не вдається заповнити всі місця одночасно: якусь роль можуть грати лише ті, хто потрібен на іншій';
    case 'unsupported-pool':
      return `Алгоритм «${algorithms[issue.algorithm].label}» не підтримує список такого розміру`;
    case 'no-variety':
      return `Алгоритм «${algorithms[issue.algorithm].label}» не вміє давати різноманітні результати`;
    case 'search-timeout':
      return 'Пошук тривав задовго. Спробуйте інший алгоритм.';
  }
}

export const uk: Messages = {
  buttons,
  modes,
  algorithms,
  roles,

  commands: {
    ping: 'Перевірити, чи працює бот, і дізнатися затримку',
    setupBalancer: 'Створити балансер і підготувати список гравців',
    setupBalancerImport: 'Спершу вставити JSON-масив гравців',
    balanceTeams: 'Поділити гравців на команди за рейтингами на ролях',
    balanceTeamsAlgorithm: `Алгоритм балансування (типово: ${algorithms['simulated-annealing'].label})`,
    setupMaps: 'Вибрати, які мапи можуть випасти в цьому каналі',
    randomMap: 'Вибрати випадкову мапу з мап цього каналу',
  },

  common: {
    pong: (latency) => `Pong! Затримка: ${latency} мс`,
    unexpectedError:
      'Щось пішло не так, дію могло бути не завершено. Спробуйте ще раз.',
    sessionExpired: 'Сесія завершилася. Виконайте /setup-balancer ще раз.',
    managersOnly:
      'Керувати цим балансером можуть лише адміністратори та його власник.',
    playerNotFound: 'Гравця не знайдено, можливо, список змінився.',
    emptyList: 'Список порожній.',
    notInList: 'Вас немає у списку.',
    alreadyInList: (discordId) =>
      `Гравець ${discordId} уже у списку. Щоб змінити ранги, натисніть «${buttons.editList}».`,
  },

  forms: {
    joinTitle: 'Долучитися до списку',
    updateRanksTitle: 'Оновити свої ранги',
    addPlayerTitle: 'Додати гравця',
    editRanksTitle: (username) => `Ранги: ${username}`,
    discordId: 'Discord ID',
    username: "Ім'я користувача",
    setupTitle: 'Створити балансер',
    balanceTeamsTitle: 'Збалансувати команди',
    playersJson: 'JSON гравців',
    playersJsonReplace: 'JSON гравців (замінить увесь список)',
    optionsJson: "JSON опцій (необов'язково)",
    applyJsonTitle: 'Застосувати JSON',
    compositionTitle: 'Склад команди',
    playersPerTeam: {
      tank: 'Танків у команді',
      damage: 'ДПС у команді',
      support: 'Гравців підтримки в команді',
    },
    teamCount: 'Команд (порожньо = якомога більше)',
  },

  validation: {
    formRejected: 'Форму не збережено:',
    invalidJson: 'Некоректний JSON. Перевірте формат і спробуйте ще раз.',
    invalidJsonUnchanged: 'Некоректний JSON. Список не змінено.',
    invalidPlayersJson:
      'Некоректний JSON гравців. Перевірте формат і спробуйте ще раз.',
    invalidOptionsJson:
      'Некоректний JSON опцій. Перевірте формат і спробуйте ще раз.',
    invalidPlayers: 'Некоректні дані гравців:',
    invalidPlayersUnchanged: 'Некоректні дані гравців, список не змінено:',
    invalidOptions: 'Некоректні опції:',
    compositionRejected: 'Склад не змінено:',
    invalidRank:
      'Некоректний ранг: потрібне додатне ціле число або ранг Overwatch англійською (наприклад, "Gold 3", "Emerald 1", "Champion")',
    discordIdTooLong: 'Задовгий discordId',
    noRoles: 'Потрібно вказати хоча б одну роль: tank, damage або support',
    duplicateIds: 'Значення discordId мають бути унікальними',
    wholeNumber: (min, max) => `має бути цілим числом від ${min} до ${max}`,
    emptyTeam: 'У команді має бути хоча б один гравець',
    issue: describeZodIssue,
    range: (from, to, total) => `Помилки ${from}–${to} з ${total}`,
    reportExpired: 'Цей звіт більше не доступний. Надішліть дані ще раз.',
  },

  balancerIssue: describeBalancerIssue,

  list: {
    title: 'Список гравців',
    endedTitle: 'Список гравців · сесію завершено',
    movedTitle: 'Список гравців · перенесено',
    moved: (url) =>
      `Цей балансер опубліковано знову нижче в каналі.\n[Перейти до актуального повідомлення](${url})`,
    fullTitle: (page, total) => `Увесь список · сторінка ${page} з ${total}`,
    summary: (count, roleCounts) =>
      `**${count}** ${players(count)} · можуть грати ${roleCounts}`,
    empty: 'Немає гравців.',
    emptyPublic: `Гравців ще немає. Натисніть **${buttons.join}**, щоб записатися.`,
    more: (count) => `…і ще ${count} ${players(count)}`,
    playerColumn: 'Гравець',
    selectPlayer: 'Виберіть гравця, щоб змінити або видалити',
    composition: (teamSize, roleCounts) =>
      `Гравців у команді: **${teamSize}** (${roleCounts})`,
  },

  availability: {
    pending: 'Перевіряю, які команди можливі…',
    failed: 'Не вдалося перевірити, які команди можливі.',
    notEnough: (count) => `Замало гравців, потрібно хоча б на ${count} команди`,
    possible: (count, maxTeams) =>
      count < maxTeams
        ? `Команд: **${count}** з **${maxTeams}** можливих`
        : `Можливо команд: **${count}**`,
    bench: (count) => `на лаві: **${count}**`,
    tooManyWanted: (wanted, maxTeams) =>
      `Бажано команд: **${wanted}**, можливо лише **${maxTeams}**`,
    limit: (count, needed, available, roleNames) =>
      `Щоб було ${count} ${teams(count)}, потрібно гравців${roleNames ? ` (${roleNames})` : ''}: **${needed}**, є **${available}**`,
    playFirst: (names, hidden) =>
      `Грають першими: ${names}${hidden > 0 ? ` і ще ${hidden}` : ''}`,
  },

  chooser: {
    title: 'Збалансувати команди',
    players: (count) => `**${count}** ${players(count)}`,
    pick: 'Виберіть алгоритм і режим',
    guaranteedHelp: `**${algorithms.guaranteed.label}**: завжди знаходить команди, щоразу з іншим складом`,
    accurateHelp: `**${modes.accurate}**: один найкращий знайдений поділ`,
    variedHelp: (percent) =>
      `**${modes.varied}**: випадковий серед різних поділів, гірших за найкращий не більше ніж на ${percent}`,
    wideHelp: (percent) => `**${modes.wide}**: те саме, але з межею ${percent}`,
    priorityHelp: (bestEmoji) =>
      `Хто раніше сидів на лаві, грає першим. Лише ${bestEmoji} **${modes.best}** цього не враховує.`,
    roleNeed: (role, needed, available) =>
      `${role}: потрібно **${needed}**, можуть грати **${available}**`,
    singleLineup: (count) =>
      `**${count}** ${teams(count)} можна зібрати лише одним складом: щоразу ті самі люди на тих самих ролях.`,
    fewerTeams: 'Виберіть менше команд, щоб було більше варіантів.',
    variety: (lineups, lineupsText, splits, splitsText) =>
      `${lineupsText} ${plural(lineups, 'склад', 'склади', 'складів')} · ${splitsText} ${plural(splits, 'поділ', 'поділи', 'поділів')} на команди`,
    randomPick: (percent) =>
      `Випадковий поділ, гірший за найкращий не більше ніж на ${percent}`,
    bestDescription: 'Найрівніші команди, хоч би хто раніше сидів на лаві',
    algorithmPlaceholder: 'Виберіть алгоритм і режим',
    teams: (count) => `${count} ${teams(count)}`,
    upToTeams: (count) => `Команд: не більше ніж ${count}`,
    maxTeams: (count) => `Якомога більше команд (${count})`,
    unknownChoice: 'Невідомий вибір алгоритму.',
    unknownAlgorithm: (name) => `Невідомий алгоритм «${name}».`,
  },

  result: {
    title: 'Збалансовані команди',
    metrics: (score, total, roleSpread, stars) =>
      `Оцінка **${score}** · різниця загалом **${total}** · за ролями **${roleSpread}** · за найсильнішими **${stars}**`,
    variety: (count, tolerance, bestScore) =>
      `Вибрано 1 з **${count}** ${plural(count, 'різного поділу', 'різних поділів', 'різних поділів')} у межах **${tolerance}** від найкращої оцінки (**${bestScore}**)`,
    tryWide: `Лише один поділ настільки близький. Спробуйте режим **${modes.wide}**, щоб було більше варіантів.`,
    priorityIgnored: 'Хто раніше сидів на лаві, не враховано.',
    priority: (played, total) =>
      `Враховано балів пріоритету: **${played}** з **${total}**`,
    hiddenTeams: (count) => `Не вмістилося команд: ${count}.`,
    team: (number, rating) => `Команда ${number} · ${rating}`,
    bench: (count) => `Лава · ${count}`,
    confirmed:
      'Підтверджено й опубліковано: наступного разу гравці з лави грають першими',
    outdated: 'Ці команди застаріли. Збалансуйте ще раз перед підтвердженням.',
    playersMissing: (names) =>
      `Не підтверджено. Уже не у списку або не грають на призначеній ролі: ${names}. Збалансуйте ще раз, щоб отримати актуальні команди.`,
    postFailed:
      'Не вдалося опублікувати команди в цьому каналі, тому їх не підтверджено. Перевірте, чи може бот надсилати тут повідомлення та вбудований вміст, і спробуйте ще раз.',
    onlyLastUndo: 'Скасувати можна лише останню підтверджену гру.',
    postedTitle: 'Команди на гру',
    postedTitlePage: (page, total) => `Команди на гру · ${page} з ${total}`,
    map: (map) => `Мапа: ${map}`,
    cancelledTitle: 'Команди скасовано',
    cancelled: 'Менеджер відкликав ці команди. Зачекайте на нові.',
  },

  settings: {
    title: 'Налаштування',
    teams: (limit) =>
      `Команд: **${limit === undefined ? 'якомога більше' : `не більше ніж ${limit}`}**`,
    ranksAsNumbers: 'Ранги показано **числами**',
    ranksAsNames: 'Ранги показано **назвами**',
  },

  dev: {
    title: 'Службові дії',
    owner: (mention) => `Власник: ${mention ?? '*невідомо*'}`,
    players: (count) => `**${count}** ${players(count)} у списку`,
    copyJsonHelp: `**${buttons.copyJson}**: показати поточний список як JSON`,
    applyJsonHelp: `**${buttons.applyJson}**: замінити весь список JSON-масивом`,
    respawnHelp: `**${buttons.respawn}**: надіслати балансер унизу каналу й закрити старе повідомлення`,
    setOwnerHelp: `**${buttons.setOwner}**: вибрати, хто керує балансером, крім адміністраторів`,
    endSessionHelp: `**${buttons.endSession}**: закрити публічне повідомлення й видалити список (з підтвердженням)`,
    pickOwner:
      'Виберіть, хто зможе керувати цим балансером (адміністратори можуть завжди).',
    pickOwnerWarning:
      'Якщо ви власник, але не адміністратор, то втратите доступ, щойно виберете когось іншого.',
    ownerPlaceholder: 'Виберіть нового власника',
    botOwner: 'Бот не може бути власником балансера.',
    transferredTitle: 'Власника змінено',
    transferred: (mention) => `Тепер цим балансером керує ${mention}.`,
    endTitle: 'Завершити сесію?',
    endWarning: (count) =>
      [
        'Що станеться:',
        `• з публічного повідомлення зникнуть кнопки **${buttons.join}**, **${buttons.leave}** і **${buttons.callManager}** (саме воно залишиться як остаточний список)`,
        `• список буде видалено (гравців: **${count}**)`,
        '',
        `**Цю дію не можна скасувати.** Якщо список ще може знадобитися, спершу натисніть **${buttons.copyJson}**.`,
      ].join('\n'),
    endedTitle: 'Сесію завершено',
    ended: 'Публічне повідомлення закрито, список видалено.',
    respawnFailed:
      'Не вдалося надіслати нове повідомлення в цей канал. Перевірте, чи може бот надсилати тут повідомлення.',
    respawned: (url) => `Опубліковано знову: ${url}`,
    jsonAttached: 'Список задовгий для повідомлення, тому він у файлі.',
    applied: (count) => `Застосовано. Гравців у списку: ${count}.`,
  },

  maps: {
    title: (count) => `Мапи цього каналу · ${count}`,
    lastDrawn: (maps) => `Останні: ${maps}`,
    closedTitle: 'Мапи цього каналу · закрито',
    moved: 'Рандомайзер відкрито знову в новішому повідомленні цього каналу.',
    reopen: 'Щоб відкрити знову, виконайте `/setup-maps`.',
    all: (count) => `усі ${count}`,
    filterTitle: (count) => `Мапи для гри · ${count}`,
    filterHelp:
      'Позначте типи мап у першому меню. Щоб прибрати окремі мапи, відкрийте їхній тип у другому. Зміни діють одразу.',
    typesPlaceholder: 'Типи мап для гри',
    customOnly: 'Немає у швидкій та рейтинговій грі, лише для власних ігор',
    detailsPlaceholder: 'Вибрати окремі мапи типу…',
    mapsOf: (mode) => `Мапи ${mode}`,
    inPool: (enabled, total) => `Вибрано ${enabled} з ${total}`,
    noMaps: (mode) => `Немає мап ${mode}`,
    closed: 'Рандомайзер мап закрито.',
    lastMap: 'Має залишитися хоча б одна мапа.',
    drawerOnly:
      'Змінити мапу можуть лише той, хто її вибрав, той, хто налаштував мапи, та адміністратори.',
    managersOnly:
      'Користуватися цим рандомайзером можуть лише адміністратори та той, хто його створив.',
    inactive:
      'Цей рандомайзер мап більше не активний. Виконайте /setup-maps ще раз.',
  },
};
