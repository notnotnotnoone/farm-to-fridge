export interface CompanyRating {
  rank: string; // "4", or "=120" when tied
  company: string;
  total: number;
  governance: number;
  sustainable: number;
  healthy: number;
  inclusive: number;
  coreSocial: number;
}

export interface RatingsFile {
  companies: CompanyRating[];
}

export function rankCompany(
  name: string | null,
  ratings: RatingsFile,
): {
  rank: number;
  tied: boolean;
  outOf: number;
  total: number;
  parts: Record<'governance' | 'sustainable' | 'healthy' | 'inclusive' | 'coreSocial', number>;
} | null {
  if (name === null) return null;
  const c = ratings.companies.find((x) => x.company === name);
  if (!c) return null;
  return {
    rank: Number(c.rank.replace('=', '')),
    tied: c.rank.startsWith('='),
    outOf: ratings.companies.length,
    total: c.total,
    parts: {
      governance: c.governance,
      sustainable: c.sustainable,
      healthy: c.healthy,
      inclusive: c.inclusive,
      coreSocial: c.coreSocial,
    },
  };
}
