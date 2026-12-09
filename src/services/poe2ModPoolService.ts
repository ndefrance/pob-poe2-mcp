/**
 * PoE2 modifier pools from poe2db.tw.
 *
 * A base item page (https://poe2db.tw/us/Vaal_Gloves) does not list the modifiers
 * that can roll on it. They are on the item class page (Belts, Bows, Gloves_int, ...),
 * embedded as the JSON argument of a `new ModsView({...})` script call. This module
 * resolves base -> class page, reads that JSON and turns it into text an assistant
 * can plan a craft from.
 *
 * The data is whatever game version poe2db currently serves. Weights are the ones
 * poe2db lists; the game does not publish modifier weights, so shares are rough.
 */

export interface Poe2ModTier {
  /** Modifier level: the item level needed for this tier to roll. */
  level: number;
  weight: number;
  text: string;
}

export interface Poe2ModFamily {
  type: 'Prefix' | 'Suffix';
  family: string;
  /** Tier text with numbers replaced by #, used to keep variants of one family apart. */
  template: string;
  /** Sorted by level, highest first. */
  tiers: Poe2ModTier[];
}

export interface Poe2SpecialMod {
  type: 'Prefix' | 'Suffix' | '';
  source: string;
  text: string;
}

export interface Poe2ModPool {
  itemClass: string;
  url: string;
  families: Poe2ModFamily[];
  desecrated: Poe2SpecialMod[];
  essences: Poe2SpecialMod[];
}

const POE2DB = 'https://poe2db.tw/us';
const USER_AGENT = 'pob-mcp-server/1.0 (crafting advisor)';

/** Item classes whose pools poe2db splits by attribute requirement (Gloves_int, Helmets_str_dex, ...). */
const ATTRIBUTE_TAG = /\b((?:str|dex|int)(?:_(?:str|dex|int))*)_armour\b/;

export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' / ')
    .replace(/<[^>]+>/g, '')
    .replace(/&ndash;|&mdash;/g, '—')
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * From a base item page: the class page slugs to try, most specific first.
 * Returns [] when the page has no item class link (not a base item page).
 */
export function modPageCandidates(baseHtml: string): string[] {
  const classMatch = baseHtml.match(/<a class="ItemClasses[^"]*" href="([^"#?]+)"/);
  if (!classMatch) return [];
  const slug = classMatch[1].replace(/^\/?(us\/)?/, '');
  const tagsMatch = baseHtml.match(/<div class="name">Tags<\/div>\s*<div class="value">(.*?)<\/div>/s);
  const attr = tagsMatch ? stripHtml(tagsMatch[1]).match(ATTRIBUTE_TAG)?.[1] : undefined;
  return attr ? [`${slug}_${attr}`, slug] : [slug];
}

/** Find `new ModsView(` and parse the JSON object that follows it. */
export function extractModsViewJson(html: string): any | null {
  const marker = 'new ModsView(';
  const start = html.indexOf(marker);
  if (start < 0) return null;
  const from = start + marker.length;
  if (html[from] !== '{') return null;

  let depth = 0;
  let inString = false;
  for (let i = from; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(from, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function genType(data: any, id: unknown): 'Prefix' | 'Suffix' | '' {
  const name = data?.gen?.[String(id)];
  return name === 'Prefix' || name === 'Suffix' ? name : '';
}

export function parsePoe2ModPool(html: string, url: string): Poe2ModPool | null {
  const data = extractModsViewJson(html);
  if (!data || !Array.isArray(data.normal)) return null;

  const byKey = new Map<string, Poe2ModFamily>();
  for (const mod of data.normal) {
    const type = genType(data, mod.ModGenerationTypeID);
    if (!type) continue;
    const text = stripHtml(String(mod.str ?? ''));
    if (!text) continue;
    const family = Array.isArray(mod.ModFamilyList) ? mod.ModFamilyList.join('+') : '';
    // "(1—4) to (60—71)" and "1 to (28—32)" are tiers of one modifier: ranges and plain numbers both become #.
    const template = text.replace(/\d+(\.\d+)?/g, '#').replace(/\(#—#\)/g, '#');
    const key = `${type}|${family}|${template}`;
    if (!byKey.has(key)) byKey.set(key, { type, family, template, tiers: [] });
    byKey.get(key)!.tiers.push({
      level: Number(mod.Level) || 0,
      weight: Number(mod.DropChance) || 0,
      text,
    });
  }
  const families = [...byKey.values()];
  for (const f of families) f.tiers.sort((a, b) => b.level - a.level);

  const special = (list: unknown, sourceOf: (m: any) => string): Poe2SpecialMod[] => {
    const seen = new Set<string>();
    const out: Poe2SpecialMod[] = [];
    for (const m of Array.isArray(list) ? list : []) {
      const entry: Poe2SpecialMod = {
        type: genType(data, m.ModGenerationTypeID),
        source: sourceOf(m),
        text: stripHtml(String(m.str ?? '')),
      };
      // The page repeats an entry once per base tag it can spawn on.
      const key = `${entry.type}|${entry.source}|${entry.text}`;
      if (!entry.text || seen.has(key)) continue;
      seen.add(key);
      out.push(entry);
    }
    return out;
  };

  return {
    itemClass: stripHtml(String(data.baseitem?.link_name ?? data.baseitem?.href ?? '')),
    url,
    families,
    desecrated: special(data.desecrated, m => stripHtml(String(m.Name ?? ''))),
    essences: [
      ...special(data.essence, m => stripHtml(String(m.Name ?? ''))),
      ...special(data.perfect_essence, m => stripHtml(String(m.Name ?? ''))),
    ],
  };
}

function pct(part: number, total: number): string {
  if (total <= 0) return 'n/a';
  const value = (100 * part) / total;
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)}%`;
}

function matchesTarget(text: string, target: string): boolean {
  const hay = text.toLowerCase();
  const words = target.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length > 0 && words.every(w => hay.includes(w));
}

export interface FormatPoolOptions {
  ilvl?: number;
  desiredMods?: string[];
  /** Cap on the returned text. */
  maxChars?: number;
}

/**
 * Text summary: per prefix/suffix family the best tier that can roll at `ilvl`,
 * the top tier overall, and the family's share of that side's pool by poe2db weight.
 */
export function formatPoe2ModPool(pool: Poe2ModPool, opts: FormatPoolOptions = {}): string {
  const { ilvl, desiredMods = [], maxChars = 12000 } = opts;
  const available = (t: Poe2ModTier) => ilvl === undefined || t.level <= ilvl;
  const lines: string[] = [];

  lines.push(`=== poe2db modifier pool: ${pool.itemClass} ===`);
  lines.push(`Source: ${pool.url}`);
  lines.push('Game version: whatever poe2db serves today. Before a patch is live this is the previous patch\'s pool.');
  lines.push('Shares use the weights poe2db lists. The game does not publish weights: treat a share as rough (other tools disagree by up to about 2x), and it ignores modifiers already on the item.');
  lines.push(ilvl === undefined
    ? 'No item level given: every tier is counted as rollable.'
    : `Item level ${ilvl}: tiers with a higher modifier level are excluded.`);
  lines.push('');

  for (const type of ['Prefix', 'Suffix'] as const) {
    const side = pool.families.filter(f => f.type === type);
    const total = side.reduce((sum, f) => sum + f.tiers.filter(available).reduce((s, t) => s + t.weight, 0), 0);
    const rows = side
      .map(f => {
        const open = f.tiers.filter(available);
        return { f, open, weight: open.reduce((s, t) => s + t.weight, 0) };
      })
      .sort((a, b) => b.weight - a.weight);

    lines.push(`## ${type === 'Prefix' ? 'Prefixes' : 'Suffixes'} (${side.length} families)`);
    for (const { f, open, weight } of rows) {
      const top = f.tiers[0];
      const target = desiredMods.some(d => matchesTarget(top.text, d)) ? ' [TARGET]' : '';
      if (open.length === 0) {
        lines.push(`- ${top.text}${target}: cannot roll at this item level (lowest tier needs ${f.tiers[f.tiers.length - 1].level})`);
        continue;
      }
      const best = open[0];
      const capped = best !== top ? `; top tier ${top.text} needs item level ${top.level}` : '';
      lines.push(
        `- ${best.text}${target}: best tier needs item level ${best.level}, ${open.length} of ${f.tiers.length} tiers rollable, ` +
        `family share ${pct(weight, total)}, best tier alone ${pct(best.weight, total)}${capped}`
      );
    }
    lines.push('');
  }

  if (pool.desecrated.length > 0) {
    lines.push(`## Desecrated modifiers (${pool.desecrated.length})`);
    for (const m of pool.desecrated) lines.push(`- [${m.type || '?'}] ${m.source}: ${m.text}`);
    lines.push('');
  }
  if (pool.essences.length > 0) {
    lines.push(`## Essence modifiers (${pool.essences.length})`);
    for (const m of pool.essences) lines.push(`- ${m.source}: ${m.text}${m.type ? ` [${m.type}]` : ''}`);
    lines.push('');
  }

  const text = lines.join('\n');
  return text.length > maxChars ? `${text.slice(0, maxChars)}\n(truncated)` : text;
}

async function getPage(url: string, what: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    const cause = err instanceof Error ? err.message : String(err);
    throw new Error(`poe2db network error for ${what}: ${cause}`);
  }
  if (!response.ok) {
    throw new Error(`poe2db fetch failed for ${what}: ${response.status}`);
  }
  return response.text();
}

/**
 * Resolve a base item name to its modifier pool. Throws when the base page does not
 * exist or no class page carries a pool.
 */
export async function fetchPoe2ModPool(base: string): Promise<Poe2ModPool> {
  const slug = encodeURIComponent(base.trim().replace(/ /g, '_'));
  const baseHtml = await getPage(`${POE2DB}/${slug}`, `"${base}"`);

  // The name may already be an item class page (e.g. "Belts").
  const direct = parsePoe2ModPool(baseHtml, `${POE2DB}/${slug}`);
  if (direct) return direct;

  const candidates = modPageCandidates(baseHtml);
  if (candidates.length === 0) {
    throw new Error(`poe2db page for "${base}" is not a base item page (no item class found). Check the base name.`);
  }
  let lastError = '';
  for (const candidate of candidates) {
    const url = `${POE2DB}/${candidate}`;
    try {
      const pool = parsePoe2ModPool(await getPage(url, `item class page ${candidate}`), url);
      if (pool) return pool;
      lastError = `${candidate}: page has no modifier pool`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(`no poe2db modifier pool for "${base}" (tried ${candidates.join(', ')}; ${lastError})`);
}
