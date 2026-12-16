#!/usr/bin/env node
/**
 * Deterministically generates TypeScript and Python API types & metadata
 * from `openapi/openapi.json` (synced from https://korzy.co/openapi.json).
 *
 * Usage:
 *   node scripts/generate.mjs          # regenerate from local openapi/openapi.json
 *   node scripts/generate.mjs --sync   # fetch https://korzy.co/openapi.json first
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPENAPI_PATH = path.join(ROOT, 'openapi', 'openapi.json');
const TS_OUT = path.join(ROOT, 'typescript', 'src', 'generated', 'types.ts');
const PY_OUT = path.join(ROOT, 'python', 'korzy', '_generated.py');
const LIVE_SPEC_URL = 'https://korzy.co/openapi.json';

if (process.argv.includes('--sync')) {
  const response = await fetch(LIVE_SPEC_URL, {
    headers: { Accept: 'application/json', 'User-Agent': 'korzy-sdk-generator' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${LIVE_SPEC_URL}: HTTP ${response.status}`);
  }
  const text = await response.text();
  // Validate JSON before overwriting.
  const parsed = JSON.parse(text);
  fs.writeFileSync(OPENAPI_PATH, JSON.stringify(parsed, null, 2) + '\n', 'utf8');
  console.log(`Synced ${LIVE_SPEC_URL} -> openapi/openapi.json`);
}

const spec = JSON.parse(fs.readFileSync(OPENAPI_PATH, 'utf8'));
const schemas = spec.components?.schemas ?? {};
const lookupOp = spec.paths['/v1/lookup'].post;
const batchOp = spec.paths['/v1/batch'].post;
const layersOp = spec.paths['/v1/layers'].get;
const askOp = spec.paths['/v1/ask'].post;

const lookupCredits = lookupOp['x-korzy-credits'];
const layerIds = Object.keys(lookupCredits.layers);
const parcelIncludes = Object.keys(lookupCredits.includes);
const facilityKinds = schemas.NearOptions.properties.kinds['x-korzy-kinds'] ?? {};

const layersExample = layersOp.responses['200'].content['application/json'].examples.layers.value;
const parcelFieldGroups = Object.keys(layersExample.parcel.field_groups);
const defaultParcelFieldGroups = layersExample.parcel.default_field_groups;
const baseUrl = spec.servers?.[0]?.url ?? 'https://api.korzy.co';
const specVersion = spec.info?.version ?? '1.0.0';

function quoteTs(value) {
  return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

function quotePy(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function renderTsSchema(schema, indent = 0) {
  const pad = ' '.repeat(indent);
  if (!schema) return 'unknown';
  if (schema.$ref) {
    return schema.$ref.split('/').pop();
  }
  if (schema.const !== undefined) {
    return JSON.stringify(schema.const);
  }
  if (Array.isArray(schema.enum)) {
    return schema.enum.map(quoteTs).join(' | ');
  }
  if (Array.isArray(schema.anyOf)) {
    return schema.anyOf.map(branch => renderTsSchema(branch, indent)).join(' | ');
  }
  if (Array.isArray(schema.type)) {
    return schema.type.map(t => renderTsSchema({ ...schema, type: t }, indent)).join(' | ');
  }
  switch (schema.type) {
    case 'string':
      return 'string';
    case 'integer':
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'null':
      return 'null';
    case 'array': {
      const itemType = renderTsSchema(schema.items, indent);
      return itemType.includes(' | ') ? `(${itemType})[]` : `${itemType}[]`;
    }
    case 'object': {
      if (schema.properties && Object.keys(schema.properties).length > 0) {
        const required = new Set(schema.required ?? []);
        const lines = ['{'];
        for (const [key, prop] of Object.entries(schema.properties)) {
          const opt = required.has(key) ? '' : '?';
          const propType = renderTsSchema(prop, indent + 2);
          lines.push(`${pad}  ${key}${opt}: ${propType};`);
        }
        lines.push(`${pad}}`);
        return lines.join('\n');
      }
      if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        return `Record<string, ${renderTsSchema(schema.additionalProperties, indent)}>`;
      }
      return 'Record<string, unknown>';
    }
    default:
      return 'unknown';
  }
}

function renderTsDoc(text, indent = '') {
  if (!text) return '';
  const cleaned = String(text).replace(/\r\n/g, '\n').trim().split('\n')[0];
  return `${indent}/** ${cleaned.replace(/\*\//g, '*\\/')} */\n`;
}

function generateTypeScript() {
  const lines = [];
  lines.push('// AUTO-GENERATED from openapi/openapi.json by scripts/generate.mjs.');
  lines.push('// Do not edit by hand; run `node scripts/generate.mjs` to regenerate.');
  lines.push('');
  lines.push(`export const OPENAPI_VERSION = ${quoteTs(specVersion)} as const;`);
  lines.push(`export const DEFAULT_BASE_URL = ${quoteTs(baseUrl)} as const;`);
  lines.push(`export const BATCH_MAX_ITEMS = ${batchOp['x-korzy-credits'].max_items} as const;`);
  lines.push(`export const LOOKUP_BASE_CREDITS = ${lookupCredits.base} as const;`);
  lines.push(`export const OWNER_CREDIT_MULTIPLIER = ${lookupCredits.owner_multiplier} as const;`);
  lines.push('');

  lines.push('export const LAYER_CREDITS = {');
  for (const id of layerIds) {
    lines.push(`  ${id}: ${lookupCredits.layers[id]},`);
  }
  lines.push('} as const;');
  lines.push('');
  lines.push('export type LayerId = keyof typeof LAYER_CREDITS;');
  lines.push('export const LAYER_IDS: readonly LayerId[] = Object.keys(LAYER_CREDITS) as LayerId[];');
  lines.push('');

  lines.push('export const PARCEL_FIELD_GROUPS = [');
  for (const group of parcelFieldGroups) {
    lines.push(`  ${quoteTs(group)},`);
  }
  lines.push('] as const;');
  lines.push('export type ParcelFieldGroup = (typeof PARCEL_FIELD_GROUPS)[number];');
  lines.push('');

  lines.push('export const DEFAULT_PARCEL_FIELD_GROUPS: readonly ParcelFieldGroup[] = [');
  for (const group of defaultParcelFieldGroups) {
    lines.push(`  ${quoteTs(group)},`);
  }
  lines.push('] as const;');
  lines.push('');

  lines.push('export const PARCEL_INCLUDE_CREDITS = {');
  for (const inc of parcelIncludes) {
    lines.push(`  ${inc}: ${lookupCredits.includes[inc]},`);
  }
  lines.push('} as const;');
  lines.push('export type ParcelInclude = keyof typeof PARCEL_INCLUDE_CREDITS;');
  lines.push('');

  lines.push('export const FACILITY_KINDS = {');
  for (const [layer, kinds] of Object.entries(facilityKinds)) {
    lines.push(`  ${layer}: [${kinds.map(quoteTs).join(', ')}],`);
  }
  lines.push('} as const;');
  lines.push('export type FacilityLayerId = keyof typeof FACILITY_KINDS;');
  lines.push('export type FacilityKind = (typeof FACILITY_KINDS)[FacilityLayerId][number];');
  lines.push('');

  lines.push('// --- OpenAPI Component Schemas ---');
  lines.push('');
  for (const [name, schema] of Object.entries(schemas)) {
    if (name === 'ParcelOptions') {
      lines.push('export interface ParcelOptions {');
      lines.push('  /** Parcel field groups to return. Adding "owner" doubles the lookup base cost (included on paid plans). */');
      lines.push('  fields?: (ParcelFieldGroup | (string & {}))[];');
      lines.push('  /** Additional parcel attachments: "shape" (free) and "terrain" (+2 credits). */');
      lines.push('  include?: ParcelInclude[];');
      lines.push('}');
      lines.push('');
      continue;
    }
    if (name === 'LookupInput') {
      lines.push('export interface LookupInput {');
      lines.push('  /** WGS 84 coordinates. Send `point` or `address`, not both. */');
      lines.push('  point?: Point;');
      lines.push('  /** One-line U.S. street address (3-200 chars). Send `address` or `point`, not both. */');
      lines.push('  address?: string;');
      lines.push('  /** Layers containing the point (or overlapping the parcel), or "*" for all 25 `at` layers. Default ["parcel"]. */');
      lines.push("  at?: (LayerId | (string & {}))[] | '*';");
      lines.push('  /** Layers to search around the point, keyed by layer ID. */');
      lines.push('  near?: Partial<Record<LayerId | (string & {}), NearOptions>>;');
      lines.push('  /** Parcel field groups and optional attachments (`shape`, `terrain`). */');
      lines.push('  parcel?: ParcelOptions;');
      lines.push('}');
      lines.push('');
      continue;
    }
    if (name === 'BatchInput') {
      lines.push('export interface BatchInput {');
      lines.push('  /** 1 to 25 addresses, points, or parcel `korzy_id` entries. */');
      lines.push('  items: BatchItem[];');
      lines.push('  /** Layers containing each point (or overlapping its parcel), or "*" for all 25 `at` layers. */');
      lines.push("  at?: (LayerId | (string & {}))[] | '*';");
      lines.push('  /** Layers to search around each point, keyed by layer ID. */');
      lines.push('  near?: Partial<Record<LayerId | (string & {}), NearOptions>>;');
      lines.push('  /** Parcel field groups and optional attachments (`shape`, `terrain`). */');
      lines.push('  parcel?: ParcelOptions;');
      lines.push('}');
      lines.push('');
      continue;
    }
    const rendered = renderTsSchema(schema, 0);
    if (rendered.startsWith('{')) {
      lines.push(`${renderTsDoc(schema.description)}export interface ${name} ${rendered}`);
    } else {
      lines.push(`${renderTsDoc(schema.description)}export type ${name} = ${rendered};`);
    }
    lines.push('');
  }

  // Ask input directly from /v1/ask schema.
  const askReqSchema = askOp.requestBody.content['application/json'].schema;
  lines.push('// --- Route Request & Response Types ---');
  lines.push('');
  lines.push(`export interface AskInput ${renderTsSchema(askReqSchema, 0)}`);
  lines.push('');

  lines.push(`export interface CreditSummary {
  charged: number;
  refunded: number;
}

export interface AddressCandidate {
  address: string;
  point: Point;
  score: number;
}

export interface MatchedAddress {
  input: string;
  matched: string;
  match: 'exact' | 'approximate' | 'ambiguous';
  candidates: AddressCandidate[];
}

export interface FeatureOverlap {
  acres: number;
  share: number;
}

export interface GeoJsonGeometry {
  type: string;
  coordinates?: unknown;
  geometries?: GeoJsonGeometry[];
  [key: string]: unknown;
}

export interface LookupFeature {
  id?: string;
  name: string | null;
  props: Record<string, unknown>;
  as_of: string | null;
  at_point?: boolean;
  overlap?: FeatureOverlap | null;
  distance_km?: number;
  shape?: GeoJsonGeometry | null;
  shape_info?: Record<string, unknown> | null;
  terrain?: Record<string, unknown> | null;
}

export interface NearLayerResult {
  radius_km: number;
  limit: number;
  kinds?: string[];
  truncated: boolean;
  items: LookupFeature[];
}

export type CoverageStatus = 'not_covered' | 'unknown' | 'unavailable';

export interface LayerCoverageEntry {
  status: CoverageStatus;
  note: string;
  relations: ('at' | 'near')[];
}

export type AtBasisEntry =
  | { basis: 'parcel'; count: number; overlap_acres: number | null }
  | { basis: 'point'; reason: string };

export interface LayerFieldInfo {
  name: string;
  type: string;
  description: string;
  unit?: string;
  kinds?: string[];
}

export interface LayerNearDefaults {
  default_radius_km: number;
  max_radius_km: number;
  default_limit: number;
  max_limit: number;
}

export interface LayerMetadata {
  id: LayerId | (string & {});
  title: string;
  description: string;
  group: string;
  relations: ('at' | 'near')[];
  geometry: string;
  credits: number;
  source?: string;
  coverage: 'national' | 'partial' | 'states';
  near: LayerNearDefaults | null;
  kinds?: string[];
  fields: LayerFieldInfo[];
  as_of: string | null;
  version?: string | null;
}

export interface LayersResponse {
  lookup: {
    credits: number;
    max_parcels: number;
    max_at_items?: number;
    batch_max_items: number;
    owner_multiplier?: number;
  };
  parcel: {
    field_groups: Record<string, string[]>;
    default_field_groups: string[];
    includes: Record<string, { credits: number }>;
  };
  layers: LayerMetadata[];
  records: { credits: number };
  ask: { credits: number; per_org_per_minute: number; per_org_per_day: number };
  support: { credits: number; per_org_per_hour: number; per_org_per_day: number; message_max: number };
  credits?: CreditSummary;
  credits_url?: string;
  request_id?: string;
}

export interface LookupResponse {
  point: Point;
  address?: MatchedAddress;
  at: Record<string, LookupFeature[]>;
  at_basis?: Record<string, AtBasisEntry>;
  near: Record<string, NearLayerResult>;
  coverage: Record<string, LayerCoverageEntry>;
  credits: CreditSummary;
  credits_url?: string;
  request_id: string;
}

export interface BatchItemResult {
  point?: Point;
  address?: MatchedAddress;
  at?: Record<string, LookupFeature[]>;
  at_basis?: Record<string, AtBasisEntry>;
  near?: Record<string, NearLayerResult>;
  coverage?: Record<string, LayerCoverageEntry>;
  credits?: CreditSummary;
  error?: { code: string; detail: string };
}

export interface BatchResponse {
  results: BatchItemResult[];
  credits: CreditSummary;
  credits_url?: string;
  request_id: string;
}

export interface RecordResponse {
  id: string;
  layer?: string;
  name: string | null;
  props: Record<string, unknown>;
  geometry: GeoJsonGeometry | null;
  as_of: string | null;
  credits: CreditSummary;
  credits_url?: string;
  request_id: string;
}

export interface AskCitation {
  ref: string;
  id: string;
  field?: string | null;
  source?: string | null;
  as_of?: string | null;
}

export interface AskResponse {
  answer: string;
  citations: AskCitation[];
  model: string;
  usage: Record<string, unknown>;
  credits: number;
  request_id: string;
}

export type AskStreamEvent =
  | { event: 'start'; data: { request_id: string; model: string } }
  | { event: 'step'; data: { step: number; tool: string; arguments: Record<string, unknown>; status: 'ok' | 'error'; ms: number } }
  | { event: 'delta'; data: { text: string } }
  | { event: 'done'; data: AskResponse }
  | { event: 'error'; data: { code?: string; detail: string } };

export interface SupportResponse {
  ticket_id: string;
  status: string;
  created_at: string;
  credits: CreditSummary;
  credits_url?: string;
  request_id: string;
}
`);

  fs.mkdirSync(path.dirname(TS_OUT), { recursive: true });
  fs.writeFileSync(TS_OUT, lines.join('\n'), 'utf8');
  console.log(`Generated ${path.relative(ROOT, TS_OUT)} (${layerIds.length} layers)`);
}

function generatePython() {
  const lines = [];
  lines.push('"""AUTO-GENERATED from openapi/openapi.json by scripts/generate.mjs.');
  lines.push('');
  lines.push('Do not edit by hand; run `node scripts/generate.mjs` to regenerate.');
  lines.push('"""');
  lines.push('');
  lines.push('from __future__ import annotations');
  lines.push('');
  lines.push('from typing import Any, Literal, TypedDict');
  lines.push('');
  lines.push(`OPENAPI_VERSION: str = ${quotePy(specVersion)}`);
  lines.push(`DEFAULT_BASE_URL: str = ${quotePy(baseUrl)}`);
  lines.push(`BATCH_MAX_ITEMS: int = ${batchOp['x-korzy-credits'].max_items}`);
  lines.push(`LOOKUP_BASE_CREDITS: int = ${lookupCredits.base}`);
  lines.push(`OWNER_CREDIT_MULTIPLIER: int = ${lookupCredits.owner_multiplier}`);
  lines.push('');

  lines.push('LAYER_CREDITS: dict[str, int] = {');
  for (const id of layerIds) {
    lines.push(`    ${quotePy(id)}: ${lookupCredits.layers[id]},`);
  }
  lines.push('}');
  lines.push('');
  lines.push('LAYER_IDS: tuple[str, ...] = tuple(LAYER_CREDITS.keys())');
  lines.push('');
  lines.push('LayerId = Literal[');
  for (const id of layerIds) {
    lines.push(`    ${quotePy(id)},`);
  }
  lines.push(']');
  lines.push('');

  lines.push('PARCEL_FIELD_GROUPS: tuple[str, ...] = (');
  for (const group of parcelFieldGroups) {
    lines.push(`    ${quotePy(group)},`);
  }
  lines.push(')');
  lines.push('');
  lines.push('DEFAULT_PARCEL_FIELD_GROUPS: tuple[str, ...] = (');
  for (const group of defaultParcelFieldGroups) {
    lines.push(`    ${quotePy(group)},`);
  }
  lines.push(')');
  lines.push('');
  lines.push(`ParcelFieldGroup = Literal[${parcelFieldGroups.map(quotePy).join(', ')}]`);
  lines.push(`ParcelInclude = Literal[${parcelIncludes.map(quotePy).join(', ')}]`);
  lines.push('');

  lines.push('PARCEL_INCLUDE_CREDITS: dict[str, int] = {');
  for (const inc of parcelIncludes) {
    lines.push(`    ${quotePy(inc)}: ${lookupCredits.includes[inc]},`);
  }
  lines.push('}');
  lines.push('');

  lines.push('FACILITY_KINDS: dict[str, tuple[str, ...]] = {');
  for (const [layer, kinds] of Object.entries(facilityKinds)) {
    lines.push(`    ${quotePy(layer)}: (${kinds.map(quotePy).join(', ')}),`);
  }
  lines.push('}');
  lines.push('');

  const supportTypes = schemas.SupportInput.properties.type.enum;
  lines.push(`SupportType = Literal[${supportTypes.map(quotePy).join(', ')}]`);
  lines.push('CoverageStatus = Literal["not_covered", "unknown", "unavailable"]');
  lines.push('');

  lines.push(`class Point(TypedDict):
    longitude: float
    latitude: float


class NearOptions(TypedDict, total=False):
    radius_km: float
    limit: int
    kinds: list[str]


class ParcelOptions(TypedDict, total=False):
    fields: list[str]
    include: list[ParcelInclude]


class LookupInput(TypedDict, total=False):
    point: Point
    address: str
    at: list[str] | Literal["*"]
    near: dict[str, NearOptions]
    parcel: ParcelOptions


class BatchItem(TypedDict, total=False):
    address: str
    point: Point
    korzy_id: str


class BatchInput(TypedDict, total=False):
    items: list[BatchItem]
    at: list[str] | Literal["*"]
    near: dict[str, NearOptions]
    parcel: ParcelOptions


class AskInput(TypedDict, total=False):
    question: str
    address: str
    point: Point


class SupportContext(TypedDict, total=False):
    request_id: str
    korzy_id: str
    longitude: float
    latitude: float
    endpoint: str


class SupportInput(TypedDict, total=False):
    type: SupportType
    message: str
    context: SupportContext


class CreditSummary(TypedDict):
    charged: int
    refunded: int


class AddressCandidate(TypedDict):
    address: str
    point: Point
    score: float


class MatchedAddress(TypedDict):
    input: str
    matched: str
    match: Literal["exact", "approximate", "ambiguous"]
    candidates: list[AddressCandidate]


class FeatureOverlap(TypedDict):
    acres: float
    share: float


class LookupFeature(TypedDict, total=False):
    id: str
    name: str | None
    props: dict[str, Any]
    as_of: str | None
    at_point: bool
    overlap: FeatureOverlap | None
    distance_km: float
    shape: dict[str, Any] | None
    shape_info: dict[str, Any] | None
    terrain: dict[str, Any] | None


class NearLayerResult(TypedDict, total=False):
    radius_km: float
    limit: int
    kinds: list[str]
    truncated: bool
    items: list[LookupFeature]


class LayerCoverageEntry(TypedDict):
    status: CoverageStatus
    note: str
    relations: list[Literal["at", "near"]]


class LayersResponse(TypedDict, total=False):
    lookup: dict[str, Any]
    parcel: dict[str, Any]
    layers: list[dict[str, Any]]
    records: dict[str, Any]
    ask: dict[str, Any]
    support: dict[str, Any]
    credits: CreditSummary
    credits_url: str
    request_id: str


class LookupResponse(TypedDict, total=False):
    point: Point
    address: MatchedAddress
    at: dict[str, list[LookupFeature]]
    at_basis: dict[str, dict[str, Any]]
    near: dict[str, NearLayerResult]
    coverage: dict[str, LayerCoverageEntry]
    credits: CreditSummary
    credits_url: str
    request_id: str


class BatchItemResult(TypedDict, total=False):
    point: Point
    address: MatchedAddress
    at: dict[str, list[LookupFeature]]
    at_basis: dict[str, dict[str, Any]]
    near: dict[str, NearLayerResult]
    coverage: dict[str, LayerCoverageEntry]
    credits: CreditSummary
    error: dict[str, str]


class BatchResponse(TypedDict, total=False):
    results: list[BatchItemResult]
    credits: CreditSummary
    credits_url: str
    request_id: str


class RecordResponse(TypedDict, total=False):
    id: str
    layer: str
    name: str | None
    props: dict[str, Any]
    geometry: dict[str, Any] | None
    as_of: str | None
    credits: CreditSummary
    credits_url: str
    request_id: str


class AskCitation(TypedDict, total=False):
    ref: str
    id: str
    field: str | None
    source: str | None
    as_of: str | None


class AskResponse(TypedDict):
    answer: str
    citations: list[AskCitation]
    model: str
    usage: dict[str, Any]
    credits: int
    request_id: str


class AskStreamEvent(TypedDict):
    event: Literal["start", "step", "delta", "done", "error"]
    data: dict[str, Any]


class SupportResponse(TypedDict, total=False):
    ticket_id: str
    status: str
    created_at: str
    credits: CreditSummary
    credits_url: str
    request_id: str
`);

  fs.mkdirSync(path.dirname(PY_OUT), { recursive: true });
  fs.writeFileSync(PY_OUT, lines.join('\n'), 'utf8');
  console.log(`Generated ${path.relative(ROOT, PY_OUT)} (${layerIds.length} layers)`);
}

generateTypeScript();
generatePython();
