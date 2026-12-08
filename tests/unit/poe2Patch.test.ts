import { describe, it, expect, jest } from '@jest/globals';
import {
  POE2_CLASSES,
  POE2_CLASS_NAMES,
  GEM_RENAMES_1_0,
  GEM_CONVERSIONS_1_0,
  GEMS_REMOVED_1_0,
  NEW_CLASS_SKILLS_1_0,
  MECHANICS_1_0,
  alternateGemNames,
  classOfAscendancy,
  currentGemName,
  describePoe2Classes,
} from '../../src/data/poe2Patch';
import { addGemWithPatchAliases } from '../../src/handlers/itemSkillHandlers';
import { handlePlanLeveling } from '../../src/handlers/levelingHandlers';
import { inferBuildArchetype } from '../../src/itemAnalyzer';

describe('PoE2 1.0 class table', () => {
  it('has the eight Early Access classes and the two 1.0 classes', () => {
    expect(POE2_CLASS_NAMES).toEqual([
      'Ranger', 'Huntress', 'Warrior', 'Mercenary', 'Druid', 'Witch', 'Sorceress', 'Monk', 'Duelist', 'Shadow',
    ]);
  });

  it('gives Duelist and Shadow the ascendancies named in the 1.0 notes', () => {
    expect(POE2_CLASSES.Duelist.ascendancies).toEqual(['Knight', 'Master at Arms']);
    expect(POE2_CLASSES.Shadow.ascendancies).toEqual(['Assassin', 'Infiltrator']);
    expect(POE2_CLASSES.Duelist.addedIn).toBe('1.0.0');
    expect(POE2_CLASSES.Shadow.addedIn).toBe('1.0.0');
  });

  it('never lists an ascendancy under two classes', () => {
    const all = POE2_CLASS_NAMES.flatMap((c) => POE2_CLASSES[c].ascendancies);
    expect(new Set(all).size).toBe(all.length);
  });

  it('finds the class of an ascendancy regardless of case', () => {
    expect(classOfAscendancy('master at arms')).toBe('Duelist');
    expect(classOfAscendancy('Infiltrator')).toBe('Shadow');
    expect(classOfAscendancy('Deadeye')).toBe('Ranger');
    expect(classOfAscendancy('Slayer')).toBeUndefined();
    expect(classOfAscendancy(undefined)).toBeUndefined();
  });

  it('describes every class for tool descriptions', () => {
    const text = describePoe2Classes();
    for (const name of POE2_CLASS_NAMES) expect(text).toContain(`${name}: `);
    expect(text).toContain('Duelist: Knight, Master at Arms');
  });

  it('lists new skills for exactly the 1.0 classes', () => {
    expect(Object.keys(NEW_CLASS_SKILLS_1_0).sort()).toEqual(['Duelist', 'Shadow']);
    expect(NEW_CLASS_SKILLS_1_0.Duelist).toHaveLength(23);
    expect(NEW_CLASS_SKILLS_1_0.Shadow).toHaveLength(29);
  });
});

describe('PoE2 1.0 gem names', () => {
  it('maps a renamed gem in both directions', () => {
    expect(alternateGemNames('Ambush')).toEqual(['Find Weakness']);
    expect(alternateGemNames('Find Weakness')).toEqual(['Ambush']);
    expect(alternateGemNames('brutality iii')).toEqual(['Pure Brutality']);
    expect(alternateGemNames('Pure Brutality')).toEqual(['Brutality III']);
  });

  it('maps the merged penetration supports one way only', () => {
    for (const old of ['Fire Penetration', 'Cold Penetration', 'Lightning Penetration']) {
      expect(alternateGemNames(old)).toEqual(['Elemental Penetration']);
    }
    // Three old supports became one, so the new name has no single old equivalent.
    expect(alternateGemNames('Elemental Penetration')).toEqual([]);
  });

  it('returns nothing for a gem the notes do not rename', () => {
    expect(alternateGemNames('Heft')).toEqual([]);
    expect(currentGemName('Heft')).toBe('Heft');
  });

  it('resolves the two crossbow skills that swapped name stems', () => {
    expect(currentGemName('Galvanic Shards')).toBe('Shockburst Shards');
    expect(currentGemName('Shockburst Rounds')).toBe('Galvanic Rounds');
  });

  it('does not rename a gem to itself or list a renamed gem as removed', () => {
    for (const [from, to] of Object.entries({ ...GEM_RENAMES_1_0, ...GEM_CONVERSIONS_1_0 })) {
      expect(from).not.toBe(to);
      expect(GEMS_REMOVED_1_0).not.toContain(from);
    }
  });

  it('records the 1.0 charm slot and exposure values', () => {
    expect(MECHANICS_1_0.maxCharmSlots).toBe(6);
    expect(MECHANICS_1_0.exposureResistance).toBe(-30);
  });
});

describe('addGemWithPatchAliases', () => {
  const params = { groupIndex: 1, gemName: 'Find Weakness' };

  it('uses the requested name when the engine has it', async () => {
    const addGem = jest.fn(async (p: any) => ({ name: p.gemName }));
    const result = await addGemWithPatchAliases({ addGem } as any, params);
    expect(result).toEqual({ name: 'Find Weakness' });
    expect(addGem).toHaveBeenCalledTimes(1);
  });

  it('falls back to the pre-1.0 name when the engine data predates the rename', async () => {
    const addGem = jest.fn(async (p: any) => {
      if (p.gemName !== 'Ambush') throw new Error(`gem not found: ${p.gemName}`);
      return { name: 'Ambush' };
    });
    const result = await addGemWithPatchAliases({ addGem } as any, params);
    expect(result).toEqual({ name: 'Ambush', requestedAs: 'Find Weakness' });
    expect(addGem).toHaveBeenLastCalledWith({ groupIndex: 1, gemName: 'Ambush' });
  });

  it('falls forward to the 1.0 name when the engine data is newer', async () => {
    const addGem = jest.fn(async (p: any) => {
      if (p.gemName !== 'Elemental Penetration') throw new Error(`gem not found: ${p.gemName}`);
      return { name: 'Elemental Penetration' };
    });
    const result = await addGemWithPatchAliases({ addGem } as any, { groupIndex: 2, gemName: 'Cold Penetration' });
    expect(result).toEqual({ name: 'Elemental Penetration', requestedAs: 'Cold Penetration' });
  });

  it('reports the original error when no name works', async () => {
    const addGem = jest.fn(async (p: any) => { throw new Error(`gem not found: ${p.gemName}`); });
    await expect(addGemWithPatchAliases({ addGem } as any, params)).rejects.toThrow('gem not found: Find Weakness');
    expect(addGem).toHaveBeenCalledTimes(2);
  });

  it('says so when the gem was removed in 1.0', async () => {
    const addGem = jest.fn(async (p: any) => { throw new Error(`gem not found: ${p.gemName}`); });
    await expect(
      addGemWithPatchAliases({ addGem } as any, { groupIndex: 1, gemName: 'Volatility' })
    ).rejects.toThrow('can no longer be obtained as of PoE2 1.0.0');
  });
});

describe('plan_leveling for 1.0', () => {
  const context = { getLuaClient: () => null, ensureLuaClient: async () => {} };
  const guide = async (className: string) =>
    (await handlePlanLeveling(context, { class_name: className })).content[0].text as string;

  it('uses the six-act campaign with no Cruel difficulty', async () => {
    const text = await guide('Ranger');
    for (const act of [1, 2, 3, 4, 5, 6]) expect(text).toContain(`### Act ${act} `);
    expect(text).not.toContain('Cruel');
    expect(text).toContain('up to 6 in 1.0.0');
  });

  it('flags the level targets it cannot source for Acts 4-6', async () => {
    const text = await guide('Ranger');
    expect(text.match(/, estimate\)/g)).toHaveLength(3);
    expect(text).toMatch(/### Act 3 \(target lvl ~45\) /);
  });

  it('covers the Duelist with its 1.0 skills and no invented unlock levels', async () => {
    const text = await guide('Duelist');
    expect(text).toContain('# PoE2 Leveling Guide: Duelist');
    expect(text).toContain('One Hand Sword / Two Hand Sword');
    expect(text).toContain('Worldcutter');
    expect(text).not.toContain('Burning Arrow');
    expect(text).not.toContain('not a PoE2 class');
  });

  it('covers the Shadow', async () => {
    const text = await guide('Shadow');
    expect(text).toContain('Dagger / Trap');
    expect(text).toContain('Whispers of the Damned');
  });

  it('uses 1.0 gem names in the Early Access class chains', async () => {
    const mercenary = await guide('Mercenary');
    expect(mercenary).toContain('Shockburst Shards');
    expect(mercenary).toContain('Elemental Penetration');
    expect(await guide('Warrior')).toContain('Find Weakness');
    expect(await guide('Warrior')).not.toContain('Ambush');
  });

  it('says so instead of silently substituting when the class is unknown', async () => {
    expect(await guide('Templar')).toContain('"Templar" is not a PoE2 class this guide knows');
  });
});

describe('inferBuildArchetype for the 1.0 classes', () => {
  it('maps Duelist and Shadow ascendancies to their class weapons', () => {
    expect(inferBuildArchetype('Duelist', 'Knight')).toBe('sword-attack');
    expect(inferBuildArchetype('Duelist', 'Master at Arms')).toBe('sword-attack');
    expect(inferBuildArchetype('Shadow', 'Assassin')).toBe('dagger-trap-attack');
    expect(inferBuildArchetype('Shadow', 'Infiltrator')).toBe('dagger-trap-attack');
  });

  it('maps the classes before an ascendancy is chosen', () => {
    expect(inferBuildArchetype('Duelist', undefined)).toBe('sword-attack');
    expect(inferBuildArchetype('Shadow', undefined)).toBe('dagger-trap-attack');
  });

  it('leaves Early Access ascendancies as they were', () => {
    expect(inferBuildArchetype('Ranger', 'Deadeye')).toBe('projectile-attack');
    expect(inferBuildArchetype('Warrior', 'Titan')).toBe('slam-armour-tank');
  });
});
