import { AsyncLocalStorage } from 'node:async_hooks';
import { en, type Messages } from './en';
import { uk } from './uk';

export const LOCALES = ['uk', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

const MESSAGES: Record<Locale, Messages> = { uk, en };

const activeLocale = new AsyncLocalStorage<Locale>();
let publicLocale: Locale = 'en';

/** Called once at startup with BOT_LOCALE. */
export function setPublicLocale(locale: Locale): void {
  publicLocale = locale;
}

/** Texts in the language of the current reader; see `runWithLocale`. */
export function t(): Messages {
  return MESSAGES[activeLocale.getStore() ?? publicLocale];
}

export function runWithLocale<T>(locale: Locale, run: () => T): T {
  return activeLocale.run(locale, run);
}

/** For messages that everyone in the channel sees, whoever caused them. */
export function inPublicLocale<T>(run: () => T): T {
  return runWithLocale(publicLocale, run);
}

/** Maps the language of a Discord client to one the bot speaks. */
export function resolveLocale(discordLocale: string): Locale {
  const language = discordLocale.split('-')[0];
  return LOCALES.find((locale) => locale === language) ?? publicLocale;
}
