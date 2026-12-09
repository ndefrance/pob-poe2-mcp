import type { PoBBuild, BuildValidation, ValidationIssue, FlaskAnalysis } from "../types.js";
import { MECHANICS_1_0, POE2_PATCH } from "../data/poe2Patch.js";

export class ValidationService {
  /**
   * Validate a complete build and return all issues found
   *
   * @param build - Build data from XML
   * @param flaskAnalysis - Flask analysis (optional)
   * @param luaStats - Stats from Lua bridge (optional, more accurate)
   */
  validateBuild(
    build: PoBBuild,
    flaskAnalysis: FlaskAnalysis | null = null,
    luaStats?: any
  ): BuildValidation {
    const criticalIssues: ValidationIssue[] = [];
    const warnings: ValidationIssue[] = [];
    const recommendations: ValidationIssue[] = [];

    // Prefer Lua stats, fall back to XML stats
    const stats = luaStats || this.extractStats(build);

    // Run validation rules
    this.validateResistances(stats, criticalIssues, warnings);
    this.validateDefenses(stats, build, criticalIssues, warnings);
    this.validateMana(stats, build, criticalIssues, warnings, recommendations);
    this.validateAccuracy(stats, build, criticalIssues, warnings);
    this.validateImmunities(flaskAnalysis, criticalIssues, warnings, recommendations);
    this.validateDefensiveLayers(stats, warnings, recommendations);
    this.validateDamageScaling(build, recommendations);

    // Calculate overall score
    const overallScore = this.calculateScore(criticalIssues, warnings, recommendations);
    const isValid = criticalIssues.length === 0;

    // Generate summary
    const summary = this.generateSummary(overallScore, criticalIssues, warnings);

    return {
      isValid,
      overallScore,
      criticalIssues,
      warnings,
      recommendations,
      summary,
    };
  }

  private extractStats(build: PoBBuild): Map<string, number> {
    const stats = new Map<string, number>();

    if (!build.Build?.PlayerStat) {
      return stats;
    }

    const statArray = Array.isArray(build.Build.PlayerStat)
      ? build.Build.PlayerStat
      : [build.Build.PlayerStat];

    for (const stat of statArray) {
      const value = parseFloat(stat.value);
      if (!isNaN(value)) {
        stats.set(stat.stat, value);
      }
    }

    return stats;
  }

  private validateResistances(
    stats: any,
    criticalIssues: ValidationIssue[],
    warnings: ValidationIssue[]
  ): void {
    // Get resist value (works with both Lua stats object and Map from XML).
    // Returns null when the stat is absent so callers can skip checks rather
    // than treating a missing stat as 0% (which would be a false positive).
    const getResist = (key: string): number | null => {
      if (typeof stats.get === 'function') {
        const v = stats.get(key);
        return v != null ? Number(v) : null;
      }
      return stats[key] != null ? Number(stats[key]) : null;
    };

    const resistCap = 75;
    const resistances = [
      { key: 'FireResist', name: 'Fire' },
      { key: 'ColdResist', name: 'Cold' },
      { key: 'LightningResist', name: 'Lightning' },
      { key: 'ChaosResist', name: 'Chaos' },
    ];

    for (const { key, name } of resistances) {
      const value = getResist(key);
      if (value == null) continue; // stat unavailable — skip rather than false-positive

      if (key !== 'ChaosResist' && value < resistCap) {
        criticalIssues.push(this.createResistIssue(name, value, resistCap));
      } else if (key === 'ChaosResist') {
        if (value < -30) {
          criticalIssues.push(this.createChaosResistWarning(value, 'critical'));
        } else if (value < 0) {
          warnings.push(this.createChaosResistWarning(value, 'warning'));
        }
      }
    }
  }

  private createResistIssue(name: string, current: number, cap: number): ValidationIssue {
    return {
      severity: 'critical',
      category: 'resistances',
      title: `${name} Resistance Too Low`,
      description: `${name} resistance is ${current}%. You need ${cap}% for endgame content.`,
      currentValue: current,
      recommendedValue: cap,
      suggestions: [
        `Add +${cap - current}% ${name} Resistance to gear (Essence of relevant element on jewelry, or rune slot)`,
        `Use a ${name.toLowerCase()} resistance flask temporarily`,
        `Allocate resistance nodes on the passive tree`,
        `Upgrade jewelry — Prismatic Ring (+all res implicit), ${name === 'Cold' ? 'Sapphire' : name === 'Fire' ? 'Ruby' : name === 'Lightning' ? 'Topaz' : 'Amethyst'} Ring + rare suffixes`,
      ],
      location: 'Gear',
    };
  }

  private createChaosResistWarning(value: number, severity: 'critical' | 'warning'): ValidationIssue {
    const isCritical = severity === 'critical';
    return {
      severity,
      category: 'resistances',
      title: isCritical ? 'Chaos Resistance Critically Low' : 'Negative Chaos Resistance',
      description: isCritical
        ? `Chaos resistance is ${value}%. This is dangerously low — chaos damage bypasses energy shield and will kill you quickly in endgame content.`
        : `Chaos resistance is ${value}%. Negative chaos resist makes you take more chaos damage.`,
      currentValue: value,
      recommendedValue: isCritical ? 20 : 0,
      suggestions: [
        `Add chaos resistance suffixes to jewelry (rings, amulet, belt) — PoE2 chaos res caps at 75%`,
        `Wear an Amethyst Ring base (chaos res implicit)`,
        `Consider chaos resistance notables on the tree`,
        ...(isCritical ? [`Prioritize this — at ${value}% you take ${Math.round((1 + Math.abs(value) / 100) * 100)}% of chaos damage`] : []),
      ],
      location: 'Gear',
    };
  }

  private validateDefenses(
    stats: any,
    build: PoBBuild,
    criticalIssues: ValidationIssue[],
    warnings: ValidationIssue[]
  ): void {
    // Get defense stats (works with both Lua stats object and Map from XML)
    const getDefense = (key: string): number => {
      return typeof stats.get === 'function' ? (stats.get(key) || 0) : (stats[key] || 0);
    };

    const life = getDefense('Life');
    const es = getDefense('EnergyShield');
    const level = parseInt(build.Build?.level || '0', 10);

    // Determine if this is a life or ES build
    const isESBuild = es > life;
    const effectiveHP = isESBuild ? es : life;

    // Expected HP by level (rough guidelines)
    let expectedHP = 3000; // Base expectation
    if (level >= 80) expectedHP = 4500;
    if (level >= 90) expectedHP = 5500;
    if (level >= 95) expectedHP = 6000;

    if (effectiveHP < expectedHP) {
      const hpType = isESBuild ? 'Energy Shield' : 'Life';
      const deficit = expectedHP - effectiveHP;

      criticalIssues.push({
        severity: 'critical',
        category: 'defenses',
        title: `${hpType} Pool Too Low`,
        description: `${hpType} is ${effectiveHP.toFixed(0)} at level ${level}. Expected at least ${expectedHP} for endgame content. You're ${deficit.toFixed(0)} ${hpType.toLowerCase()} short.`,
        currentValue: effectiveHP,
        recommendedValue: expectedHP,
        suggestions: isESBuild
          ? [
              `Increase %ES on gear (body armour, helm, shield)`,
              `Allocate more ES nodes on the passive tree`,
              `Consider Spirit-cost ES reservation skills if available`,
              `Upgrade body armour to a higher base ES roll`,
            ]
          : [
              `Look for nearby +max life nodes and life clusters on the passive tree`,
              `Add +maximum life to jewelry (rings, amulets, belt) and body armour`,
              `Increase %maximum life from gear and tree`,
              `Check that no notable life keystones are currently dropping you down (e.g. life-to-ES conversion keystones)`,
            ],
        location: isESBuild ? 'Gear & Tree' : 'Gear & Tree',
      });
    } else if (effectiveHP < expectedHP * 1.2) {
      // Within 20% of expected - give a warning
      const hpType = isESBuild ? 'Energy Shield' : 'Life';
      warnings.push({
        severity: 'warning',
        category: 'defenses',
        title: `${hpType} Pool Marginal`,
        description: `${hpType} is ${effectiveHP.toFixed(0)}. This is barely adequate for level ${level}. Consider increasing it for safety.`,
        currentValue: effectiveHP,
        recommendedValue: expectedHP * 1.2,
        suggestions: [
          `Add more ${hpType.toLowerCase()} to gear`,
          `Look for nearby ${hpType.toLowerCase()} nodes on the tree`,
        ],
        location: 'Gear & Tree',
      });
    }
  }

  private validateMana(
    stats: any,
    build: PoBBuild,
    criticalIssues: ValidationIssue[],
    warnings: ValidationIssue[],
    recommendations: ValidationIssue[]
  ): void {
    // Get mana stats (works with both Lua stats object and Map from XML)
    const getMana = (key: string): number => {
      return typeof stats.get === 'function' ? (stats.get(key) || 0) : (stats[key] || 0);
    };

    const mana = getMana('Mana');
    const manaUnreserved = getMana('ManaUnreserved');
    const manaRegen = getMana('ManaRegen');

    // Skip if no mana data available
    if (mana === 0 && manaUnreserved === 0) {
      return;
    }

    // Check unreserved mana
    if (manaUnreserved < 50) {
      criticalIssues.push({
        severity: 'critical',
        category: 'mana',
        title: 'Insufficient Unreserved Mana',
        description: `Only ${manaUnreserved.toFixed(0)} unreserved mana. You need at least 50 to cast most skills.`,
        currentValue: manaUnreserved,
        recommendedValue: 100,
        suggestions: [
          'Reduce reservation (PoE2: check Spirit reservations, not just mana auras)',
          'Add -X to mana cost of skills affixes to rings or amulet',
          'Use a Mana Flask with Mixologist suffix for sustained casting',
          'Increase max mana via gear (Sapphire-tier jewelry, hybrid mana rolls)',
        ],
        location: 'Gear & Skills',
      });
    } else if (manaUnreserved < 100) {
      warnings.push({
        severity: 'warning',
        category: 'mana',
        title: 'Low Unreserved Mana',
        description: `${manaUnreserved.toFixed(0)} unreserved mana is low. You may struggle with mana-intensive skills.`,
        currentValue: manaUnreserved,
        recommendedValue: 150,
        suggestions: [
          'Reduce reservation slightly (Spirit or Mana, depending on what is being reserved)',
          'Add -mana cost of skills affixes to gear',
          'Consider increasing mana pool or regeneration',
        ],
        location: 'Gear & Skills',
      });
    }

    // Check mana regeneration for caster builds (if mana costs are significant)
    if (manaRegen > 0 && manaRegen < 50 && manaUnreserved > 100) {
      recommendations.push({
        severity: 'info',
        category: 'mana',
        title: 'Low Mana Regeneration',
        description: `${manaRegen.toFixed(1)} mana/s regeneration may be insufficient for sustained casting.`,
        currentValue: manaRegen,
        recommendedValue: 100,
        suggestions: [
          'Enable a mana regeneration buff if available (Clarity-equivalent in PoE2)',
          'Allocate mana regeneration nodes on the passive tree',
          'Add #% increased mana regeneration affixes to gear',
          'Use a mana flask for long fights or reserve less Spirit',
        ],
        location: 'Gear & Tree',
      });
    }
  }

  private validateAccuracy(
    stats: any,
    build: PoBBuild,
    criticalIssues: ValidationIssue[],
    warnings: ValidationIssue[]
  ): void {
    // Get accuracy stats (works with both Lua stats object and Map from XML)
    const getAccuracy = (key: string): number => {
      return typeof stats.get === 'function' ? (stats.get(key) || 0) : (stats[key] || 0);
    };

    const hitChance = getAccuracy('HitChance');
    const accuracy = getAccuracy('Accuracy');

    // Skip if no accuracy data (likely a spell build)
    if (hitChance === 0 && accuracy === 0) {
      return;
    }

    // Check hit chance for attack builds
    if (hitChance > 0) {
      if (hitChance < 85) {
        criticalIssues.push({
          severity: 'critical',
          category: 'accuracy',
          title: 'Very Low Hit Chance',
          description: `${hitChance.toFixed(1)}% chance to hit means you miss ${(100 - hitChance).toFixed(1)}% of attacks. This severely reduces your DPS.`,
          currentValue: hitChance,
          recommendedValue: 95,
          suggestions: [
            'Add accuracy to gear (gloves, helmet, jewelry)',
            'Enable Precision aura',
            'Allocate accuracy nodes on the passive tree',
            'Consider using a "Hits can\'t be Evaded" weapon',
          ],
          location: 'Gear & Tree',
        });
      } else if (hitChance < 90) {
        warnings.push({
          severity: 'warning',
          category: 'accuracy',
          title: 'Low Hit Chance',
          description: `${hitChance.toFixed(1)}% chance to hit is below the recommended 95%+.`,
          currentValue: hitChance,
          recommendedValue: 95,
          suggestions: [
            'Add more accuracy to gear',
            'Enable or level up Precision aura',
            'Allocate nearby accuracy nodes',
          ],
          location: 'Gear & Tree',
        });
      }
    }
  }

  private validateImmunities(
    flaskAnalysis: FlaskAnalysis | null,
    criticalIssues: ValidationIssue[],
    warnings: ValidationIssue[],
    recommendations: ValidationIssue[]
  ): void {
    if (!flaskAnalysis) {
      return;
    }

    // Check for critical immunities
    if (!flaskAnalysis.hasBleedImmunity) {
      warnings.push({
        severity: 'warning',
        category: 'immunities',
        title: 'No Bleed Immunity',
        description: 'You have no way to remove bleeding. This is dangerous as bleeds can kill you rapidly while moving.',
        suggestions: [
          `Add a "of Staunching" suffix to your life flask`,
          `Use a flask with "Grants Immunity to Bleeding"`,
          `Corrupted Blood immunity can come from jewel corruptions`,
        ],
        location: 'Flasks',
      });
    }

    if (!flaskAnalysis.hasFreezeImmunity) {
      warnings.push({
        severity: 'warning',
        category: 'immunities',
        title: 'No Freeze Immunity',
        description: 'You have no freeze immunity. Getting frozen leaves you unable to act and is often fatal.',
        suggestions: [
          `Add freeze threshold mods to gear or flasks/charms`,
          `Use a charm with freeze removal (e.g. Thawing Charm)`,
          `Some keystones or ascendancy nodes grant freeze immunity`,
          `Cold resistance helps reduce ailment threshold; consider overcapping`,
        ],
        location: 'Flasks/Charms',
      });
    }

    // Poison immunity is less critical but still recommended
    if (!flaskAnalysis.hasPoisonImmunity) {
      recommendations.push({
        severity: 'info',
        category: 'immunities',
        title: 'Consider Poison Immunity',
        description: 'Poison immunity is useful for certain map mods and enemy types.',
        suggestions: [
          `Add a "of Curing" suffix to a utility flask`,
          `Poison immunity is less critical than freeze/bleed`,
        ],
        location: 'Flasks',
      });
    }
  }

  /**
   * Check that the build has at least 2 of 3 defensive layers:
   *   Avoidance (evasion, suppression, dodge, block)
   *   Mitigation (armour/PDR, endurance charges)
   *   Recovery (regen, leech)
   */
  private validateDefensiveLayers(
    stats: any,
    warnings: ValidationIssue[],
    recommendations: ValidationIssue[]
  ): void {
    const getS = (key: string): number =>
      typeof stats.get === 'function' ? (stats.get(key) || 0) : (stats[key] || 0);

    const evasion = getS('Evasion');
    const spellSuppression = getS('SpellSuppressionChance');
    const dodge = getS('DodgeChance') || getS('AttackDodgeChance');
    const block = getS('BlockChance');
    const armour = getS('Armour');
    const pdr = getS('PhysicalDamageReduction');
    const enduranceCharges = getS('EnduranceChargesMax');
    const lifeRegen = getS('LifeRegen');
    const life = getS('Life') || 1;
    const lifeRegenPct = (lifeRegen / life) * 100;
    const esRecharge = getS('ESRecharge');
    const lifeLeech = getS('LifeLeechGainRate');

    const hasAvoidance = spellSuppression >= 50 || evasion >= 10000 || dodge >= 20 || block >= 20;
    const hasMitigation = armour >= 10000 || pdr >= 20 || enduranceCharges >= 2;
    const hasRecovery = lifeRegenPct >= 1 || esRecharge >= 200 || lifeLeech > 0;

    const layerCount = [hasAvoidance, hasMitigation, hasRecovery].filter(Boolean).length;

    if (layerCount < 2) {
      warnings.push({
        severity: 'warning',
        category: 'defenses',
        title: `Only ${layerCount}/3 Defensive Layers Active`,
        description:
          'Exceptional builds layer avoidance + mitigation + recovery. ' +
          `Currently active: ${[
            hasAvoidance ? 'avoidance' : null,
            hasMitigation ? 'mitigation' : null,
            hasRecovery ? 'recovery' : null,
          ].filter(Boolean).join(', ') || 'none'}. ` +
          'A build relying on a single layer will die when that layer is bypassed.',
        suggestions: [
          !hasAvoidance ? 'Avoidance: evasion (Grace aura), spell suppression (50%), dodge (Acrobatics), or block (shield)' : 'Avoidance: ✓ active',
          !hasMitigation ? 'Mitigation: armour gear, endurance charges, or high physical damage reduction' : 'Mitigation: ✓ active',
          !hasRecovery ? 'Recovery: life regen nodes, life leech, or gain-on-hit' : 'Recovery: ✓ active',
        ].filter((s) => !s.endsWith('✓ active')),
        location: 'Gear & Tree',
      });
    } else if (layerCount === 2) {
      recommendations.push({
        severity: 'info',
        category: 'defenses',
        title: '2/3 Defensive Layers Active',
        description:
          `Good — you have ${[
            hasAvoidance ? 'avoidance' : null,
            hasMitigation ? 'mitigation' : null,
            hasRecovery ? 'recovery' : null,
          ].filter(Boolean).join(' + ')}. ` +
          'Adding the third layer would make the build significantly more resilient.',
        suggestions: [
          !hasAvoidance ? 'Missing avoidance: consider evasion, spell suppression, dodge, or block' : '',
          !hasMitigation ? 'Missing mitigation: consider armour, endurance charges, or PDR' : '',
          !hasRecovery ? 'Missing recovery: consider life regen, leech, or gain-on-hit' : '',
        ].filter(Boolean),
        location: 'Gear & Tree',
      });
    }
  }

  /**
   * Check damage scaling quality (for informational purposes).
   * Flags builds that likely rely only on "increased" modifiers with no "more" multipliers.
   */
  private validateDamageScaling(
    build: PoBBuild,
    recommendations: ValidationIssue[]
  ): void {
    if (!build.Skills?.SkillSet) return;

    const skillSets = Array.isArray(build.Skills.SkillSet)
      ? build.Skills.SkillSet
      : [build.Skills.SkillSet];

    // Check first skill set for main skill support gems
    for (const skillSet of skillSets) {
      const skillArray = Array.isArray(skillSet.Skill)
        ? skillSet.Skill
        : skillSet.Skill ? [skillSet.Skill] : [];

      if (skillArray.length === 0) continue;

      // Look at the first (assumed main) skill
      const mainSkill = skillArray[0];
      const gems = Array.isArray(mainSkill.Gem) ? mainSkill.Gem : mainSkill.Gem ? [mainSkill.Gem] : [];
      const supportNames = gems
        .filter((g: any) => g.name?.toLowerCase().includes('support'))
        .map((g: any) => (g.name || '').toLowerCase());

      if (supportNames.length < 2) return; // Not enough gems to evaluate

      const moreMultiplierGems = new Set([
        'controlled destruction', 'elemental focus', 'multistrike', 'spell echo',
        'swift affliction', 'efficacy', 'minion damage', 'concentrated effect',
        'brutality', 'deadly ailments', 'vile toxins', 'cruelty', 'void manipulation',
        'impale', 'melee physical damage', 'close combat',
      ]);
      const hasPenetration = supportNames.some((n: string) =>
        n.includes('penetration') || n.includes('combustion')
      );
      const moreMultiplierCount = supportNames.filter((n: string) =>
        [...moreMultiplierGems].some((k) => n.includes(k))
      ).length;

      if (moreMultiplierCount === 0 && supportNames.length >= 3) {
        recommendations.push({
          severity: 'info',
          category: 'defenses', // reusing category for now
          title: 'No "More" Multiplier Supports Detected',
          description:
            'Main skill appears to use only "increased" damage supports. ' +
            'PoE2 "more" multiplier supports (Heft, Concentrated Area, ' +
            'Magnified Area, Premeditation, Hourglass, Primal Strikes, etc.) ' +
            'are multiplicative and are the primary way to scale DPS.',
          suggestions: [
            'Replace an "increased" support with a "more" multiplier',
            'Spell builds: Concentrated Area, Magnified Area, Hourglass, Spell Cascade',
            'Attack builds: Heft, Primal Strikes, Close Combat, Find Weakness (1.0 name of Ambush)',
            'DoT builds: Persistent Ground, Magnified Area, Withering Touch',
            'Projectile builds: Fork, Chain, Pierce, Longshot, Ice-Tipped Arrows',
          ],
          location: 'Skills',
        });
      }

      if (!hasPenetration && supportNames.length >= 4) {
        const isElemental = supportNames.some((n: string) =>
          n.includes('fire') || n.includes('cold') || n.includes('lightning') || n.includes('elemental')
        );
        if (isElemental) {
          recommendations.push({
            severity: 'info',
            category: 'defenses',
            title: 'No Penetration Support on Elemental Skill',
            description:
              'Endgame bosses have 40% elemental resistance. A penetration support can add ~25–35% effective DPS vs these targets.',
            suggestions: [
              'Add Elemental Penetration Support to main skill (1.0 replacement for Fire/Cold/Lightning Penetration)',
              'Combustion Support reduces enemy fire resistance on ignite',
              `Exposure applies ${MECHANICS_1_0.exposureResistance}% to Elemental Resistances by default in ${POE2_PATCH} (was -20%)`,
              'Exceptional versions provide even more penetration',
            ],
            location: 'Skills',
          });
        }
      }

      return; // Only check first skill group
    }
  }

  private calculateScore(
    criticalIssues: ValidationIssue[],
    warnings: ValidationIssue[],
    recommendations: ValidationIssue[]
  ): number {
    // Start at 10 (perfect)
    let score = 10;

    // Each critical issue removes 3 points
    score -= criticalIssues.length * 3;

    // Each warning removes 1 point
    score -= warnings.length * 1;

    // Each recommendation removes 0.25 points
    score -= recommendations.length * 0.25;

    // Clamp to 0-10
    return Math.max(0, Math.min(10, score));
  }

  private generateSummary(
    score: number,
    criticalIssues: ValidationIssue[],
    warnings: ValidationIssue[]
  ): string {
    if (score >= 9) {
      return 'Build is in excellent shape! Only minor improvements possible.';
    } else if (score >= 7) {
      return 'Build is solid but has some issues to address.';
    } else if (score >= 5) {
      return 'Build has notable problems that should be fixed before endgame content.';
    } else if (score >= 3) {
      return 'Build has serious issues that will make it struggle in maps.';
    } else {
      return 'Build has critical problems that must be fixed. It is not viable for endgame in its current state.';
    }
  }

  /**
   * Format validation results for display
   */
  formatValidation(validation: BuildValidation): string {
    let output = '=== Build Validation Report ===\n\n';

    output += `Overall Score: ${validation.overallScore.toFixed(1)}/10\n`;
    output += `Status: ${validation.summary}\n\n`;

    // Critical Issues
    if (validation.criticalIssues.length > 0) {
      output += `=== Critical Issues (${validation.criticalIssues.length}) ===\n`;
      for (const issue of validation.criticalIssues) {
        output += this.formatIssue(issue, '❌');
      }
      output += '\n';
    }

    // Warnings
    if (validation.warnings.length > 0) {
      output += `=== Warnings (${validation.warnings.length}) ===\n`;
      for (const issue of validation.warnings) {
        output += this.formatIssue(issue, '⚠️');
      }
      output += '\n';
    }

    // Recommendations
    if (validation.recommendations.length > 0) {
      output += `=== Recommendations (${validation.recommendations.length}) ===\n`;
      for (const issue of validation.recommendations) {
        output += this.formatIssue(issue, '💡');
      }
      output += '\n';
    }

    if (validation.isValid && validation.warnings.length === 0 && validation.recommendations.length === 0) {
      output += '✅ No issues found! Build looks great!\n';
    }

    return output;
  }

  private formatIssue(issue: ValidationIssue, icon: string): string {
    let output = `\n${icon} ${issue.title}\n`;
    output += `   ${issue.description}\n`;

    if (issue.currentValue !== undefined && issue.recommendedValue !== undefined) {
      output += `   Current: ${issue.currentValue} | Recommended: ${issue.recommendedValue}\n`;
    }

    if (issue.suggestions.length > 0) {
      output += `   Suggestions:\n`;
      for (const suggestion of issue.suggestions) {
        output += `   → ${suggestion}\n`;
      }
    }

    return output;
  }
}
