import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
} from 'discord.js';
import { inPublicLocale, t } from '../../i18n';
import { MAP_CATALOG, MAP_MODES, modeOf, type MapMode } from './map-catalog';
import type { MapPool } from './map-pool';
import {
  ANOTHER_MAP_BUTTON_ID,
  MAP_CLOSE_BUTTON_ID,
  MAP_FILTER_BUTTON_ID,
  MAP_LIST_SELECT_ID,
  MAP_MODE_DETAILS_SELECT_ID,
  MAP_MODES_SELECT_ID,
  MAP_RESET_BUTTON_ID,
  MAPS_COLOR,
  RANDOM_MAP_BUTTON_ID,
} from './maps.constants';

const RECENT_MAPS_SHOWN = 5;

export function formatMap(map: string): string {
  const { emoji, label } = MAP_CATALOG[modeOf(map)];
  return `**${map}** · ${emoji} ${label}`;
}

/** One drawn map, posted as a message of its own. */
export function buildDrawnMapMessage(map: string) {
  return inPublicLocale(() => ({
    embeds: [baseEmbed(`🗺️ ${map}`).setDescription(modeLabel(modeOf(map)))],
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${ANOTHER_MAP_BUTTON_ID}:draw`)
          .setLabel(t().buttons.anotherMap)
          .setEmoji('🎲')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  }));
}

export function buildRandomizerMessage(pool: MapPool) {
  const recent = pool.recent(RECENT_MAPS_SHOWN);

  return inPublicLocale(() => ({
    embeds: [
      baseEmbed(`🗺️ ${t().maps.title(pool.size)}`).setDescription(
        [
          ...formatPool(pool),
          ...(recent.length > 0
            ? ['', t().maps.lastDrawn(recent.join(', '))]
            : []),
        ].join('\n'),
      ),
    ],
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${RANDOM_MAP_BUTTON_ID}:draw`)
          .setLabel(t().buttons.randomMap)
          .setEmoji('🎲')
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`${MAP_FILTER_BUTTON_ID}:open`)
          .setLabel(t().buttons.chooseMaps)
          .setEmoji('⚙️')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  }));
}

export function buildClosedRandomizerMessage(reason: 'moved' | 'closed') {
  return inPublicLocale(() => ({
    embeds: [
      baseEmbed(`🗺️ ${t().maps.closedTitle}`).setDescription(
        reason === 'moved' ? t().maps.moved : t().maps.reopen,
      ),
    ],
    components: [],
  }));
}

/** Private screen; `openMode` is the mode whose maps are listed. */
export function buildMapFilterMessage(pool: MapPool, openMode?: MapMode) {
  const rows: ActionRowBuilder<StringSelectMenuBuilder | ButtonBuilder>[] = [
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`${MAP_MODES_SELECT_ID}:${openMode ?? ''}`)
        .setPlaceholder(t().maps.typesPlaceholder)
        .setMinValues(1)
        .setMaxValues(MAP_MODES.length)
        .addOptions(
          MAP_MODES.map((mode) => ({
            ...modeOption(mode),
            description: MAP_CATALOG[mode].isStandard
              ? undefined
              : t().maps.customOnly,
            default: pool.enabledIn(mode).length > 0,
          })),
        ),
    ),
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`${MAP_MODE_DETAILS_SELECT_ID}:open`)
        .setPlaceholder(t().maps.detailsPlaceholder)
        .addOptions(
          MAP_MODES.map((mode) => ({
            ...modeOption(mode),
            label: t().maps.mapsOf(MAP_CATALOG[mode].label),
            description: t().maps.inPool(
              pool.enabledIn(mode).length,
              MAP_CATALOG[mode].maps.length,
            ),
            default: mode === openMode,
          })),
        ),
    ),
  ];

  if (openMode) {
    const { maps, label } = MAP_CATALOG[openMode];
    const enabled = pool.enabledIn(openMode);
    rows.push(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`${MAP_LIST_SELECT_ID}:${openMode}`)
          .setPlaceholder(t().maps.noMaps(label))
          .setMinValues(0)
          .setMaxValues(maps.length)
          .addOptions(
            maps.map((map) => ({
              label: map,
              value: map,
              default: enabled.includes(map),
            })),
          ),
      ),
    );
  }

  rows.push(
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`${MAP_RESET_BUTTON_ID}:reset`)
        .setLabel(t().buttons.allStandardMaps)
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`${MAP_CLOSE_BUTTON_ID}:close`)
        .setLabel(t().buttons.closeRandomizer)
        .setStyle(ButtonStyle.Danger),
    ),
  );

  return {
    embeds: [
      baseEmbed(`⚙️ ${t().maps.filterTitle(pool.size)}`).setDescription(
        [...formatPool(pool), '', `*${t().maps.filterHelp}*`].join('\n'),
      ),
    ],
    components: rows,
  };
}

function formatPool(pool: MapPool): string[] {
  return MAP_MODES.flatMap((mode) => {
    const enabled = pool.enabledIn(mode);
    if (enabled.length === 0) return [];

    const isComplete = enabled.length === MAP_CATALOG[mode].maps.length;
    return [
      `${modeLabel(mode)}: ${isComplete ? t().maps.all(enabled.length) : enabled.join(', ')}`,
    ];
  });
}

function modeLabel(mode: MapMode): string {
  return `${MAP_CATALOG[mode].emoji} ${MAP_CATALOG[mode].label}`;
}

function modeOption(mode: MapMode) {
  const { label, emoji } = MAP_CATALOG[mode];
  return { label, emoji, value: mode };
}

function baseEmbed(title: string): EmbedBuilder {
  return new EmbedBuilder().setColor(MAPS_COLOR).setTitle(title);
}
