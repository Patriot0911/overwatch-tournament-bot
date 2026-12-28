import {
  MAP_CATALOG,
  MAP_MODES,
  modeOf,
  standardMaps,
  type MapMode,
} from './map-catalog';

/** The maps one channel plays, and the ones it has already drawn. */
export class MapPool {
  private enabled = new Set(standardMaps());
  /** Drawn maps, latest last. */
  private history: string[] = [];
  /** Maps that do not come up again until every other one has. */
  private used = new Set<string>();

  get size(): number {
    return this.enabled.size;
  }

  get current(): string | undefined {
    return this.history[this.history.length - 1];
  }

  /** Maps drawn before the current one, latest first. */
  previous(count: number): string[] {
    return this.history.slice(0, -1).reverse().slice(0, count);
  }

  enabledIn(mode: MapMode): string[] {
    return MAP_CATALOG[mode].maps.filter((map) => this.enabled.has(map));
  }

  /**
   * Modes that are switched on get all their maps, unless some are on already.
   * Like every change of the pool, it is refused when no map would be left.
   */
  setModes(modes: MapMode[]): boolean {
    return this.replace(
      modes.flatMap((mode) => {
        const maps = this.enabledIn(mode);
        return maps.length > 0 ? maps : MAP_CATALOG[mode].maps;
      }),
    );
  }

  setMaps(mode: MapMode, maps: string[]): boolean {
    const others = MAP_MODES.filter((other) => other !== mode);
    return this.replace([
      ...others.flatMap((other) => this.enabledIn(other)),
      ...MAP_CATALOG[mode].maps.filter((map) => maps.includes(map)),
    ]);
  }

  reset(): void {
    this.replace(standardMaps());
  }

  /**
   * Draws the mode first, so that modes with many maps do not come up more
   * often, and avoids the mode of the current map when there is another one.
   */
  draw(): string {
    let maps = [...this.enabled].filter((map) => !this.used.has(map));
    if (maps.length === 0) {
      this.used.clear();
      maps = [...this.enabled].filter(
        (map) => map !== this.current || this.enabled.size === 1,
      );
    }

    const modes = [...new Set(maps.map(modeOf))];
    const lastMode = this.current && modeOf(this.current);
    const freshModes = modes.filter((mode) => mode !== lastMode);
    const mode = pickRandom(freshModes.length > 0 ? freshModes : modes);
    const map = pickRandom(maps.filter((other) => modeOf(other) === mode));

    this.history.push(map);
    this.used.add(map);
    return map;
  }

  /** Takes a drawn map back; ignored when another one was drawn since. */
  putBack(map: string): void {
    if (this.current !== map) return;
    this.history.pop();
    this.used.delete(map);
  }

  private replace(maps: string[]): boolean {
    if (maps.length === 0) return false;
    this.enabled = new Set(maps);
    return true;
  }
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}
