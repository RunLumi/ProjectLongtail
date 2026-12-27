import { z } from 'astro/zod';

const date = z.union([z.date(), z.iso.date().transform((value) => new Date(`${value}T00:00:00.000Z`))]);
const httpUrl = z.url().refine((value) => {
  if (!/^https?:\/\//.test(value) || /[\\\u0000-\u0020\u007f]/.test(value)) return false;
  try { const url = new URL(value); return !url.username && !url.password; }
  catch { return false; }
}, 'Use an HTTP(S) URL without credentials, whitespace, or backslashes');
function validLocalPath(value: string) {
  let decoded = value;
  for (let pass = 0; pass < 5; pass++) {
    if (!decoded.startsWith('/') || decoded.includes('//') || /[\\\u0000-\u0020\u007f]/.test(decoded) || decoded.split(/[/?#]/).some((part) => part === '.' || part === '..')) return false;
    try { const next = decodeURIComponent(decoded); if (next === decoded) return true; decoded = next; }
    catch { return false; }
  }
  return false;
}
const link = z.string().refine((value) => httpUrl.safeParse(value).success || validLocalPath(value), 'Use a valid HTTP(S) URL or a root-relative path without traversal');
const common = {
  title: z.string().min(8).max(150),
  description: z.string().min(30).max(240),
  published: date,
  updated: date,
  authors: z.array(z.object({ name: z.string().min(2), url: httpUrl.optional() }).strict()).min(1),
  summary: z.array(z.string().min(15)).length(3),
  status: z.enum(['working-prototype', 'methodology', 'research-draft', 'reproduced', 'externally-reviewed']),
  tags: z.array(z.string().min(2)).min(1),
  citations: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), title: z.string().min(3), url: httpUrl, accessed: date }).strict()).min(1),
  license: z.literal('CC-BY-4.0').default('CC-BY-4.0'),
  datasets: z.array(z.object({ name: z.string().min(3), description: z.string().min(10), url: link, format: z.enum(['JSON', 'CSV', 'JSONL']), license: z.literal('CC-BY-4.0').default('CC-BY-4.0'), sha256: z.string().regex(/^[a-f0-9]{64}$/).optional() }).strict()).default([]),
  limitations: z.array(z.string().min(15)).min(1),
  repository: httpUrl.default('https://github.com/streamentry/ProjectLongtail'),
  draft: z.boolean().default(false),
  review: z.object({ reviewer: z.string().min(2), reviewedAt: date, artifactUrl: httpUrl, scope: z.string().min(15) }).strict().optional(),
  reproduction: z.object({ command: z.string().min(3), expected: z.string().min(10) }).strict().optional(),
};
const checks = <T extends { published: Date; updated: Date; citations: { id: string }[]; status: string; review?: { reviewedAt: Date }; reproduction?: unknown }>(data: T) => data.updated >= data.published && new Set(data.citations.map((citation) => citation.id)).size === data.citations.length && (data.status !== 'externally-reviewed' || Boolean(data.review && data.review.reviewedAt <= data.updated)) && (data.status !== 'reproduced' || Boolean(data.reproduction));
const validationMessage = 'Dates must be ordered, citation IDs unique, and verification status supported by review or reproduction metadata';
// docs/SEO-GEO.md: search results and shared links show a dossier's description on its
// own, so the boundary must be in that text and not only in the page body.
const dossierDescription = common.description.regex(/\bnot medical advice\b/i, 'A dossier description must say it is not medical advice');
// AGENTS.md, Track 01: a dossier names its disease, gene and drug with their OMIM and
// Open Targets IDs. A disease may need two entries, because Open Targets does not hold
// every OMIM subtype. This checks the shape of an ID; a person must look it up.
const omim = z.string().regex(/^\d{6}$/, 'Use the six-digit OMIM number');
const entity = z.discriminatedUnion('type', [
  z.object({ type: z.literal('disease'), name: z.string().min(2), omim: omim.optional(), openTargets: z.string().regex(/^(MONDO|EFO|Orphanet|HP|OTAR)_\d+$/).optional() }).strict().refine((value) => value.omim || value.openTargets, 'A disease needs an OMIM or Open Targets ID'),
  z.object({ type: z.literal('gene'), name: z.string().min(2), omim, openTargets: z.string().regex(/^ENSG\d{11}$/) }).strict(),
  z.object({ type: z.literal('drug'), name: z.string().min(2), openTargets: z.string().regex(/^CHEMBL\d+$/) }).strict(),
]);
const entitiesMessage = 'A dossier needs a disease with an OMIM ID, a disease with an Open Targets ID, a gene and a drug in entities';
const identified = (data: { status: string; entities: z.infer<typeof entity>[] }) => data.status === 'methodology' || (
  data.entities.some((item) => item.type === 'disease' && item.omim) && data.entities.some((item) => item.type === 'disease' && item.openTargets)
  && data.entities.some((item) => item.type === 'gene') && data.entities.some((item) => item.type === 'drug'));
export const dossierSchema = z.object({ ...common, description: dossierDescription, condition: z.string().min(2), entities: z.array(entity).default([]), identifiers: z.array(z.string()).default([]), evidenceLevel: z.string().min(10) }).strict().refine(checks, validationMessage).refine(identified, entitiesMessage);
export const toolSchema = z.object({ ...common, appUrl: link.default('/field/'), version: z.string().min(1), languages: z.array(z.string()).min(1), offline: z.boolean() }).strict().refine(checks, validationMessage);
// AGENTS.md, Track 03: nothing about another project's code enters public Git before
// its maintainers have patched and authorized disclosure. `subject` has no default, so
// an advisory that does not say whose code it describes fails instead of publishing.
// `draft: true` is no exemption: a committed draft is already public history.
// This confirms that a patch and a disclosure record are linked and dated. It cannot
// confirm that the maintainers agreed; a person must read the linked record.
const disclosure = z.object({ coordinatedOn: date, recordUrl: httpUrl }).strict();
const disclosureMessage = 'An advisory about a third-party project needs patchUrl and a disclosure record (coordinatedOn, recordUrl) dated on or before publication: coordinated disclosure comes first';
const coordinated = (data: { subject: string; published: Date; patchUrl?: string; disclosure?: { coordinatedOn: Date } }) => data.subject !== 'third-party' || Boolean(data.patchUrl && data.disclosure && data.disclosure.coordinatedOn <= data.published);
export const advisorySchema = z.object({ ...common, affected: z.string().min(3), subject: z.enum(['owned-fixture', 'third-party']), severity: z.enum(['informational', 'low', 'medium', 'high', 'critical']), cve: z.string().regex(/^CVE-\d{4}-\d{4,}$/).optional(), patchUrl: httpUrl.optional(), disclosure: disclosure.optional() }).strict().refine(checks, validationMessage).refine(coordinated, disclosureMessage);
