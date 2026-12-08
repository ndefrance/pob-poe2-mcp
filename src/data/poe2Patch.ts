/**
 * Patch-dependent PoE2 facts, in one place.
 *
 * Everything here is a constant the server cannot read from the PoB engine at the
 * point it needs it (static tool descriptions, advice text, name fallbacks). When a
 * game patch lands, this is the file to re-check.
 *
 * Sources:
 *  - NOTES: "Content Update 1.0.0 — Path of Exile 2: Full Release", official patch
 *    notes, https://pathofexile2.com/community/post/683 (read 2026-12-08).
 *  - TREE_0_5: PathOfBuilding-PoE2 `src/TreeData/0_5/tree.lua` at v0.24.0.
 *
 * The 1.0 passive tree JSON and the PoB data export were not published when this was
 * written, so nothing below is taken from 1.0 game data. Entries marked UNVERIFIED
 * must be confirmed against that data once PoB ships it.
 */

export const POE2_PATCH = '1.0.0';

export interface Poe2Class {
  ascendancies: string[];
  /** Weapon classes the notes introduce with the class. Set for the 1.0 classes only. */
  weapons?: string;
  /** Patch the class was added in, when it is not an Early Access class. */
  addedIn?: string;
}

/**
 * Classes and ascendancies.
 * Early Access classes: TREE_0_5 (PoB spelling, e.g. "Witchhunter"; the notes write
 * "Witch Hunter"). Duelist and Shadow: NOTES, "New Class" sections.
 */
export const POE2_CLASSES: Record<string, Poe2Class> = {
  Ranger:    { ascendancies: ['Deadeye', 'Pathfinder'] },
  Huntress:  { ascendancies: ['Amazon', 'Spirit Walker', 'Ritualist'] },
  Warrior:   { ascendancies: ['Titan', 'Warbringer', 'Smith of Kitava'] },
  Mercenary: { ascendancies: ['Tactician', 'Witchhunter', 'Gemling Legionnaire'] },
  Druid:     { ascendancies: ['Oracle', 'Shaman'] },
  Witch:     { ascendancies: ['Infernalist', 'Blood Mage', 'Lich', 'Abyssal Lich'] },
  Sorceress: { ascendancies: ['Stormweaver', 'Chronomancer', 'Disciple of Varashta'] },
  Monk:      { ascendancies: ['Martial Artist', 'Invoker', 'Acolyte of Chayula'] },
  Duelist:   { ascendancies: ['Knight', 'Master at Arms'], weapons: 'One Hand Sword / Two Hand Sword', addedIn: '1.0.0' },
  Shadow:    { ascendancies: ['Assassin', 'Infiltrator'], weapons: 'Dagger / Trap', addedIn: '1.0.0' },
};

export const POE2_CLASS_NAMES = Object.keys(POE2_CLASSES);

/** "Ranger: Deadeye, Pathfinder | Huntress: ..." for tool descriptions. */
export function describePoe2Classes(): string {
  return POE2_CLASS_NAMES
    .map((name) => `${name}: ${POE2_CLASSES[name].ascendancies.join(', ')}`)
    .join(' | ');
}

/** Class that owns an ascendancy, matched case-insensitively. */
export function classOfAscendancy(ascendancy: string | undefined): string | undefined {
  if (!ascendancy) return undefined;
  const wanted = ascendancy.trim().toLowerCase();
  return POE2_CLASS_NAMES.find((name) =>
    POE2_CLASSES[name].ascendancies.some((a) => a.toLowerCase() === wanted)
  );
}

/**
 * New skills listed for the 1.0 classes (NOTES). The notes give names only: no gem
 * level, tier or tags, so these are not ranked or split into starter and main skills.
 */
export const NEW_CLASS_SKILLS_1_0: Record<string, string[]> = {
  Duelist: [
    'Arcane Parry', 'Blade Conduit', 'Blade Plunge', 'Bloodied Blade', 'Charged Slash', 'Cyclone',
    'Earthrend', 'Echoing Strikes', 'Engage', 'Eviscerate', "Gladiator's Prowess", 'Haemorrhage',
    'Intimidate', 'Perforate', 'Rain of Steel', 'Rending Dash', 'Sand Scour', 'Sandblast',
    'Seething Metal', 'Slicing Winds', 'Shock and Awe', 'Skewer', 'Worldcutter',
  ],
  Shadow: [
    'Blade of Night', 'Blade Vortex', 'Cloak of Darkness', 'Cluster Trap', 'Cobra Lash',
    'Concussive Trap', 'Contingency Plan', 'Detonate', 'Duplicity', 'Eclipse', 'Electrocution Trap',
    'Ethereal Knives', 'Fire Trap', 'Freezing Trap', 'Grim Bargain', 'Jagged Edge', 'Nightmare',
    'Null Trap', 'Pestilent Volley', 'Poison Trap', 'Scrap Collector', 'Shadow Assault',
    'Shadow Extraction', 'Shroud', "Viper's Bite", 'Viper Strike', "Weaver's Trap",
    'Whirling Blades', 'Whispers of the Damned',
  ],
};

/**
 * Gems renamed in 1.0 (NOTES, skill and support change sections): old name → new name.
 * Tiered supports are keyed with their tier, exactly as the notes list them.
 *
 * UNVERIFIED, because the notes contradict themselves:
 *  - "Galvanic Shards" is renamed to "Shockburst Shards" in two places, but the
 *    Microtransaction section states the opposite direction.
 *  - "Rapid Attacks III" is listed both as renamed to "Frantic Rapid Attacks" and as
 *    no longer obtainable.
 */
export const GEM_RENAMES_1_0: Record<string, string> = {
  // Skills
  'Galvanic Shards': 'Shockburst Shards',
  'Shockburst Rounds': 'Galvanic Rounds',
  'Mirage Archer': 'Projected Mirage',
  // Supports
  'Accelerated Growth II': 'Malignant Growth',
  'Ambush': 'Find Weakness',
  'Ammo Conservation III': 'Measured Ammo Conservation',
  'Bidding III': "Master's Will",
  'Blind I': 'Surprise Attack',
  'Blind II': 'Blinding Potency',
  'Brutality III': 'Pure Brutality',
  'Crescendo III': 'Ancestral Crescendo',
  'Elemental Armament III': 'Elemental Conflux',
  'Empowered Sparks I': 'Charged Sparks',
  'Empowered Sparks II': 'Polar Sparks',
  'Eternal Flame III': 'Inferno',
  'Fresh Clip I': 'Fresh Clip',
  'Fresh Clip II': 'Rapid Clip',
  'Inhibitor': 'Charge Inhibitor',
  'Jagged Ground II': 'Tectonic Ground',
  'Nova Projectiles II': 'Burst Nova',
  'Overcharge': 'Overamplification',
  'Pin I': 'Pin',
  'Profanity II': 'Pervasive Profanity',
  'Projectile Acceleration II': 'Phasing',
  'Projectile Deceleration I': 'Heavy Projectiles I',
  'Projectile Deceleration II': 'Heavy Projectiles II',
  'Rapid Attacks III': 'Frantic Rapid Attacks',
  'Refraction III': 'Subjugation',
  'Remnant Potency II': 'Remnant Resonance',
  'Stun III': 'Relentless Stun',
  'Swift Affliction III': 'Acute Affliction',
  'Thrill of the Kill': 'Thrill of the Kill I',
  'Upheaval II': 'Seismic Upheaval',
};

/**
 * Supports that can no longer be obtained in 1.0 and were converted into another
 * support (NOTES): old name → replacement.
 */
export const GEM_CONVERSIONS_1_0: Record<string, string> = {
  'Cold Penetration': 'Elemental Penetration',
  'Fire Penetration': 'Elemental Penetration',
  'Lightning Penetration': 'Elemental Penetration',
};

/** Supports removed in 1.0 with no replacement named in the notes. */
export const GEMS_REMOVED_1_0: string[] = [
  'Admixture', 'Barbs III', 'Blindside', 'Bounty II', 'Branching Fissures', "Brutus' Brain",
  "Catha's Brilliance", 'Catharsis', 'Commiserate', 'Crackling Barrier', 'Excise', 'Execrate',
  'Fire Penetration II', 'Incision', 'Inexorable Critical I', 'Inexorable Critical II', 'Overreach',
  'Persistent Ground III', 'Pin II', 'Pin III', 'Pinpoint Critical', 'Practical Magic II',
  'Projectile Acceleration III', 'Refutation', 'Reinforced Totems I', 'Reinforced Totems II',
  'Remnant Potency III', 'Rending Apex', 'Syzygy', 'Upwelling I', 'Upwelling II',
  'Urgent Totems III', 'Volatility',
];

const lowerKeyed = (table: Record<string, string>): Map<string, string> =>
  new Map(Object.entries(table).map(([from, to]) => [from.toLowerCase(), to]));

const FORWARD = lowerKeyed({ ...GEM_RENAMES_1_0, ...GEM_CONVERSIONS_1_0 });
// Reverse lookup covers renames only: a conversion has several old names for one new one.
const REVERSE = new Map(Object.entries(GEM_RENAMES_1_0).map(([from, to]) => [to.toLowerCase(), from]));

/**
 * Other names the same gem may be filed under in an engine whose data is one patch
 * away from the caller's: the 1.0 name for a 0.5 name, and the 0.5 name for a 1.0
 * name. Lets a gem request succeed against either data set.
 */
export function alternateGemNames(name: string): string[] {
  const key = name.trim().toLowerCase();
  const out: string[] = [];
  const forward = FORWARD.get(key);
  if (forward) out.push(forward);
  const reverse = REVERSE.get(key);
  if (reverse) out.push(reverse);
  return out;
}

/** The name a gem goes by in 1.0, or the input when the notes do not rename it. */
export function currentGemName(name: string): string {
  return FORWARD.get(name.trim().toLowerCase()) ?? name;
}

/** Player mechanics changed in 1.0 that this server's advice text depends on (NOTES, "Player Changes"). */
export const MECHANICS_1_0 = {
  /** "You can now have up to a maximum of 6 Charm Slots (previously 3)." */
  maxCharmSlots: 6,
  /** "Exposure now applies -30% to Elemental Resistances if not otherwise specified (previously -20%)." */
  exposureResistance: -30,
  /** "Poison now has a base duration of 4 seconds (previously 2)." */
  poisonBaseDurationSeconds: 4,
  /** "The base duration of Ignite is now 5 seconds (previously 4 seconds)." */
  igniteBaseDurationSeconds: 5,
  /** Bleeding base magnitude: 30% of the Hit's pre-mitigation Physical damage per second (previously 15%). */
  bleedBaseMagnitudePercent: 30,
  /** Critical Weakness: +1% Total Critical Hit Chance per stack, 8 seconds, 10 stacks. */
  criticalWeaknessMaxStacks: 10,
  /** "Impale ... now has a default limit of 20 stacks (previously 60)." */
  impaleMaxStacks: 20,
  /** "The Volatility buff is no longer obtainable." */
  volatilityRemoved: true,
} as const;

/** Campaign shape in 1.0 (NOTES): six acts, Interludes removed. */
export const CAMPAIGN_1_0 = {
  acts: 6,
  interludes: false,
} as const;

/** Challenge league that launches with 1.0 (NOTES). Standard, Hardcore and SSF variants exist. */
export const LAUNCH_LEAGUE_1_0 = 'Conquerors of Wraeclast';

/** Weapon classes added in 1.0 (NOTES, "New Class" sections). */
export const NEW_WEAPON_CLASSES_1_0 = ['One Hand Sword', 'Two Hand Sword', 'Dagger', 'Trap'] as const;
