import type { ProposalDraft } from "@/types/immersion";

// Pure editing helpers for a proposal draft. Every function returns a new
// draft (never mutates) or the very same reference when the edit is invalid.
// Indexes (sectionIndex, parentIndex, parentItemIndex, dependsOn) are array
// indexes and are remapped after every removal.

const NAME_LIMIT = 100;
const ITEM_LIMIT = 200;

type Section = ProposalDraft["sections"][number];
type Item = ProposalDraft["items"][number];

function cleanName(value: string, limit: number): string | null {
  const name = value.trim();
  return name.length === 0 || name.length > limit ? null : name;
}

// Shifts an index that points after a removed array slot.
function shift(index: number, removed: number): number {
  return index > removed ? index - 1 : index;
}

function rootIndexes(sections: Section[]): number[] {
  return sections.flatMap((s, i) => (s.parentIndex === null ? [i] : []));
}

// ----- sections -----

export function renameSection(d: ProposalDraft, index: number, name: string): ProposalDraft {
  const clean = cleanName(name, NAME_LIMIT);
  if (clean === null || !d.sections[index]) return d;
  return { ...d, sections: d.sections.map((s, i) => (i === index ? { ...s, name: clean } : s)) };
}

export function canRemoveSection(d: ProposalDraft, index: number): boolean {
  const section = d.sections[index];
  if (!section) return false;
  return section.parentIndex !== null || rootIndexes(d.sections).length > 1;
}

export function removeSection(d: ProposalDraft, index: number): ProposalDraft {
  if (!canRemoveSection(d, index)) return d;
  const removed = d.sections[index];
  const oldParent = removed.parentIndex;

  // Children move up to the removed section's parent (or become roots).
  const sections: Section[] = d.sections
    .filter((_, i) => i !== index)
    .map((s) => {
      const parent = s.parentIndex === index ? oldParent : s.parentIndex;
      return { ...s, parentIndex: parent === null ? null : shift(parent, index) };
    });

  // Re-number positions of the group that received the lifted children.
  const groupParent = oldParent === null ? null : shift(oldParent, index);
  const group = sections
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.parentIndex === groupParent)
    .sort((a, b) => a.s.position - b.s.position || a.i - b.i);
  group.forEach(({ i }, position) => {
    sections[i] = { ...sections[i], position };
  });

  // Items go to the parent section, or to the first remaining root.
  const fallback = oldParent !== null ? shift(oldParent, index) : rootIndexes(sections)[0];
  const items = d.items.map((item) => ({
    ...item,
    sectionIndex: item.sectionIndex === index ? fallback : shift(item.sectionIndex, index),
  }));

  return { ...d, sections, items };
}

export function moveSection(d: ProposalDraft, index: number, dir: -1 | 1): ProposalDraft {
  const section = d.sections[index];
  if (!section) return d;
  const siblings = d.sections
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.parentIndex === section.parentIndex)
    .sort((a, b) => a.s.position - b.s.position || a.i - b.i);
  const at = siblings.findIndex(({ i }) => i === index);
  const neighbour = siblings[at + dir];
  if (!neighbour) return d;
  const a = section.position;
  const b = neighbour.s.position;
  return {
    ...d,
    sections: d.sections.map((s, i) =>
      i === index ? { ...s, position: b } : i === neighbour.i ? { ...s, position: a } : s,
    ),
  };
}

// ----- statuses -----

export function renameStatus(d: ProposalDraft, index: number, name: string): ProposalDraft {
  const clean = cleanName(name, NAME_LIMIT);
  const status = d.statuses[index];
  if (clean === null || !status) return d;
  if (d.statuses.some((s, i) => i !== index && s.name === clean)) return d;
  return {
    ...d,
    statuses: d.statuses.map((s, i) => (i === index ? { ...s, name: clean } : s)),
    items: d.items.map((item) => (item.statusName === status.name ? { ...item, statusName: clean } : item)),
  };
}

export function canRemoveStatus(d: ProposalDraft, index: number): boolean {
  const status = d.statuses[index];
  if (!status) return false;
  return d.statuses.some((s, i) => i !== index && s.category === status.category);
}

export function removeStatus(d: ProposalDraft, index: number): ProposalDraft {
  if (!canRemoveStatus(d, index)) return d;
  const removed = d.statuses[index];
  const target = d.statuses.find((s, i) => i !== index && s.category === removed.category);
  if (!target) return d;
  return {
    ...d,
    statuses: d.statuses.filter((_, i) => i !== index),
    items: d.items.map((item) => (item.statusName === removed.name ? { ...item, statusName: target.name } : item)),
  };
}

export function moveStatus(d: ProposalDraft, index: number, dir: -1 | 1): ProposalDraft {
  const target = index + dir;
  if (!d.statuses[index] || !d.statuses[target]) return d;
  const statuses = [...d.statuses];
  [statuses[index], statuses[target]] = [statuses[target], statuses[index]];
  return { ...d, statuses };
}

// ----- custom fields (values are keyed by field name) -----

export function renameField(d: ProposalDraft, index: number, name: string): ProposalDraft {
  const clean = cleanName(name, NAME_LIMIT);
  const field = d.customFields[index];
  if (clean === null || !field) return d;
  if (d.customFields.some((f, i) => i !== index && f.name === clean)) return d;
  if (clean === field.name) return d;
  return {
    ...d,
    customFields: d.customFields.map((f, i) => (i === index ? { ...f, name: clean } : f)),
    items: d.items.map((item) => {
      const values = item.customFieldValues;
      if (!values || !(field.name in values)) return item;
      // Rebuild to keep the key order stable.
      const renamed = Object.fromEntries(
        Object.entries(values).map(([key, value]) => [key === field.name ? clean : key, value]),
      );
      return { ...item, customFieldValues: renamed };
    }),
  };
}

export function removeField(d: ProposalDraft, index: number): ProposalDraft {
  const field = d.customFields[index];
  if (!field) return d;
  return {
    ...d,
    customFields: d.customFields.filter((_, i) => i !== index),
    items: d.items.map((item) => {
      const values = item.customFieldValues;
      if (!values || !(field.name in values)) return item;
      const rest = { ...values };
      delete rest[field.name];
      return { ...item, customFieldValues: rest };
    }),
  };
}

// ----- items -----

export function renameItem(d: ProposalDraft, index: number, title: string): ProposalDraft {
  const clean = cleanName(title, ITEM_LIMIT);
  if (clean === null || !d.items[index]) return d;
  return { ...d, items: d.items.map((item, i) => (i === index ? { ...item, title: clean } : item)) };
}

export function removeItem(d: ProposalDraft, index: number): ProposalDraft {
  if (!d.items[index]) return d;

  // The item and all of its descendants (via parentItemIndex) go away.
  const doomed = new Set<number>([index]);
  let grew = true;
  while (grew) {
    grew = false;
    d.items.forEach((item, i) => {
      if (!doomed.has(i) && item.parentItemIndex !== undefined && doomed.has(item.parentItemIndex)) {
        doomed.add(i);
        grew = true;
      }
    });
  }

  // new index of every survivor
  const remap = new Map<number, number>();
  d.items.forEach((_, i) => {
    if (!doomed.has(i)) remap.set(i, remap.size);
  });

  const items = d.items.flatMap((item, i): Item[] => {
    if (doomed.has(i)) return [];
    const next: Item = { ...item };
    // A survivor's parent is never removed (its descendants would be too).
    if (item.parentItemIndex !== undefined) next.parentItemIndex = remap.get(item.parentItemIndex);
    if (item.dependsOn) {
      next.dependsOn = item.dependsOn.flatMap((dep) => {
        const mapped = remap.get(dep);
        return mapped === undefined ? [] : [mapped];
      });
    }
    return [next];
  });

  return { ...d, items };
}
