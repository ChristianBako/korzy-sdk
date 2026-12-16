// AUTO-GENERATED from openapi/openapi.json by scripts/generate.mjs.
// Do not edit by hand; run `node scripts/generate.mjs` to regenerate.

export const OPENAPI_VERSION = '1.0.0' as const;
export const DEFAULT_BASE_URL = 'https://api.korzy.co' as const;
export const BATCH_MAX_ITEMS = 25 as const;
export const LOOKUP_BASE_CREDITS = 1 as const;
export const OWNER_CREDIT_MULTIPLIER = 2 as const;

export const LAYER_CREDITS = {
  parcel: 0,
  addresses: 1,
  state: 1,
  county: 1,
  county_subdivision: 1,
  place: 1,
  metro_area: 1,
  tribal_area: 1,
  congressional_district: 1,
  state_legislative_upper: 1,
  state_legislative_lower: 1,
  school_district: 1,
  zcta: 1,
  tract: 1,
  block_group: 1,
  zoning: 1,
  flood_zone: 1,
  wetlands: 1,
  protected_areas: 1,
  critical_habitat: 1,
  air_quality_areas: 1,
  superfund_sites: 1,
  brownfields: 1,
  grid_capacity: 1,
  transmission_lines: 1,
  power_plants: 1,
  substations: 1,
  gas_pipelines: 1,
  petroleum_pipelines: 1,
  petroleum_facilities: 1,
  natural_gas_facilities: 1,
  coal_mines: 1,
  water_service: 1,
  sewer_service: 1,
  treatment_plants: 1,
  fiber_routes: 1,
  roads: 1,
  freight_corridors: 1,
  bridges: 1,
  rail_lines: 1,
  rail_crossings: 1,
  freight_terminals: 1,
  ports: 1,
  waterways: 1,
  navigation_facilities: 1,
  freight_regions: 1,
  warehouses: 1,
  datacenters: 1,
} as const;

export type LayerId = keyof typeof LAYER_CREDITS;
export const LAYER_IDS: readonly LayerId[] = Object.keys(LAYER_CREDITS) as LayerId[];

export const PARCEL_FIELD_GROUPS = [
  'identity',
  'address',
  'location',
  'land',
  'building',
  'value',
  'sale',
  'owner',
] as const;
export type ParcelFieldGroup = (typeof PARCEL_FIELD_GROUPS)[number];

export const DEFAULT_PARCEL_FIELD_GROUPS: readonly ParcelFieldGroup[] = [
  'identity',
  'address',
  'location',
  'land',
  'building',
  'value',
  'sale',
] as const;

export const PARCEL_INCLUDE_CREDITS = {
  shape: 0,
  terrain: 2,
} as const;
export type ParcelInclude = keyof typeof PARCEL_INCLUDE_CREDITS;

export const FACILITY_KINDS = {
  petroleum_facilities: ['refinery', 'terminal'],
  natural_gas_facilities: ['processing_plant', 'storage_field', 'lng_terminal', 'market_hub'],
} as const;
export type FacilityLayerId = keyof typeof FACILITY_KINDS;
export type FacilityKind = (typeof FACILITY_KINDS)[FacilityLayerId][number];

// --- OpenAPI Component Schemas ---

export interface BatchInput {
  /** 1 to 25 addresses, points, or parcel `korzy_id` entries. */
  items: BatchItem[];
  /** Layers containing each point (or overlapping its parcel), or "*" for all 25 `at` layers. */
  at?: (LayerId | (string & {}))[] | '*';
  /** Layers to search around each point, keyed by layer ID. */
  near?: Partial<Record<LayerId | (string & {}), NearOptions>>;
  /** Parcel field groups and optional attachments (`shape`, `terrain`). */
  parcel?: ParcelOptions;
}

export interface BatchItem {
  korzy_id?: string;
  point?: Point;
  address?: string;
}

export interface Error {
  detail: unknown;
  code?: string;
}

export interface LookupInput {
  /** WGS 84 coordinates. Send `point` or `address`, not both. */
  point?: Point;
  /** One-line U.S. street address (3-200 chars). Send `address` or `point`, not both. */
  address?: string;
  /** Layers containing the point (or overlapping the parcel), or "*" for all 25 `at` layers. Default ["parcel"]. */
  at?: (LayerId | (string & {}))[] | '*';
  /** Layers to search around the point, keyed by layer ID. */
  near?: Partial<Record<LayerId | (string & {}), NearOptions>>;
  /** Parcel field groups and optional attachments (`shape`, `terrain`). */
  parcel?: ParcelOptions;
}

export interface NearOptions {
  radius_km?: number;
  limit?: number;
  kinds?: string[];
}

export interface ParcelOptions {
  /** Parcel field groups to return. Adding "owner" doubles the lookup base cost (included on paid plans). */
  fields?: (ParcelFieldGroup | (string & {}))[];
  /** Additional parcel attachments: "shape" (free) and "terrain" (+2 credits). */
  include?: ParcelInclude[];
}

export interface Point {
  longitude: number;
  latitude: number;
}

export interface SupportContext {
  request_id?: string;
  korzy_id?: string;
  longitude?: number;
  latitude?: number;
  endpoint?: string;
}

export interface SupportInput {
  type: 'feature' | 'data' | 'bug';
  message: string;
  context?: SupportContext;
}

// --- Route Request & Response Types ---

export interface AskInput {
  point?: {
    longitude: number;
    latitude: number;
  };
  address?: string;
  question: string;
}

export interface CreditSummary {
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
