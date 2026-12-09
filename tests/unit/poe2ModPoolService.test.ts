import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import {
  extractModsViewJson,
  fetchPoe2ModPool,
  formatPoe2ModPool,
  modPageCandidates,
  parsePoe2ModPool,
  stripHtml,
} from '../../src/services/poe2ModPoolService';
import { fetchBaseModData } from '../../src/services/craftingDataService';

/** Hand-written page in the shape poe2db serves; not a copy of a real page. */
function classPage(): string {
  const data = {
    baseitem: { href: 'Gloves', link_name: '<a class="ItemClasses " href="Gloves">Gloves</a>' },
    gen: { '1': 'Prefix', '2': 'Suffix' },
    normal: [
      { Name: 'Hale', Level: '1', ModGenerationTypeID: '1', ModFamilyList: ['IncreasedLife'], DropChance: '1000',
        str: "<span class='mod-value'>+(10<span class=\"ndash\">—</span>19)</span> to maximum Life" },
      { Name: 'Virile', Level: '60', ModGenerationTypeID: '1', ModFamilyList: ['IncreasedLife'], DropChance: '1000',
        str: "<span class='mod-value'>+(120<span class=\"ndash\">—</span>149)</span> to maximum Life" },
      { Name: 'Glinting', Level: '1', ModGenerationTypeID: '1', ModFamilyList: ['PhysicalDamage'], DropChance: '500',
        str: 'Adds 1 to (2—3) Physical Damage to Attacks' },
      { Name: 'Flaring', Level: '75', ModGenerationTypeID: '1', ModFamilyList: ['PhysicalDamage'], DropChance: '500',
        str: 'Adds (12—19) to (22—32) Physical Damage to Attacks' },
      { Name: 'of Skill', Level: '5', ModGenerationTypeID: '2', ModFamilyList: ['AttackSpeed'], DropChance: '250',
        str: '(5—7)% increased Attack Speed' },
      { Name: 'of Mastery', Level: '80', ModGenerationTypeID: '2', ModFamilyList: ['AttackSpeed'], DropChance: '250',
        str: '(14—16)% increased Attack Speed' },
      { Name: 'Hybrid', Level: '30', ModGenerationTypeID: '1', ModFamilyList: ['EsAndLife'], DropChance: '1000',
        str: '(33—38)% increased Energy Shield<br>+(33—41) to maximum Life' },
    ],
    desecrated: [
      { Name: 'of Kurgal', Level: '65', ModGenerationTypeID: '2', str: '(6—10)% increased Mana Cost Efficiency' },
    ],
    essence: [
      { Name: '<a href="Essence_of_the_Body">Essence of the Body</a>', ModGenerationTypeID: '1', str: '+(70—84) to maximum Life' },
      { Name: '<a href="Essence_of_the_Body">Essence of the Body</a>', ModGenerationTypeID: '1', str: '+(70—84) to maximum Life' },
    ],
    perfect_essence: [],
  };
  return `<html><script>$(function() { new ModsView(${JSON.stringify(data)}); });</script></html>`;
}

const basePage = (cls: string, tags: string) =>
  `<html><div class="name">Class <span title='Item Filter'></span></div> <div class="value"><a class="ItemClasses " href="${cls}">${cls}</a></div>` +
  `<div class="name">Tags</div>\n<div class="value">${tags}</div></html>`;

describe('stripHtml', () => {
  it('removes tags and keeps hybrid lines apart', () => {
    expect(stripHtml("<span class='v'>+(5<span>—</span>8)</span> to <b>Strength</b>")).toBe('+(5—8) to Strength');
    expect(stripHtml('a<br>b')).toBe('a / b');
  });
});

describe('modPageCandidates', () => {
  it('adds the attribute page for armour classes and keeps the plain class as fallback', () => {
    expect(modPageCandidates(basePage('Gloves', 'int_armour, gloves, armour'))).toEqual(['Gloves_int', 'Gloves']);
    expect(modPageCandidates(basePage('Helmets', 'str_dex_armour, helmet, armour'))).toEqual(['Helmets_str_dex', 'Helmets']);
  });

  it('uses the class page alone for everything else', () => {
    expect(modPageCandidates(basePage('Belts', 'belt'))).toEqual(['Belts']);
    expect(modPageCandidates(basePage('Sceptres', 'sceptre, onehand'))).toEqual(['Sceptres']);
  });

  it('returns nothing for a page that is not a base item', () => {
    expect(modPageCandidates('<html>nothing here</html>')).toEqual([]);
  });
});

describe('extractModsViewJson', () => {
  it('reads the object even when strings contain braces and quotes', () => {
    const html = `x new ModsView({"a":"} \\" {","b":{"c":[1,2]}}); y`;
    expect(extractModsViewJson(html)).toEqual({ a: '} " {', b: { c: [1, 2] } });
  });

  it('returns null without the call or with broken JSON', () => {
    expect(extractModsViewJson('<html></html>')).toBeNull();
    expect(extractModsViewJson('new ModsView({"a":')).toBeNull();
  });
});

describe('parsePoe2ModPool', () => {
  const pool = parsePoe2ModPool(classPage(), 'https://poe2db.tw/us/Gloves_int')!;

  it('groups tiers into families, highest level first', () => {
    expect(pool.itemClass).toBe('Gloves');
    const life = pool.families.find(f => f.family === 'IncreasedLife')!;
    expect(life.type).toBe('Prefix');
    expect(life.tiers.map(t => t.level)).toEqual([60, 1]);
  });

  it('keeps tiers with differently shaped numbers in one family', () => {
    const phys = pool.families.filter(f => f.family === 'PhysicalDamage');
    expect(phys).toHaveLength(1);
    expect(phys[0].tiers).toHaveLength(2);
  });

  it('reads desecrated and essence modifiers without duplicates', () => {
    expect(pool.desecrated).toEqual([{ type: 'Suffix', source: 'of Kurgal', text: '(6—10)% increased Mana Cost Efficiency' }]);
    expect(pool.essences).toHaveLength(1);
    expect(pool.essences[0].source).toBe('Essence of the Body');
  });

  it('returns null for a page without a pool', () => {
    expect(parsePoe2ModPool('<html></html>', 'u')).toBeNull();
  });
});

describe('formatPoe2ModPool', () => {
  const pool = parsePoe2ModPool(classPage(), 'https://poe2db.tw/us/Gloves_int')!;

  it('computes shares from the tiers that can roll at the item level', () => {
    const text = formatPoe2ModPool(pool, { ilvl: 70 });
    // Prefix weights at ilvl 70: life 2000, phys 500 (the level 75 tier is out), hybrid 1000 = 3500
    expect(text).toContain('+(120—149) to maximum Life: best tier needs item level 60, 2 of 2 tiers rollable, family share 57%, best tier alone 29%');
    expect(text).toContain('Adds 1 to (2—3) Physical Damage to Attacks: best tier needs item level 1, 1 of 2 tiers rollable, family share 14%');
    expect(text).toContain('top tier Adds (12—19) to (22—32) Physical Damage to Attacks needs item level 75');
  });

  it('says when a family cannot roll at all', () => {
    const onlyHigh = parsePoe2ModPool(classPage(), 'u')!;
    onlyHigh.families = onlyHigh.families.filter(f => f.family === 'AttackSpeed').map(f => ({ ...f, tiers: [f.tiers[0]] }));
    expect(formatPoe2ModPool(onlyHigh, { ilvl: 10 })).toContain('cannot roll at this item level (lowest tier needs 80)');
  });

  it('marks requested modifiers and states the limits of the weights', () => {
    const text = formatPoe2ModPool(pool, { desiredMods: ['attack speed'] });
    expect(text).toContain('increased Attack Speed [TARGET]');
    expect(text).not.toContain('maximum Life [TARGET]');
    expect(text).toContain('does not publish weights');
    expect(text).toContain('every tier is counted as rollable');
  });
});

describe('fetchPoe2ModPool', () => {
  let fetchSpy: any;
  const ok = (body: string) => ({ ok: true, text: async () => body }) as any;

  beforeEach(() => { fetchSpy = jest.spyOn(global, 'fetch' as any); });
  afterEach(() => { fetchSpy.mockRestore(); });

  it('goes from the base page to the attribute class page', async () => {
    fetchSpy
      .mockResolvedValueOnce(ok(basePage('Gloves', 'int_armour, gloves, armour')))
      .mockResolvedValueOnce(ok(classPage()));
    const pool = await fetchPoe2ModPool('Vaal Gloves');
    expect(fetchSpy.mock.calls.map((c: any[]) => c[0])).toEqual([
      'https://poe2db.tw/us/Vaal_Gloves',
      'https://poe2db.tw/us/Gloves_int',
    ]);
    expect(pool.url).toBe('https://poe2db.tw/us/Gloves_int');
  });

  it('falls back to the plain class page', async () => {
    fetchSpy
      .mockResolvedValueOnce(ok(basePage('Targes', 'dex_armour, shield')))
      .mockResolvedValueOnce({ ok: false, status: 404 } as any)
      .mockResolvedValueOnce(ok(classPage()));
    const pool = await fetchPoe2ModPool('Some Targe');
    expect(pool.url).toBe('https://poe2db.tw/us/Targes');
  });

  it('accepts an item class page name directly', async () => {
    fetchSpy.mockResolvedValueOnce(ok(classPage()));
    const pool = await fetchPoe2ModPool('Gloves_int');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(pool.families.length).toBeGreaterThan(0);
  });

  it('explains an unknown base and a page without a pool', async () => {
    fetchSpy.mockResolvedValueOnce({ ok: false, status: 404 } as any);
    await expect(fetchPoe2ModPool('Nope')).rejects.toThrow('poe2db fetch failed for "Nope": 404');
    fetchSpy.mockResolvedValueOnce(ok('<html>mods</html>'));
    await expect(fetchPoe2ModPool('Fireball')).rejects.toThrow('not a base item page');
  });

  it('is what fetchBaseModData uses for PoE2', async () => {
    fetchSpy
      .mockResolvedValueOnce(ok(basePage('Gloves', 'int_armour, gloves, armour')))
      .mockResolvedValueOnce(ok(classPage()));
    const data = await fetchBaseModData('Vaal Gloves', 'poe2', { ilvl: 70, desiredMods: ['maximum life'] });
    expect(data.poedbUrl).toBe('https://poe2db.tw/us/Gloves_int');
    expect(data.modText).toContain('maximum Life [TARGET]');
    expect(data.modText).toContain('Item level 70');
  });
});
