import { fetchPoe2ModPool, formatPoe2ModPool } from './poe2ModPoolService.js';

export function formatBaseSlug(base: string): string {
  return base.replace(/ /g, '_');
}

/**
 * Lightly processes poedb HTML into plain text sections useful for Claude.
 * We don't need perfect parsing — Claude can interpret semi-structured text.
 */
export function parsePoedbText(html: string, base: string): string {
  // Strip script/style tags
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s{2,}/g, '\n')
    .trim();

  return `=== poedb data for: ${base} ===\n\n${text.slice(0, 8000)}`;
}

export interface CraftingBaseData {
  base: string;
  poedbUrl: string;
  modText: string;
}

/** poedb.tw is the PoE1 database; PoE2 bases and modifier pools are on poe2db.tw. */
export function poedbBaseUrl(game: 'poe1' | 'poe2'): string {
  return game === 'poe2' ? 'https://poe2db.tw/us' : 'https://poedb.tw/us';
}

export interface BaseModDataOptions {
  /** PoE2 only: exclude tiers that cannot roll at this item level. */
  ilvl?: number;
  /** PoE2 only: mark families matching these descriptions. */
  desiredMods?: string[];
}

export async function fetchBaseModData(
  base: string,
  game: 'poe1' | 'poe2' = 'poe1',
  opts: BaseModDataOptions = {}
): Promise<CraftingBaseData> {
  if (game === 'poe2') {
    // PoE2: the pool is on the item class page, as structured data. See poe2ModPoolService.
    const pool = await fetchPoe2ModPool(base);
    return { base, poedbUrl: pool.url, modText: formatPoe2ModPool(pool, opts) };
  }

  const slug = formatBaseSlug(base);
  const url = `${poedbBaseUrl(game)}/${encodeURIComponent(slug)}`;

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        'User-Agent': 'pob-mcp-server/1.0 (crafting advisor)',
      },
      signal: AbortSignal.timeout(10000),
    });
  } catch (err) {
    const cause = err instanceof Error ? err.message : String(err);
    throw new Error(`poedb network error for "${base}": ${cause}`);
  }

  if (!response.ok) {
    throw new Error(`poedb fetch failed for "${base}": ${response.status}`);
  }

  const html = await response.text();
  const modText = parsePoedbText(html, base);

  return { base, poedbUrl: url, modText };
}
