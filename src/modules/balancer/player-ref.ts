/** Imported ids may contain a colon, which separates custom id arguments. */
export function encodePlayerRef(discordId: string): string {
  return encodeURIComponent(discordId);
}

export function parsePlayerRef(customId: string): string {
  return decodeURIComponent(customId.slice(customId.lastIndexOf(':') + 1));
}
