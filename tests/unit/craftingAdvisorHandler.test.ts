import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { buildCraftingResponse, handleSuggestCrafting } from '../../src/handlers/craftingAdvisorHandler';

describe('buildCraftingResponse', () => {
  it('includes base name in output', () => {
    const result = buildCraftingResponse({
      base: 'Hubris Circlet',
      slot: 'helmet',
      desiredMods: ['maximum life', 'cold resistance'],
      modData: '=== poedb data ===\nsome mod info',
      currencyRates: { chaos: 1, divine: 200 },
      buildContext: null,
    });
    expect(result).toContain('Hubris Circlet');
  });

  it('includes desired mods in output', () => {
    const result = buildCraftingResponse({
      base: 'Hubris Circlet',
      slot: 'helmet',
      desiredMods: ['maximum life', 'cold resistance'],
      modData: '',
      currencyRates: { chaos: 1, divine: 200 },
      buildContext: null,
    });
    expect(result).toContain('maximum life');
    expect(result).toContain('cold resistance');
  });

  it('includes build context when provided', () => {
    const result = buildCraftingResponse({
      base: 'Hubris Circlet',
      slot: 'helmet',
      desiredMods: [],
      modData: '',
      currencyRates: { chaos: 1, divine: 200 },
      buildContext: { life: 3000, fireRes: 45, coldRes: 10 },
    });
    expect(result).toContain('Build context');
  });

  it('includes currency rates', () => {
    const result = buildCraftingResponse({
      base: 'Hubris Circlet',
      slot: 'helmet',
      desiredMods: [],
      modData: '',
      currencyRates: { chaos: 1, divine: 200 },
      buildContext: null,
    });
    expect(result).toContain('200');
  });
});

describe('handleSuggestCrafting — graceful degradation', () => {
  const mockGetCurrencyExchangeMap = jest.fn<() => Promise<Map<string, number>>>();

  const mockNinjaClient = {
    getCurrencyExchangeMap: mockGetCurrencyExchangeMap,
  };

  const baseContext = {
    getLuaClient: () => null,
    ninjaClient: mockNinjaClient as any,
  };

  let fetchSpy: any;

  const savedMode = process.env.POE2_MODE;

  beforeEach(() => {
    fetchSpy = jest.spyOn(global, 'fetch' as any);
    jest.clearAllMocks();
    delete process.env.POE2_MODE;
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    if (savedMode === undefined) delete process.env.POE2_MODE;
    else process.env.POE2_MODE = savedMode;
  });

  it('returns helpful message when no base and no build loaded', async () => {
    const result = await handleSuggestCrafting(baseContext, { slot: 'helmet' });
    const text = result.content[0].text;
    expect(text).toContain('Please provide a base type');
    expect(text).toContain('helmet');
  });

  it('falls back to default currency rates when poe.ninja fails (PoE1 mode)', async () => {
    process.env.POE2_MODE = 'false';
    mockGetCurrencyExchangeMap.mockRejectedValue(new Error('network error'));
    fetchSpy.mockResolvedValue({ ok: true, text: async () => '<html>mods</html>' } as any);

    const result = await handleSuggestCrafting(baseContext, {
      slot: 'helmet',
      base: 'Hubris Circlet',
    });
    const text = result.content[0].text;
    expect(text).toContain('1 Divine Orb = 200 Chaos Orb'); // fallback divine rate
    expect(text).toContain('Fossil');
    expect(fetchSpy.mock.calls[0][0]).toContain('https://poedb.tw/us/');
  });

  it('does not invent a rate when poe.ninja fails (PoE2 mode)', async () => {
    mockGetCurrencyExchangeMap.mockRejectedValue(new Error('network error'));
    fetchSpy.mockResolvedValue({ ok: true, text: async () => '<html>mods</html>' } as any);

    const result = await handleSuggestCrafting(baseContext, {
      slot: 'gloves',
      base: 'Vaal Gloves',
    });
    const text = result.content[0].text;
    expect(text).toContain('Live rates unavailable');
    expect(text).not.toContain('1 Divine Orb =');
    expect(text).toContain('PoE2 crafting methods');
    expect(text).not.toContain('Fossil/resonator');
    expect(fetchSpy.mock.calls[0][0]).toContain('https://poe2db.tw/us/Vaal_Gloves');
    // The mocked page has no pool: the tool must say so and forbid invented odds.
    expect(text).toContain('No modifier pool from poe2db for "Vaal Gloves"');
    expect(text).toContain('do not state odds');
  });

  it('quotes Divine in Exalted Orbs in PoE2 mode when poe.ninja answers', async () => {
    mockGetCurrencyExchangeMap.mockResolvedValue(new Map([['Divine Orb', 60], ['Exalted Orb', 0.5]]));
    fetchSpy.mockResolvedValue({ ok: true, text: async () => '<html>mods</html>' } as any);

    const result = await handleSuggestCrafting(baseContext, { slot: 'belt', base: 'Fine Belt' });
    const text = result.content[0].text;
    expect(text).toContain('1 Divine Orb = 120 Exalted Orb');
  });

  it('includes error message in output when poedb fetch fails', async () => {
    mockGetCurrencyExchangeMap.mockResolvedValue(new Map([['Divine Orb', 200]]));
    fetchSpy.mockRejectedValue(new TypeError('Failed to fetch'));

    const result = await handleSuggestCrafting(baseContext, {
      slot: 'helmet',
      base: 'Hubris Circlet',
    });
    const text = result.content[0].text;
    expect(text).toContain('No modifier pool from poe2db for "Hubris Circlet"');

    process.env.POE2_MODE = 'false';
    const poe1 = await handleSuggestCrafting(baseContext, { slot: 'helmet', base: 'Hubris Circlet' });
    expect(poe1.content[0].text).toContain('Could not fetch poedb data');
  });
});

describe('buildCraftingResponse: PoE2 1.0', () => {
  const base = {
    base: 'Vaal Gloves',
    desiredMods: ['critical hit chance'],
    modData: '',
    currencyRates: { chaos: 1, divine: 60, exalted: 0.5 },
    buildContext: null,
    game: 'poe2' as const,
  };

  it('lists PoE2 methods and says which PoE1 methods do not exist', () => {
    const text = buildCraftingResponse({ ...base, slot: 'gloves' });
    expect(text).toContain('PoE2 crafting methods');
    expect(text).toContain('no Orb of Scouring');
    expect(text).toContain('Desecration');
    expect(text).not.toContain('Meta-crafting');
  });

  it('includes the general 1.0 crafting changes', () => {
    const text = buildCraftingResponse({ ...base, slot: 'helmet' });
    expect(text).toContain('Changed in 1.0.0');
    expect(text).toContain('at least 4 Fracturable Modifiers');
    expect(text).toContain('hard cap on item quality is now 50%');
    expect(text).toContain('fractured modifiers');
  });

  it('adds the slot-specific modifier pool changes', () => {
    expect(buildCraftingResponse({ ...base, slot: 'gloves' }))
      .toContain('Critical Hit Chance Modifiers can now roll on Gloves');
    expect(buildCraftingResponse({ ...base, slot: 'weapon' }))
      .toContain('Increased Local Critical Hit Chance, 57-66% at Tier 1');
    expect(buildCraftingResponse({ ...base, slot: 'belt' }))
      .toContain('+1-2 Charm Slots');
    expect(buildCraftingResponse({ ...base, slot: 'chest' }))
      .toContain('+225-250 at Tier 1');
    expect(buildCraftingResponse({ ...base, slot: 'helmet' }))
      .not.toContain('can now roll on Gloves');
  });

  it('marks changes the notes call not final', () => {
    const text = buildCraftingResponse({ ...base, slot: 'weapon' });
    expect(text).toContain('Caster weapon damage prefixes** (not final in the notes)');
  });

  it('keeps the PoE1 list in PoE1 mode', () => {
    const text = buildCraftingResponse({ ...base, slot: 'gloves', game: 'poe1' });
    expect(text).toContain('Fossil/resonator');
    expect(text).not.toContain('Changed in 1.0.0');
  });
});
