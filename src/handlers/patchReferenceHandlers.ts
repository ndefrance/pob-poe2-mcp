/**
 * poe2_patch_reference: serve the verified 1.0 rule changes (mechanics, crafting,
 * item modifiers) so advice is not built on Early Access assumptions.
 */
import { CAMPAIGN_1_0, LAUNCH_LEAGUE_1_0, POE2_PATCH, POE2_PATCH_NOTES_URL } from '../data/poe2Patch.js';
import { findPatchFacts, isPatchTopic, PATCH_FACTS_1_0, PATCH_TOPICS, type PatchFact, type PatchTopic } from '../data/poe2PatchFacts.js';

export interface PatchReferenceArgs {
  topic?: string;
  search?: string;
}

function formatFact(f: PatchFact): string {
  return `- **${f.subject}**${f.pending ? ' (not final in the notes)' : ''}: ${f.text}`;
}

export function buildPatchReference(args: PatchReferenceArgs = {}): string {
  const topic = args.topic?.trim().toLowerCase();
  const search = args.search?.trim();
  const lines: string[] = [];

  lines.push(`=== Path of Exile 2 ${POE2_PATCH} reference ===`);
  lines.push(`Source: official patch notes, ${POE2_PATCH_NOTES_URL}`);
  lines.push('');

  if (topic && !isPatchTopic(topic)) {
    lines.push(`Unknown topic "${args.topic}". Topics: ${Object.keys(PATCH_TOPICS).join(', ')}.`);
    return lines.join('\n');
  }

  if (!topic && !search) {
    lines.push(`Campaign: ${CAMPAIGN_1_0.acts} acts, no Interludes. Launch league: ${LAUNCH_LEAGUE_1_0}.`);
    lines.push('');
    lines.push('Topics (pass `topic`, or `search` for free text such as "fractur" or "charm"):');
    for (const [name, about] of Object.entries(PATCH_TOPICS) as [PatchTopic, string][]) {
      const count = PATCH_FACTS_1_0.filter(f => f.topic === name).length;
      lines.push(`- ${name} (${count}): ${about}`);
    }
    lines.push('');
    lines.push('Gem renames and removals are handled by add_gem; class and ascendancy lists are in the lua_new_build description.');
    return lines.join('\n');
  }

  const facts = findPatchFacts({ topic, query: search });
  if (facts.length === 0) {
    lines.push(`Nothing in the ${POE2_PATCH} reference matches${topic ? ` topic "${topic}"` : ''}${search ? ` search "${search}"` : ''}.`);
    lines.push('That means this table has no entry, not that the patch changed nothing: check the notes.');
    return lines.join('\n');
  }

  const byTopic = new Map<PatchTopic, PatchFact[]>();
  for (const f of facts) {
    if (!byTopic.has(f.topic)) byTopic.set(f.topic, []);
    byTopic.get(f.topic)!.push(f);
  }
  for (const [name, group] of byTopic) {
    lines.push(`## ${name}: ${PATCH_TOPICS[name]}`);
    for (const f of group) lines.push(formatFact(f));
    lines.push('');
  }
  lines.push('Engine numbers still come from Path of Building data, which is Early Access data until its 1.0 update. Where this reference and a calculated stat disagree, the reference is the 1.0 rule.');
  return lines.join('\n');
}

export async function handlePatchReference(args: PatchReferenceArgs = {}) {
  return { content: [{ type: 'text' as const, text: buildPatchReference(args) }] };
}
