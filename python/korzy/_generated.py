"""AUTO-GENERATED from openapi/openapi.json by scripts/generate.mjs.

Do not edit by hand; run `node scripts/generate.mjs` to regenerate.
"""

from __future__ import annotations

from typing import Any, Literal, TypedDict

OPENAPI_VERSION: str = "1.0.0"
DEFAULT_BASE_URL: str = "https://api.korzy.co"
BATCH_MAX_ITEMS: int = 25
LOOKUP_BASE_CREDITS: int = 1
OWNER_CREDIT_MULTIPLIER: int = 2

LAYER_CREDITS: dict[str, int] = {
    "parcel": 0,
    "addresses": 1,
    "state": 1,
    "county": 1,
    "county_subdivision": 1,
    "place": 1,
    "metro_area": 1,
    "tribal_area": 1,
    "congressional_district": 1,
    "state_legislative_upper": 1,
    "state_legislative_lower": 1,
    "school_district": 1,
    "zcta": 1,
    "tract": 1,
    "block_group": 1,
    "zoning": 1,
    "flood_zone": 1,
    "wetlands": 1,
    "protected_areas": 1,
    "critical_habitat": 1,
    "air_quality_areas": 1,
    "superfund_sites": 1,
    "brownfields": 1,
    "grid_capacity": 1,
    "transmission_lines": 1,
    "power_plants": 1,
    "substations": 1,
    "gas_pipelines": 1,
    "petroleum_pipelines": 1,
    "petroleum_facilities": 1,
    "natural_gas_facilities": 1,
    "coal_mines": 1,
    "water_service": 1,
    "sewer_service": 1,
    "treatment_plants": 1,
    "fiber_routes": 1,
    "roads": 1,
    "freight_corridors": 1,
    "bridges": 1,
    "rail_lines": 1,
    "rail_crossings": 1,
    "freight_terminals": 1,
    "ports": 1,
    "waterways": 1,
    "navigation_facilities": 1,
    "freight_regions": 1,
    "warehouses": 1,
    "datacenters": 1,
}

LAYER_IDS: tuple[str, ...] = tuple(LAYER_CREDITS.keys())

LayerId = Literal[
    "parcel",
    "addresses",
    "state",
    "county",
    "county_subdivision",
    "place",
    "metro_area",
    "tribal_area",
    "congressional_district",
    "state_legislative_upper",
    "state_legislative_lower",
    "school_district",
    "zcta",
    "tract",
    "block_group",
    "zoning",
    "flood_zone",
    "wetlands",
    "protected_areas",
    "critical_habitat",
    "air_quality_areas",
    "superfund_sites",
    "brownfields",
    "grid_capacity",
    "transmission_lines",
    "power_plants",
    "substations",
    "gas_pipelines",
    "petroleum_pipelines",
    "petroleum_facilities",
    "natural_gas_facilities",
    "coal_mines",
    "water_service",
    "sewer_service",
    "treatment_plants",
    "fiber_routes",
    "roads",
    "freight_corridors",
    "bridges",
    "rail_lines",
    "rail_crossings",
    "freight_terminals",
    "ports",
    "waterways",
    "navigation_facilities",
    "freight_regions",
    "warehouses",
    "datacenters",
]

PARCEL_FIELD_GROUPS: tuple[str, ...] = (
    "identity",
    "address",
    "location",
    "land",
    "building",
    "value",
    "sale",
    "owner",
)

DEFAULT_PARCEL_FIELD_GROUPS: tuple[str, ...] = (
    "identity",
    "address",
    "location",
    "land",
    "building",
    "value",
    "sale",
)

ParcelFieldGroup = Literal["identity", "address", "location", "land", "building", "value", "sale", "owner"]
ParcelInclude = Literal["shape", "terrain"]

PARCEL_INCLUDE_CREDITS: dict[str, int] = {
    "shape": 0,
    "terrain": 2,
}

FACILITY_KINDS: dict[str, tuple[str, ...]] = {
    "petroleum_facilities": ("refinery", "terminal"),
    "natural_gas_facilities": ("processing_plant", "storage_field", "lng_terminal", "market_hub"),
}

SupportType = Literal["feature", "data", "bug"]
CoverageStatus = Literal["not_covered", "unknown", "unavailable"]

class Point(TypedDict):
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
