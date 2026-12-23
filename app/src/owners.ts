import canadian from '../../data/canadian-owners.json';
import type { BrandReply } from '../../server/brands.ts';
import type { OwnerLink } from '../../shared/brandCheck.ts';
import { toId } from '../../shared/names.ts';

export type OwnedBrand = { brand: string; chain: string[]; verified: boolean; links: OwnerLink[] };
export type OwnerGroup = { owner: string; kg: number; brands: OwnedBrand[] };

// "Nestlé S.A." and "Nestle" are one company.
export const ownerKey = (name: string) =>
  toId(name).replace(/^the-/, '').replace(/(-(inc|incorporated|s-a|sa|company|corporation|corp|co|limited|ltd|llc|plc|group|international))+$/, '');

export function groupByOwner(entries: { brand: string; kg: number; reply: BrandReply }[]): OwnerGroup[] {
  const groups = new Map<string, OwnerGroup>();
  for (const { brand, kg, reply } of entries) {
    const links = reply.status === 'found' ? reply.brand.chain : [];
    const owner = links.at(-1)?.company ?? 'Unknown';
    const group = groups.get(ownerKey(owner)) ?? { owner, kg: 0, brands: [] };
    groups.set(ownerKey(owner), group);
    group.kg += kg;
    if (!group.brands.some((b) => toId(b.brand) === toId(brand))) {
      group.brands.push({ brand, chain: links.map((l) => l.company), verified: reply.status === 'found' && reply.verified, links });
    }
  }
  return [...groups.values()].sort((a, b) => b.kg - a.kg);
}

export function stepsTo(chain: string[], company: string): number | null {
  const at = chain.findIndex((c) => ownerKey(c) === ownerKey(company));
  return at < 0 ? null : at + 1;
}

const CANADIAN = new Set(canadian.owners.map(ownerKey));
export const isCanadian = (owner: string) => CANADIAN.has(ownerKey(owner));
