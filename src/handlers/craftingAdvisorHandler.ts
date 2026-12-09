import type { PoBLuaApiClient } from '../pobLuaBridge.js';
import type { PoeNinjaClient } from '../services/poeNinjaClient.js';
import { fetchBaseModData } from '../services/craftingDataService.js';
import { wrapHandler } from '../utils/errorHandling.js';
import { CRAFTING_1_0, POE2_PATCH } from '../data/poe2Patch.js';
import { PATCH_FACTS_1_0, type PatchFact } from '../data/poe2PatchFacts.js';

/** Read at call time so tests and POE2_MODE=false setups get the right game. */
function isPoe2Mode(): boolean {
  return (process.env.POE2_MODE ?? 'true').toLowerCase() !== 'false';
}

export interface CraftingAdvisorContext {
  getLuaClient: () => PoBLuaApiClient | null;
  ninjaClient: PoeNinjaClient;
}

export interface CraftingResponseInput {
  base: string;
  slot: string;
  desiredMods: string[];
  modData: string;
  /** Chaos value of 1 Divine Orb; `exalted` is the chaos value of 1 Exalted Orb (PoE2). */
  currencyRates: { chaos: number; divine: number | null; exalted?: number | null };
  /** Defaults to the server's POE2_MODE. */
  game?: 'poe1' | 'poe2';
  buildContext: Record<string, any> | null;
  ilvl?: number;
  budget?: 'low' | 'medium' | 'high';
}

const POE1_CRAFTING_METHODS = `
## Always-Available Crafting Methods

1. **Chaos spam** — buy rares of the base, chaos orb repeatedly. Good when many mods are acceptable.
2. **Alt/aug/regal** — start magic, alt/aug for desired prefix+suffix, regal to rare. Good for 2-mod targets.
3. **Essence** — guarantees one specific mod. Best anchor point for crafting.
4. **Fossil/resonator** — biases mod pool toward/away from tags. Best for specific combos.
5. **Bench craft** — deterministically adds/removes one mod. Always used to finish an item.
6. **Scour + annul** — remove unwanted mods from a rare. Pairs with exalt slam.
7. **Exalt slam** — adds a random mod to a rare. High variance but can finish items.
8. **Meta-crafting** — "Prefixes Cannot Be Changed" / "Suffixes Cannot Be Changed" / "Cannot Roll Attack Mods". Lets you safely scour half the item.
`;

/**
 * PoE2 crafting methods. The base rules are the Early Access ones (currency text as
 * of 0.5); what 1.0 changed is appended from the patch reference, so the two are
 * kept apart. PoE1 methods are listed as absent on purpose: models default to them.
 */
const POE2_CRAFTING_METHODS = `
## PoE2 crafting methods

There is no crafting bench, no Orb of Scouring, no Orb of Alteration, no fossils and no "cannot be changed" meta-mods in PoE2. A modifier you do not want is removed with a Chaos Orb, an Orb of Annulment, an Essence or an Alloy, usually steered by an Omen.

1. **Rarity ladder**: Orb of Transmutation (Normal to Magic, 1 modifier), Orb of Augmentation (adds a modifier to a Magic item), Regal Orb (Magic to Rare, adds 1), Exalted Orb (adds a modifier to a Rare, up to 3 prefixes and 3 suffixes). Greater and Perfect versions add modifiers with a higher minimum modifier level. Orb of Alchemy makes a Normal item Rare in one step.
2. **Chaos Orb**: removes one random modifier and adds one random modifier. It is not a full reroll.
3. **Orb of Annulment**: removes one random modifier.
4. **Essences**: Lesser to Greater Essences upgrade a Magic item to Rare with one guaranteed modifier. Perfect Essences and the corrupted Essences (Horror, Hysteria, Delirium, Insanity, the Abyss, the Breach) are used on a Rare: they remove a random modifier and add their guaranteed one.
5. **Omens** (consumed by the next matching currency): Sinistral or Dextral Exaltation (Exalted Orb adds only a prefix or only a suffix), Greater Exaltation (adds two), Homogenising Exaltation (adds a modifier of the same type as an existing one), Sinistral or Dextral Annulment, Sinistral or Dextral Erasure (Chaos Orb removes only a prefix or suffix), Whittling (Chaos Orb removes the lowest-level modifier), Sinistral or Dextral Crystallisation (Perfect Essence removes only a prefix or suffix).
6. **Desecration** (Abyss bones: Jawbone for weapons, Rib for armour, Collarbone for jewellery, Cranium for jewels): adds an unrevealed Desecrated modifier to a Rare; reveal it at the Well of Souls and pick one of the offered options.
7. **Fracturing Orb**: locks one random modifier on a Rare permanently.
8. **Alloys**: used on a Rare, remove a random modifier and add the Alloy's guaranteed modifier. **Fluxes** (Chilling, Blazing, Crackling, Void) transform a random modifier into one of their damage type.
9. **Recombinator** (Expedition): merges chosen modifiers of two items, with a chance to fail and destroy both.
10. **Sockets and quality**: Artificer's Orb adds a socket for Runes, Soul Cores and Idols. Blacksmith's Whetstone, Armourer's Scrap and Arcanist's Etcher add quality; Catalysts add quality to rings and amulets that boosts one modifier type.
11. **Finishing**: Divine Orb rerolls values within each modifier's tier. Vaal Orb corrupts with an unpredictable result, and a corrupted item cannot be crafted further. Hinekora's Lock shows the result of the next currency before you commit.
`;

/** Slots whose modifier pool 1.0 changed in a way that alters what to craft for. */
const SLOT_FACT_SUBJECTS: Record<string, string[]> = {
  weapon: ['Weapon crit', 'New weapon suffixes', 'Spell gem levels on caster weapons', 'Caster weapon damage prefixes', 'Two-hand added damage', 'Two-handers'],
  offhand: ['Shields', 'Spell gem levels on caster weapons', 'Caster weapon damage prefixes', 'Quivers'],
  gloves: ['Gloves'],
  chest: ['Life on armour'],
  belt: ['Belts', 'Charm slots'],
  ring: ['Jewellery damage and cast speed'],
  amulet: ['Jewellery damage and cast speed'],
};

/** The 1.0 changes that apply to crafting in general, plus the ones for this slot. */
export function poe2CraftingChanges(slot: string): PatchFact[] {
  const general = PATCH_FACTS_1_0.filter(f => f.topic === 'crafting');
  const wanted = SLOT_FACT_SUBJECTS[slot.toLowerCase()] ?? [];
  const slotFacts = PATCH_FACTS_1_0.filter(f => f.topic !== 'crafting' && wanted.includes(f.subject));
  return [...slotFacts, ...general];
}

function poe2ChangesSection(slot: string): string {
  const facts = poe2CraftingChanges(slot);
  let text = `## Changed in ${POE2_PATCH} (official patch notes)\n`;
  for (const f of facts) {
    text += `- **${f.subject}**${f.pending ? ' (not final in the notes)' : ''}: ${f.text}\n`;
  }
  text += `- Item quality caps at ${CRAFTING_1_0.itemQualityHardCapPercent}%; a Fracturing Orb needs ${CRAFTING_1_0.fracturingOrbMinFracturableMods} Fracturable modifiers.\n`;
  return text;
}

/**
 * Builds the crafting advisor response text from structured input.
 * Pure function — no async, no side effects — so it is easily unit tested.
 */
export function buildCraftingResponse(input: CraftingResponseInput): string {
  const { base, slot, desiredMods, modData, currencyRates, buildContext } = input;

  let text = `=== Crafting Advisor: ${base} (${slot}) ===\n\n`;

  text += `## Target Mods\n`;
  if (desiredMods.length > 0) {
    desiredMods.forEach(mod => { text += `- ${mod}\n`; });
  } else {
    text += `(No specific mods requested — use build context below)\n`;
  }
  text += '\n';

  if (input.ilvl !== undefined || input.budget !== undefined) {
    text += `## Crafting Parameters\n`;
    if (input.ilvl !== undefined) text += `- Item Level: ${input.ilvl} (affects reachable mod tiers)\n`;
    if (input.budget !== undefined) text += `- Budget: ${input.budget}\n`;
    text += '\n';
  }

  if (buildContext) {
    text += `## Build context\n`;
    Object.entries(buildContext).forEach(([k, v]) => {
      text += `- ${k}: ${v}\n`;
    });
    text += '\n';
  }

  const poe2 = (input.game ?? (isPoe2Mode() ? 'poe2' : 'poe1')) === 'poe2';

  text += `## Currency Rates\n`;
  if (currencyRates.divine != null) {
    if (poe2 && currencyRates.exalted) {
      text += `- 1 Divine Orb = ${Math.round(currencyRates.divine / currencyRates.exalted)} Exalted Orb\n`;
    }
    text += `- 1 Divine Orb = ${currencyRates.divine} Chaos Orb\n\n`;
  } else {
    text += `- Live rates unavailable (poe.ninja did not answer for this league). Quote costs in currency counts, not converted values.\n\n`;
  }

  if (poe2) {
    text += POE2_CRAFTING_METHODS + '\n';
    text += poe2ChangesSection(slot) + '\n';
  } else {
    text += POE1_CRAFTING_METHODS + '\n';
  }

  if (modData) {
    text += modData + '\n';
  }

  text += `\n---\nUsing the mod data above, recommend the best crafting method for the target mods on this base. `;
  if (poe2) {
    text += `Provide: (1) recommended method with reasoning, (2) step-by-step instructions with the Omen each step needs, (3) what each step risks and roughly how many attempts it takes, (4) fallback if it bricks. `;
    text += `Use only the shares in the pool data above for odds, say they are rough, and do not state any other odds or weights: the game does not publish them.`;
  } else {
    text += `Provide: (1) recommended method with reasoning, (2) step-by-step instructions, (3) estimated cost in chaos, (4) fallback if it bricks.`;
  }

  return text;
}

/**
 * MCP handler for the suggest_crafting tool.
 * Gathers live build stats, currency rates, and poedb mod data, then
 * returns a structured prompt for the AI to reason about crafting strategy.
 */
export async function handleSuggestCrafting(
  context: CraftingAdvisorContext,
  args: {
    slot: string;
    base?: string;
    desired_mods?: string[];
    budget?: 'low' | 'medium' | 'high';
    ilvl?: number;
    league?: string;
  }
) {
  return wrapHandler('suggest crafting', async () => {
    const { slot, desired_mods = [], league = 'Standard' } = args;
    if (!slot) throw new Error('Missing slot');

    let base = args.base;
    let buildContext: Record<string, any> | null = null;

    const luaClient = context.getLuaClient();
    if (luaClient) {
      try {
        const stats = await luaClient.getStats([
          'Life', 'EnergyShield', 'FireResist', 'ColdResist', 'LightningResist', 'ChaosResist',
          'TotalDPS', 'MinionTotalDPS', 'Armour', 'Evasion',
        ]);
        buildContext = stats;

        if (!base) {
          try {
            const items = await luaClient.getItems();
            const slotMap: Record<string, string> = {
              helmet: 'Helmet', chest: 'Body Armour', gloves: 'Gloves',
              boots: 'Boots', weapon: 'Weapon 1', offhand: 'Weapon 2',
              ring: 'Ring 1', amulet: 'Amulet', belt: 'Belt',
            };
            const slotName = slotMap[slot.toLowerCase()];
            const item = items.find((i: any) => i.slot === slotName);
            if (item?.base) base = item.base;
          } catch {
            // No item in slot — fine, continue without auto-detected base
          }
        }
      } catch {
        // PoB not loaded — fine, continue without build context
      }
    }

    if (!base) {
      return {
        content: [{
          type: 'text',
          text: `Please provide a base type (e.g. "Hubris Circlet") — no build is loaded to auto-detect the equipped item in the ${slot} slot.`,
        }],
      };
    }

    const poe2 = isPoe2Mode();
    // PoE1 keeps its historical fallback rate; PoE2 has no rate worth guessing.
    let currencyRates: CraftingResponseInput['currencyRates'] = poe2
      ? { chaos: 1, divine: null, exalted: null }
      : { chaos: 1, divine: 200 };
    try {
      const rateMap = await context.ninjaClient.getCurrencyExchangeMap(league);
      const divineRate = rateMap.get('Divine Orb');
      const exaltedRate = rateMap.get('Exalted Orb');
      if (divineRate) {
        currencyRates = {
          chaos: 1,
          divine: Math.round(divineRate),
          exalted: exaltedRate && exaltedRate > 0 ? exaltedRate : null,
        };
      }
    } catch {
      // poe.ninja unavailable: keep the fallback above
    }

    let modData = '';
    try {
      const data = await fetchBaseModData(base, poe2 ? 'poe2' : 'poe1', {
        ilvl: args.ilvl,
        desiredMods: desired_mods,
      });
      modData = data.modText;
    } catch (err: any) {
      modData = poe2
        ? `(No modifier pool from poe2db for "${base}": ${err.message}. Plan from the methods above and do not state odds.)`
        : `(Could not fetch poedb data for "${base}": ${err.message})`;
    }

    const responseText = buildCraftingResponse({
      base,
      slot,
      desiredMods: desired_mods,
      modData,
      currencyRates,
      buildContext,
      ilvl: args.ilvl,
      budget: args.budget,
      game: poe2 ? 'poe2' : 'poe1',
    });

    return {
      content: [{ type: 'text', text: responseText }],
    };
  });
}
