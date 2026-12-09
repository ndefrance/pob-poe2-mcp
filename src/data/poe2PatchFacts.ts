/**
 * Path of Exile 2 1.0.0: mechanics, crafting and item rule changes as reference text.
 *
 * Source for every entry: the official patch notes,
 * https://pathofexile2.com/community/post/683 (read 2026-12-08, including the
 * "Updates for 8th December" block). Text is quoted or condensed from the notes;
 * nothing here comes from a datamine or a third-party guide. Entries marked
 * `pending` are things the notes themselves say are not final.
 *
 * This is what the `poe2_patch_reference` tool serves. It exists so advice is based
 * on the 1.0 rules and not on Early Access (0.x) habits.
 */

export type PatchTopic =
  | 'ailments'
  | 'debuffs'
  | 'combat'
  | 'flasks-charms'
  | 'minions'
  | 'crafting'
  | 'item-mods'
  | 'weapons-armour'
  | 'jewels'
  | 'runes'
  | 'gems'
  | 'passive-tree'
  | 'campaign-league'
  | 'endgame';

export interface PatchFact {
  topic: PatchTopic;
  /** Short name of the thing that changed. */
  subject: string;
  text: string;
  /** True when the notes say the values or details are not final. */
  pending?: boolean;
}

export const PATCH_TOPICS: Record<PatchTopic, string> = {
  'ailments': 'Poison, Bleeding, Ignite, Freeze, Pin',
  'debuffs': 'Corrupted Blood, Decay, Exposure, Withered, Critical Weakness, Armour Break, Impale',
  'combat': 'Opening Blows, Combo, dual wielding, Hazards, Jagged Ground, Arcane Surge, Volatility',
  'flasks-charms': 'Flask rework, Charm slots, belts',
  'minions': 'Companions and minions',
  'crafting': 'Currency, fracturing, Fluxes, Alloys, Essences, Omens, quality, the league reforging material',
  'item-mods': 'Modifier pools and tiers on gear',
  'weapons-armour': 'Weapon and shield classes, base changes',
  'jewels': 'Jewels, Time-Lost jewels, Liquid Emotions',
  'runes': 'Runes, Legacy Runes, Soul Cores, Idols',
  'gems': 'System-wide skill and support gem rules',
  'passive-tree': 'Passive tree structure and keystones',
  'campaign-league': 'Campaign shape and the launch league',
  'endgame': 'Atlas and league content',
};

export const PATCH_FACTS_1_0: PatchFact[] = [
  // ── ailments ────────────────────────────────────────────────────────────
  { topic: 'ailments', subject: 'Poison', text: 'Poison now has a base duration of 4 seconds (previously 2).' },
  { topic: 'ailments', subject: 'Necrotic Poison', text: 'New: Necrotic Poison, a special kind of Poison that does not count towards the maximum number of Poisons that can simultaneously affect a target (and otherwise behaves the same as regular Poison).' },
  { topic: 'ailments', subject: 'Gas Clouds', text: 'Gas Clouds now always inflict a single Necrotic Poison that remains on the target for as long as they are in the cloud. They no longer repeatedly inflict new poisons. A target cannot be affected by multiple poisons from Gas Clouds at once.' },
  { topic: 'ailments', subject: 'Bleeding', text: 'The base Magnitude of Bleeding is now Physical damage per second equal to 30% of the Pre-mitigation Physical damage of the Hit that inflicted it (previously 15%). Bleeding now has a base duration of 8 seconds on Monsters (previously 5); Players and Minions are not affected by the duration change.' },
  { topic: 'ailments', subject: 'Ignite', text: 'The base duration of Ignite is now 5 seconds (previously 4). Ignites inflicted by skills supported by Wildfire, and similar effects, now spread every 0.5 seconds (from 1 second).' },
  { topic: 'ailments', subject: 'Freeze and Pin', text: 'Freeze and Pin can now be Consumed on enemies multiple times before the immobilisation is removed: Normal and Magic enemies once, Rare enemies twice, Unique monsters three times. Enemies do not become immune until the effect has been Consumed enough times to fully remove it. There are ways to increase the number of times you can consume these effects.' },
  { topic: 'ailments', subject: 'Bleeding and Poison sources', text: 'Sources of Bleeding and Poison (including Incision) were removed from the Passive Skill Tree, "to support the goal of these ailments being harder to inflict but more powerful". Poison Chance is no longer obtainable from Corruption Implicit Modifiers or Jewels. Chance to inflict Bleeding on Hit can no longer roll on Jewels, Radius Jewels, Mace Corruption Outcomes and Desecration Outcomes.' },

  // ── debuffs ─────────────────────────────────────────────────────────────
  { topic: 'debuffs', subject: 'Corrupted Blood', text: 'Reworked. It is now a debuff that causes additional Life Loss when taking damage. By default a player or monster can only have Corrupted Blood inflicted on them up to half their maximum Life. Losing Life due to taking damage removes an equal amount of Corrupted Blood to double the amount of Life lost. If the damage causes more Life Loss than the Corrupted Blood that can be removed, the excess is not doubled. Excess Life Recovery harmlessly removes Corrupted Blood. Hits that inflict Corrupted Blood cannot also remove it.' },
  { topic: 'debuffs', subject: 'Decay', text: 'New mechanic on a number of Chaos skills. Decay is a Debuff applied by certain Chaos skills such as Contagion, Essence Drain and Profane Ritual, which can then be removed by skills that interact with Decay such as Soul Extraction. 12 new Decay Passive Skills were added to the Witch and Sorceress section of the tree.' },
  { topic: 'debuffs', subject: 'Exposure', text: 'Exposure now applies -30% to Elemental Resistances if not otherwise specified (previously -20%).' },
  { topic: 'debuffs', subject: 'Withered', text: 'The Withered debuff now inflicts 5% increased Damage over time Taken, and can be inflicted up to 10 times (previously 5% increased Chaos Damage Taken). New keystone Withering Disintegration: Withered you inflict also increases Chaos Hit Damage Taken, and you deal no Damage over Time.' },
  { topic: 'debuffs', subject: 'Critical Weakness', text: 'Now grants +1% to Total Critical Hit Chance (previously Base Critical Hit Chance), so it no longer scales with percentage modifiers to the Hit\'s Critical Hit Chance. Lasts 8 seconds by default (previously 4) and has a maximum of 10 stacks (previously 20).' },
  { topic: 'debuffs', subject: 'Armour Break', text: 'Armour Break and Fully Broken Armour on Enemies now have a base Duration of 15 seconds (previously 12). Fully Broken Armour now grants 25% increased Physical Damage taken (previously 20%). Sundered Armour grants an additional 25% (previously 20%). Sources of Armour Break were removed from the Passive Skill Tree.' },
  { topic: 'debuffs', subject: 'Impale', text: 'Impale is easier to apply and has new Passive Skill Tree options, but now has a default limit of 20 stacks (previously 60). Extracting Impale from a Poisoned target causes an explosion dealing unscalable secondary Physical Damage equal to the Impale\'s stored damage to the target and all others within 1.5 metres. Hits that can inflict Impale are always prevented from extracting Impale.' },
  { topic: 'debuffs', subject: 'Blind, Daze, Impale sources', text: 'Sources of Armour Break, Blind, Daze and Impale were removed from the Passive Skill Tree. Chance to Blind on Hit, Daze on Hit and inflict Incision on Hit can no longer roll on Jewels.' },

  // ── combat ──────────────────────────────────────────────────────────────
  { topic: 'combat', subject: 'Opening Blows', text: 'New keyword replacing "enemies on Full Life" conditions. A Hit is an Opening Blow if the enemy is above a life threshold before the damage of the Hit is applied: Normal 65%, Magic 80%, Rare 90%, Unique 95%. Example: Marohi Erqi now has "Opening Blows Heavy Stun enemies"; Decimating Strike reads "Opening Blows remove between 5% and 30% of Life, before the Damage of the Hit is applied".' },
  { topic: 'combat', subject: 'Critical Hit Chance', text: 'Almost all sources of increased Critical Hit chance were removed from the Passive Skill Tree, to bring crit scaling into line with other damage scaling and stop 100% crit chance from being easily reachable. The nodes were generally replaced with conditional damage from Critically Hitting or Critical Damage Bonus. Martial Weapon crit modifiers are now increased local Critical Hit Chance; Critical Hit Chance can roll on Gloves and can no longer roll on Jewels.' },
  { topic: 'combat', subject: 'Combo', text: 'Combo falloff now always occurs after 6 seconds, rather than being set individually by Skill and Support gems.' },
  { topic: 'combat', subject: 'Dual wielding', text: 'Attacks that hit with both weapons in a single use always use the average attack speed of both weapons. Skills that alternate weapons still use the attack speed of the weapon being used. Triggered attacks triggered by a weapon hit use that weapon\'s damage; other triggered attacks alternate weapons. Skills that hit with both weapons perform two separate hits, not a single combined hit.' },
  { topic: 'combat', subject: 'Jagged Ground', text: 'Jagged Ground now has a base 4 second duration and slows the movement speed of enemies in its area by 40% by default.' },
  { topic: 'combat', subject: 'Arcane Surge', text: 'The Arcane Surge Buff now lasts for 8 seconds (previously 4).' },
  { topic: 'combat', subject: 'Volatility', text: 'The Volatility buff is no longer obtainable. All sources were removed, and support gems relating to it are deleted on login.' },
  { topic: 'combat', subject: 'Charges', text: 'Sources of Maximum Endurance, Frenzy and Power Charges were removed from the Passive Skill Tree, aside from the Notables that granted +2, which now grant +1 to Maximum of a Charge.' },
  { topic: 'combat', subject: 'Hazards', text: 'Hazards can now only be triggered while they are armed, and their duration only ticks down while armed. Hazards that trigger at the end of their duration no longer ignore arming time and no longer reset that duration when rearming.' },
  { topic: 'combat', subject: 'Movement skills', text: 'Animation-driven movement in player skills (stepping towards enemies to hit them, jumping to slam) was reworked: it can pathfind around obstacles, and the distance travelled now scales up with the player\'s movement speed modifiers if the movement begins at the start of the skill use in a similar direction to where the player was already moving.' },
  { topic: 'combat', subject: 'Triggered skill costs', text: 'Inherently Triggered Skills and Supports which had 0 Mana Cost now have no Cost, so added costs (Mana, Life, Rage) no longer apply to them.' },
  { topic: 'combat', subject: 'Player Power', text: 'Where a player\'s Power is relevant, they now have 1 Power (previously 5).' },
  { topic: 'combat', subject: 'Sekhemas Ward', text: 'In the Trial of the Sekhemas, damage dealt to Ward now causes Honour loss.' },
  { topic: 'combat', subject: 'Nightguard', text: 'New keystone Embrace the Night (north-east of the Shadow/Monk start): You have no Spirit, Base Maximum Nightguard is 100, +10 to Maximum Nightguard per level, Damage taken is Reserved from Nightguard before being taken from Life or Energy Shield, and Nightguard Reservation lasts for 5 seconds.' },

  // ── flasks and charms ───────────────────────────────────────────────────
  { topic: 'flasks-charms', subject: 'Charm slots', text: 'You can now have up to a maximum of 6 Charm Slots (previously 3). Implicit Modifiers on Belts now grant +1-2 Charm Slots (previously +1-3). The Rune of Acrobatics was renamed Rune of Liberation and grants +1 Charm Slot when socketed into a Weapon.' },
  { topic: 'flasks-charms', subject: 'Flask rework', text: 'Goal stated in the notes: investment into Flask Charge sustain "should be just as good of an option as investing into Life or Mana Leech". Flask Passive Skills that granted bonuses during Flask Effects now grant them for a fixed duration instead, so they are not lost when the resource reaches full.' },
  { topic: 'flasks-charms', subject: 'Flask passives', text: 'Mana Flask Recovery Rate passives are about 2.5 times their old value (most grant 25%, previously 10%). Life Recovery from Flasks passives are about 2 times (most 20%, previously 10%). Flask charges per second passives are about 2.5 times (most 0.25 per second, previously 0.1). 23 new Mana Flask passives (Witch/Sorceress) and 35 new Flask passives (Huntress/Ranger) were added.' },
  { topic: 'flasks-charms', subject: 'Belts', text: 'New set of Belt Prefix Modifiers granting Flasks +0.56-0.62 Flask Charges per second at the highest Tier. Fine Belt implicit: Flasks Gain 0.25-0.33 Flask Charges Per Second (previously 0.17). Rawhide Belt: 30-40% increased Life recovery from Flasks (previously 20-30%). Linen Belt: 30-40% increased Mana recovery from Flasks (previously 20-30%). Existing items update with a Divine Orb.' },
  { topic: 'flasks-charms', subject: 'Flask keystones', text: 'New keystones: Emergency Aid (Your Companions use your Life Flasks when reaching Low Life) and Trarthan Ingenuity (Grenade Skills usable with any Main Hand Martial Weapon; Grenade Skills require consuming 10 Mana Flask charges). Alchemist\'s Boon is now a Tier 4 Persistent Buff Gem granting 0.40-0.67 Flask Charges per second at levels 4-20 (previously 0.22-0.23).' },

  // ── minions ─────────────────────────────────────────────────────────────
  { topic: 'minions', subject: 'Revive timers', text: 'Companions now have a separate Revival Timer, reviving after 15 seconds. Non-Companion Minions continue to revive after 7.5 seconds.' },
  { topic: 'minions', subject: 'Minion gem quality', text: 'Gem Quality of Persistent Minion gems now also applies to the skills these Minions use when commanded.' },
  { topic: 'minions', subject: 'Archon of Undeath', text: 'Now grants 25% more Undead Minion Damage (previously Minion Damage) and 100% increased Cooldown recovery for Undead Minion Command Skills (previously 200% more Cooldown Recovery Rate for Command Skills).' },

  // ── crafting ────────────────────────────────────────────────────────────
  { topic: 'crafting', subject: 'League reforging material', text: 'Conquerors of Wraeclast: castle treasury rooms often hold "a new type of crafting material that lets you reforge your gear, replacing unwanted modifiers with random fractured modifiers which are then locked onto the item even when doing other crafts". The notes do not name the material or give its rules.', pending: true },
  { topic: 'crafting', subject: 'Fracturing Orb', text: 'Fracturing Orbs can now only be used on a Rare item with at least 4 Fracturable Modifiers (previously 4 Modifiers). Desecrated Modifiers now state that they cannot be Fractured.' },
  { topic: 'crafting', subject: 'Fluxes', text: 'Chilling, Blazing, Crackling and Void Fluxes now transform a single random modifier to their corresponding type, and can no longer create multiple modifiers of the same type.' },
  { topic: 'crafting', subject: 'Alloys', text: 'The Celestial Alloy now grants 5-8% increased Critical Hit Chance when used on Martial Weapons (previously 5-8% increased Attack Speed). Omen of Sinistral Crystallisation and Omen of Dextral Crystallisation now state that they also work with Alloys (a descriptive change only).' },
  { topic: 'crafting', subject: 'Essences', text: 'Essence of the Breach now applies +20% to Maximum Quality as a Fractured Modifier. Atlas: Doryani\'s Archaic Corruption additionally has 13% chance when Corrupting Essences to Corrupt them an additional time.' },
  { topic: 'crafting', subject: 'Item quality', text: 'The hard cap on item quality is now 50% (previously 40%). The cap only applies to quality on the item itself, not quality granted to the item by another source.' },
  { topic: 'crafting', subject: 'Gem reshaping', text: 'The Hooded One can now reshape your skill and support gems in exchange for gold, turning them into an uncut gem of the matching type and level. Gems that cannot be crafted using an uncut gem cannot be reshaped.' },
  { topic: 'crafting', subject: 'Forgemaster\'s Bench', text: 'The Reforging Bench has been renamed to the Forgemaster\'s Bench.' },
  { topic: 'crafting', subject: 'Crafted and Fractured', text: 'Item modifiers which are both Crafted and Fractured are now better visually differentiated. The +1 Prefix Modifiers Allowed and +1 Suffix Modifier Allowed Jewel Modifiers from Ancient Potent Liquid Contempt and Ancient Liquid Contempt are now considered Fractured Modifiers.' },
  { topic: 'crafting', subject: 'Omens', text: 'Amanamu\'s Void Omens now only have a chance to drop. All Abyssal Omens now scale with quantity modifiers but have a lower base chance to drop. No longer obtainable: Omen of Chaotic Rarity, Omen of Chaotic Quantity, Omen of Chaotic Monsters, Omen of Chaotic Effectiveness.' },
  { topic: 'crafting', subject: 'Desecrated modifiers', text: 'The Desecrated Wand Prefix giving 27-38% increased Magnitude of Bleeding was replaced with 74-89% increased Damage Over Time. The Desecrated modifier giving chance to inflict Incision on Hit with Attacks can no longer roll. The "of Amanamu" Gloves modifier granting chance to Daze on Hit can no longer roll.' },
  { topic: 'crafting', subject: 'Vaal Cultivation Orb', text: 'A Vaal Cultivation Orb can no longer remove the modifier that causes you to lose all power charges on reaching maximum power charges. Its modifier pool changed (new life-loss options scaling Damage over Time, Decay and minion crit with maximum Life; the per-100-Mana spell crit and damage options were removed).' },
  { topic: 'crafting', subject: 'Corruption', text: 'Corrupting a Headhunter Unique Belt now has a chance to grant a special Corruption Enchantment that replaces a specific stolen Modifier with a different specific Modifier. Fixed a bug where corrupting an item could reroll the values of unscalable stats.' },

  // ── item mods ───────────────────────────────────────────────────────────
  { topic: 'item-mods', subject: 'Spell gem levels on caster weapons', text: 'Staff: up to +4 levels to all Spell Gems (previously +6) and up to +5 to specific Spell Gem tags (previously +7). Wand: up to +3 to all (previously +4) and up to +4 to specific tags (previously +5). Focus: +1 to all Spell Gems (previously up to +2). All of these are now prefixes instead of suffixes.' },
  { topic: 'item-mods', subject: 'Caster weapon damage prefixes', text: 'Prefixes on Staves, Wands and Foci that granted increased Spell damage or increased Damage of a specific type now grant "more" damage of that type instead. The values "have not been finalised, though they will generally be lower than the modifiers they replaced, particularly at higher tiers". Additional Suffix modifiers will be added to Staves, Wands and Foci; details not final.', pending: true },
  { topic: 'item-mods', subject: 'Weapon crit', text: 'Critical Hit Chance Modifiers on Martial Weapons now provide Increased Local Critical Hit Chance, 57-66% at Tier 1 (previously +4.41-5% to Critical Hit Chance at Tier 1). Existing items are not affected. The "of Unmaking" Modifier now grants 35-40% increased Critical Hit Chance (previously 35-38%).' },
  { topic: 'item-mods', subject: 'Gloves', text: 'Critical Hit Chance Modifiers can now roll on Gloves. Critical Damage Bonus Modifiers can no longer roll on Gloves.' },
  { topic: 'item-mods', subject: 'Life on armour', text: 'Maximum Life Modifiers on Armour now have values of +225-250 at Tier 1 for Body Armour (previously +200-214), with lower Tiers adjusted accordingly.' },
  { topic: 'item-mods', subject: 'New weapon suffixes', text: 'Added 18 new Suffix Modifiers that can roll on Weapons (the notes do not list them).' },
  { topic: 'item-mods', subject: 'Jewellery damage and cast speed', text: 'Tier 1 values: increased Spell Damage on Amulets 39-45% (previously 27-30%); increased Fire, Cold, Lightning and Chaos Damage on Rings 35-40% each (previously 27-30%). Increased Cast Speed: Jewellery 21-24% (previously 25-28%), Wands and Foci 28-30% (previously 33-35%), Staves 43-48% (previously 50-52%).' },
  { topic: 'item-mods', subject: 'Quivers', text: 'Cremating, Entombing and Electrocuting (added Fire, Cold, Lightning Damage to Attacks) can no longer roll on Quivers. Tier 1 increased Projectile Speed 36-40% (previously 42-46%); increased Damage with Bow Skills 41-45% (previously 51-58%). Toxic Quiver implicit: 15-25% increased Magnitude of Poisons you Inflict. Serrated Quiver implicit: Attacks have a 15-20% chance to Maim on Hit.' },
  { topic: 'item-mods', subject: 'Two-hand added damage', text: 'The Physical and Elemental Added Damage Explicit Modifiers on Two-hand Weapons were reduced by roughly 9%.' },

  // ── weapons and armour ──────────────────────────────────────────────────
  { topic: 'weapons-armour', subject: 'New weapon classes', text: 'Duelist: One Hand Swords and Two Hand Swords. Shadow: Daggers and Traps. Swords, Daggers and Traps were added as reward options for the Corrupted Precursor Beacon.' },
  { topic: 'weapons-armour', subject: 'Shields', text: 'Shields have been split into three item classes: Tower Shields, Crest Shields and Targes. All three, as well as Bucklers, are still considered Shields. Targes now grant Parry instead of Raise Shield.' },
  { topic: 'weapons-armour', subject: 'Two-handers', text: 'Two-handed Martial Weapons now deal roughly 1.3 times the damage of a One-handed Martial Weapon (previously roughly 1.4 times). This affects Quarterstaves, Two-hand Maces and Crossbows.' },
  { topic: 'weapons-armour', subject: 'Base stat changes', text: 'Attack Speed, Critical Hit Chance and base Damage of many Martial Weapons were adjusted (spears and one-hand maces mostly slower, two-hand maces mostly faster). If a weapon had an Attack Speed adjustment, its base Damage also changed. Several mace bases gained or changed implicits; existing items are not affected by the implicit changes.' },

  // ── jewels ──────────────────────────────────────────────────────────────
  { topic: 'jewels', subject: 'Jewel sockets', text: 'Jewel Sockets no longer appear on the main attribute highways of the Passive Skill Tree. There are now 63 Jewel Sockets, behind Notables and connecting parts of the tree. Existing characters can reclaim unsocketed Jewels with the /reclaimjewels chat command.' },
  { topic: 'jewels', subject: 'Radius jewels', text: 'The effect Radius of all Jewels that modify Passives in a radius has been lowered by 30%. This includes Unique items, and existing items are affected. Against the Darkness: Notable Passive Skills in Radius also grant +6-8 to Spirit (previously +8-12).' },
  { topic: 'jewels', subject: 'Jewel modifier pool', text: 'Most jewel modifiers now have a smaller range of possible values. Critical Hit Chance Modifiers can no longer roll on Jewels. Weapon- and skill-type-specific critical damage bonus modifiers are no longer obtainable on jewels; increased Critical Damage Bonus and increased effect of Ailments from Critical hits can roll on all jewel types. Attack Speed with specific Weapon types can no longer roll, only increased Attack Speed for all weapon types. 16 new Jewel Modifiers and 14 new Time-Lost Jewel Modifiers relate to Duelist, Shadow and Warrior.' },
  { topic: 'jewels', subject: 'Liquid Emotions', text: 'Ancient Liquid Despair: increased Ailment Magnitude on Emeralds and increased Skill Effect Duration on Sapphires (previously crit chance for attacks and spells). Concentrated Liquid Fear and Ancient Concentrated Liquid Fear: Critical Hit Damage on all Jewels. Ancient Potent Liquid Melancholy: on any Time-Lost Jewel, Upgrades Radius to Large (previously Very Large) and 25% reduced effect of Small Passive Skills in Radius.' },
  { topic: 'jewels', subject: 'The Adorned', text: 'The Adorned (Unique Jewel) now has 13-127% Increased Effect of Jewel Socket Passive Skills Containing Corrupted Magic Jewels (previously 0-150%) and 3-29% for those Containing Corrupted Rare Jewels (previously 0-75%).' },

  // ── runes ───────────────────────────────────────────────────────────────
  { topic: 'runes', subject: 'Legacy Runes', text: 'Aldur\'s Legacy Runes are now Socket-Bound. They can no longer be socketed in the Martial Artist Runic Meridian Tattoos; /reclaimsocketboundtattooedrunes reclaims Legacy Runes that were Tattooed. Astrid\'s Creativity Rune is also Socket-Bound. Legacy of Kingsguard is disabled (existing items unaffected). Legacy of a Worthy Foe was renamed Legacy of Eyes of the Runefather.' },
  { topic: 'runes', subject: 'Legacy Rune values', text: 'Hoghunt: +3% to Critical Hit Chance (previously +5%). Runeseeker\'s Call: 65% Increased Effect of Socketed Runes for Wands (previously 75%). The Unleashed: 20% of Damage Taken from hits bypasses Energy Shield below half (previously 25%). Wanderlust: 66% reduced Slowing Potency of Debuffs on You (previously unaffected by Slows). Smiling Knight: 50% chance to Aggravate Bleed on Critical Hit (previously 100%). Elevore: Use a Random Charm when you Deflect a Hit (previously charm charges per second and +1 Charm Slot). Edyrn\'s Tusks and The Blood Thorn no longer cause Bleeding on Hit.' },
  { topic: 'runes', subject: 'Other socketables', text: 'New Soul Core of Vizoma. Soul Core of Quipolatl is now Limited to 1. Thrud\'s Might no longer allows items it is socketed into to roll increased speed or critical modifier magnitudes. Saqawal\'s Rune of the Sky: Gain 7% of Damage as Extra Damage of All Elements on Wand or Staff (previously 5%). Warding Rune of Equinox: 60% Less Mana Regeneration Rate (previously 40%). Idol of Maxarius: +0.30 Flask Charges Per Second in a Sceptre (previously +0.20). Idol of Thruldana in a Martial Weapon: targets can be affected by +1 of your Poisons, Poisons you inflict deal Damage 10% slower.' },

  // ── gems ────────────────────────────────────────────────────────────────
  { topic: 'gems', subject: 'Renames and removals', text: 'About 30 support gems were renamed, Cold/Fire/Lightning Penetration merged into Elemental Penetration, and about 33 supports were removed. See GEM_RENAMES_1_0, GEM_CONVERSIONS_1_0 and GEMS_REMOVED_1_0; add_gem tries both names.' },
  { topic: 'gems', subject: 'Chaos damage over time', text: 'Chaos Damage over Time skills such as Essence Drain were rescaled to deal slightly less early and scale harder at high gem levels (Essence Drain: 2368.1 Chaos Damage per second at level 30, previously 1955.8). Contagion and Essence Drain apply Decay.' },
  { topic: 'gems', subject: 'Poison pustules', text: 'Pustules created by Toxic Domain and Poison Spores Support no longer predict how much Poison damage the target would take when applied; they gain bonuses over time as the target takes damage from that Poison.' },
  { topic: 'gems', subject: 'Wording', text: 'Most uses of the word Enemy in Skill, Support gem and stat descriptions were replaced with Target, to clarify they also work against player-created objects such as Ice Crystals or Tempest Bell.' },

  // ── passive tree ────────────────────────────────────────────────────────
  { topic: 'passive-tree', subject: 'Refund and data', text: 'Existing characters get a free Passive Tree refund. The Passive Skill Tree data and JSON "will be available shortly before release", so tree tools run on Early Access data until Path of Building ships the 1.0 tree.', pending: true },
  { topic: 'passive-tree', subject: 'New passives', text: 'Added 140 Duelist-themed passives (Duelist/Mercenary), 166 Shadow-themed (Shadow/Monk), 31 Huntress-themed, 22 Fissure-themed (Warrior), 20 Fragment Skill passives, 37 Totem passives (Warrior/Druid), 23 Physical Spell and Pin passives (Witch/Sorceress), 12 Decay passives, 5 Recoup Speed passives (Druid) and 8 Ignite Speed and Fire Damage passives (Mercenary). Small Recoup passives are 4% (previously 3%).' },
  { topic: 'passive-tree', subject: 'New keystones', text: 'Emergency Aid, Trarthan Ingenuity, Arcane Archery (You can equip a Wand while wielding a Bow; 50% reduced bonuses gained from Equipped Wand), Withering Disintegration, Indomitable Will (modifiers adding a percentage of maximum Energy Shield to Stun or Ailment Threshold add a percentage of maximum Mana instead) and Embrace the Night.' },
  { topic: 'passive-tree', subject: 'Reworked keystones', text: 'Pain Attunement: "Deal 20% more Damage for 8 seconds when you are Hit by an Enemy when on Low Life" and "Hits against you have 50% more Critical Damage Bonus". Unwavering Stance: "Cannot be Light Stunned", "Hits you take while Sprinting build up 35% Heavy Stun instead of Heavily Stunning", "Sprint bonus is halved". Dance with Death moved to the Duelist area and is now built around Parry.' },
  { topic: 'passive-tree', subject: 'Aftershocks', text: 'All sources of Slam Aftershock chance are now Surpassing, and more of the stat is available.' },

  // ── campaign and league ─────────────────────────────────────────────────
  { topic: 'campaign-league', subject: 'Campaign', text: 'The campaign is six acts. The Interludes were removed, and the Interlude quests (Recruit the Ezomytes, Recruit the Maraketh, Recruit the Vaal, Clearing the Way, Howling Winds, Siege of Oriath) are disabled. Campaign experience was adjusted to reduce cases of being underlevelled.' },
  { topic: 'campaign-league', subject: 'Launch league', text: 'Conquerors of Wraeclast, with Standard, Hardcore and Solo Self-Found variants. You recruit troops with Varric, fight battles alongside your army, pick one of three factions in the endgame and conquer castles; castle treasury rooms hold gold, items and the league reforging material. Commanders can be assigned troops and Waystones to clear maps for you.' },

  // ── endgame ─────────────────────────────────────────────────────────────
  { topic: 'endgame', subject: 'Core Atlas Tree', text: 'Completely recreated with the existing bonuses combined into far fewer nodes; some difficulty nodes are now optional multi-choice nodes. 75 points fully allocate it. Points come only from maps with Icons in the fortress or quest objectives, and more points are available than required.' },
  { topic: 'endgame', subject: 'League pinnacle bosses', text: 'Defeating League Pinnacle Bosses now awards 3 Atlas Passive Points from their Atlas Passive Tree (previously 6). Expedition is not affected.' },
  { topic: 'endgame', subject: 'Maps that can be failed', text: 'These Maps can now be failed (not repeatable on death): The Jade Isles, Sacred Reservoir, Derelict Mansion, Sealed Vault, The Patriarch Halls and The Matriarch Halls.' },
];

/**
 * Filter the reference by topic and/or free text. `query` is split on whitespace and
 * every word must appear in the subject or text (case-insensitive).
 */
export function findPatchFacts(opts: { topic?: string; query?: string } = {}): PatchFact[] {
  const topic = opts.topic?.trim().toLowerCase();
  const words = (opts.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return PATCH_FACTS_1_0.filter(f => {
    if (topic && f.topic !== topic) return false;
    if (words.length === 0) return true;
    const hay = `${f.subject} ${f.text}`.toLowerCase();
    return words.every(w => hay.includes(w));
  });
}

export function isPatchTopic(value: string): value is PatchTopic {
  return Object.prototype.hasOwnProperty.call(PATCH_TOPICS, value);
}
