import { describe, it, expect } from '@jest/globals';
import { CRAFTING_1_0, MECHANICS_1_0 } from '../../src/data/poe2Patch';
import { findPatchFacts, isPatchTopic, PATCH_FACTS_1_0, PATCH_TOPICS } from '../../src/data/poe2PatchFacts';
import { buildPatchReference, handlePatchReference } from '../../src/handlers/patchReferenceHandlers';
import { getToolSchemas } from '../../src/server/toolSchemas';
import { poedbBaseUrl } from '../../src/services/craftingDataService';

describe('PATCH_FACTS_1_0', () => {
  it('has at least one entry for every topic and no unknown topics', () => {
    for (const topic of Object.keys(PATCH_TOPICS)) {
      expect(PATCH_FACTS_1_0.some(f => f.topic === topic)).toBe(true);
    }
    for (const f of PATCH_FACTS_1_0) expect(isPatchTopic(f.topic)).toBe(true);
  });

  it('has no duplicate subject within a topic and no empty text', () => {
    const seen = new Set<string>();
    for (const f of PATCH_FACTS_1_0) {
      const key = `${f.topic}/${f.subject}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(f.text.length).toBeGreaterThan(20);
    }
  });

  it('agrees with the numeric tables', () => {
    const text = (subject: string) => PATCH_FACTS_1_0.find(f => f.subject === subject)!.text;
    expect(text('Exposure')).toContain(`${MECHANICS_1_0.exposureResistance}%`);
    expect(text('Impale')).toContain(`${MECHANICS_1_0.impaleMaxStacks} stacks`);
    expect(text('Withered')).toContain(`up to ${MECHANICS_1_0.witheredMaxStacks} times`);
    expect(text('Opening Blows')).toContain(`Unique ${MECHANICS_1_0.openingBlowLifeThresholdPercent.Unique}%`);
    expect(text('Charm slots')).toContain(`maximum of ${MECHANICS_1_0.maxCharmSlots} Charm Slots`);
    expect(text('Item quality')).toContain(`${CRAFTING_1_0.itemQualityHardCapPercent}%`);
    expect(text('Fracturing Orb')).toContain(`at least ${CRAFTING_1_0.fracturingOrbMinFracturableMods} Fracturable`);
    expect(text('Radius jewels')).toContain(`${CRAFTING_1_0.radiusJewelRadiusReductionPercent}%`);
  });

  it('flags what the notes call unfinished', () => {
    const pending = PATCH_FACTS_1_0.filter(f => f.pending).map(f => f.subject);
    expect(pending).toEqual(expect.arrayContaining([
      'League reforging material', 'Caster weapon damage prefixes', 'Refund and data',
    ]));
  });
});

describe('findPatchFacts', () => {
  it('filters by topic', () => {
    const crafting = findPatchFacts({ topic: 'crafting' });
    expect(crafting.length).toBeGreaterThan(8);
    expect(crafting.every(f => f.topic === 'crafting')).toBe(true);
  });

  it('requires every search word, case-insensitively', () => {
    expect(findPatchFacts({ query: 'FRACTUR desecrated' }).map(f => f.subject)).toContain('Fracturing Orb');
    expect(findPatchFacts({ query: 'charm slot' }).map(f => f.subject)).toContain('Charm slots');
    expect(findPatchFacts({ query: 'no such thing zzz' })).toEqual([]);
  });
});

describe('poe2_patch_reference', () => {
  it('lists topics when called without arguments', () => {
    const text = buildPatchReference();
    expect(text).toContain('pathofexile2.com/community/post/683');
    for (const topic of Object.keys(PATCH_TOPICS)) expect(text).toContain(`- ${topic} (`);
  });

  it('prints a topic in full', () => {
    const text = buildPatchReference({ topic: 'debuffs' });
    expect(text).toContain('**Corrupted Blood**');
    expect(text).toContain('**Decay**');
    expect(text).not.toContain('**Fracturing Orb**');
  });

  it('searches across topics', () => {
    const text = buildPatchReference({ search: 'gloves' });
    expect(text).toContain('Critical Hit Chance Modifiers can now roll on Gloves');
  });

  it('rejects unknown topics and reports empty searches without implying no change', () => {
    expect(buildPatchReference({ topic: 'nonsense' })).toContain('Unknown topic');
    expect(buildPatchReference({ search: 'zzzz' })).toContain('no entry');
  });

  it('is registered as a tool in PoE2 mode and returns MCP content', async () => {
    const schema = getToolSchemas().find(t => t.name === 'poe2_patch_reference');
    expect(schema).toBeDefined();
    expect(schema!.inputSchema.properties.topic.enum).toEqual(Object.keys(PATCH_TOPICS));
    const result = await handlePatchReference({ topic: 'crafting' });
    expect(result.content[0].text).toContain('Fracturing Orb');
  });
});

describe('poedbBaseUrl', () => {
  it('uses the PoE2 database for PoE2', () => {
    expect(poedbBaseUrl('poe2')).toBe('https://poe2db.tw/us');
    expect(poedbBaseUrl('poe1')).toBe('https://poedb.tw/us');
  });
});
