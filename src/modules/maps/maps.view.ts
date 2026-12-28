import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
} from 'discord.js';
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
  return {
    embeds: [baseEmbed(`🗺️ ${map}`).setDescription(modeLabel(modeOf(map)))],
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${ANOTHER_MAP_BUTTON_ID}:draw`)
          .setLabel('Another map')
          .setEmoji('🎲')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  };
}

export function buildRandomizerMessage(pool: MapPool) {
  const recent = pool.recent(RECENT_MAPS_SHOWN);

  return {
    embeds: [
      baseEmbed(`🗺️ Maps of this channel · ${pool.size}`).setDescription(
        [
          ...formatPool(pool),
          ...(recent.length > 0
            ? ['', `Last drawn: ${recent.join(', ')}`]
            : []),
        ].join('\n'),
      ),
    ],
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${RANDOM_MAP_BUTTON_ID}:draw`)
          .setLabel('Random map')
          .setEmoji('🎲')
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`${MAP_FILTER_BUTTON_ID}:open`)
          .setLabel('Choose maps')
          .setEmoji('⚙️')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  };
}

export function buildClosedRandomizerMessage(reason: 'moved' | 'closed') {
  return {
    embeds: [
      baseEmbed('🗺️ Maps of this channel · closed').setDescription(
        reason === 'moved'
          ? 'It was set up again in a newer message in this channel.'
          : 'Run `/setup-maps` to open it again.',
      ),
    ],
    components: [],
  };
}

/** Private screen; `openMode` is the mode whose maps are listed. */
export function buildMapFilterMessage(pool: MapPool, openMode?: MapMode) {
  const rows: ActionRowBuilder<StringSelectMenuBuilder | ButtonBuilder>[] = [
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`${MAP_MODES_SELECT_ID}:${openMode ?? ''}`)
        .setPlaceholder('Map types to play')
        .setMinValues(1)
        .setMaxValues(MAP_MODES.length)
        .addOptions(
          MAP_MODES.map((mode) => ({
            ...modeOption(mode),
            description: MAP_CATALOG[mode].isStandard
              ? undefined
              : 'Not in Quick Play or Competitive, for custom games',
            default: pool.enabledIn(mode).length > 0,
          })),
        ),
    ),
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`${MAP_MODE_DETAILS_SELECT_ID}:open`)
        .setPlaceholder('Pick single maps of a type…')
        .addOptions(
          MAP_MODES.map((mode) => ({
            ...modeOption(mode),
            label: `Maps of ${MAP_CATALOG[mode].label}`,
            description: `${pool.enabledIn(mode).length} of ${MAP_CATALOG[mode].maps.length} in the pool`,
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
          .setPlaceholder(`No ${label} maps`)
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
        .setLabel('All standard maps')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`${MAP_CLOSE_BUTTON_ID}:close`)
        .setLabel('Close randomizer')
        .setStyle(ButtonStyle.Danger),
    ),
  );

  return {
    embeds: [
      baseEmbed(`⚙️ Maps to play · ${pool.size}`).setDescription(
        [
          ...formatPool(pool),
          '',
          '*Tick the map types in the first menu. To drop single maps, open their type in the second one. Changes apply at once.*',
        ].join('\n'),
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
      `${modeLabel(mode)}: ${isComplete ? `all ${enabled.length}` : enabled.join(', ')}`,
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
