export type StadiumRecord = Record<string, string | number | boolean | null>;
export type PlaceRecord = Record<string, string | number | boolean | null>;

export type DbErrorCategory =
  | 'MISSING_ENV'
  | 'INVALID_CONFIG'
  | 'AUTH_ERROR'
  | 'TLS_ERROR'
  | 'NETWORK_ERROR'
  | 'QUERY_ERROR'
  | 'UNKNOWN_ERROR';

export type TripType = 'day_trip' | 'overnight';

export type CourseThemeId = 'nearest' | 'explore' | 'foodie' | 'indoor';

export interface FanRecord {
  fan_id: number;
  nickname: string;
  favorite_team: string;
}

export interface TravelerSessionResponse {
  authenticated: boolean;
  traveler: FanRecord | null;
}

export interface RegisterTravelerRequest {
  nickname: string;
  favorite_team: string;
  replaceExisting?: boolean;
}

export interface RegisterTravelerResponse {
  registered: boolean;
  created: boolean;
  traveler: FanRecord | null;
  message?: string;
  safeMessage?: string;
  errorCode?: string;
}

export interface PlaceTypeOption {
  id: string;
  label: string;
  count: number;
}

export interface DbTestSuccessResponse {
  connected: true;
  tlsEnabled: true;
  tlsVerified: true;
  databaseName: string;
  placeCount: number;
  stadiums: StadiumRecord[];
  columns: string[];
  placeColumns: string[];
  tables: string[];
  stadiumPlaceCounts: Record<string, number>;
  placeTypes: PlaceTypeOption[];
  indoorValues: string[];
  queries: string[];
  latencyMs: number;
  checkedAt: string;
}

export interface DbTestErrorResponse {
  connected: false;
  tlsEnabled: true;
  tlsVerified: true;
  databaseName: string;
  errorCategory: DbErrorCategory;
  errorCode: string;
  safeMessage: string;
  detailHint: string;
  missingVars: string[];
  queries: string[];
  latencyMs: number;
  checkedAt: string;
}

export type DbTestResponse = DbTestSuccessResponse | DbTestErrorResponse;

export interface PlacesQuerySuccessResponse {
  connected: true;
  places: PlaceRecord[];
  columns: string[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  typeOptions: PlaceTypeOption[];
  indoorValues: string[];
  latencyMs: number;
}

export interface PlacesQueryErrorResponse {
  connected: false;
  errorCategory: DbErrorCategory;
  errorCode: string;
  safeMessage: string;
  detailHint: string;
}

export type PlacesQueryResponse =
  | PlacesQuerySuccessResponse
  | PlacesQueryErrorResponse;

export interface FacilityPlace {
  place_id: number;
  stadium_id: number;
  type_id: number;
  type_label: string;
  place_name: string;
  address: string;
  distance: number;
  latitude: number;
  longitude: number;
  indoor: string;
  is_indoor_priority: boolean;
  exceeds_original_radius?: boolean;
}

export interface FacilityCategoryGroup {
  typeId: string;
  label: string;
  places: FacilityPlace[];
}

export interface RecommendedCourseStep {
  stepKey: string;
  day: 1 | 2;
  roleLabel: string;
  memo: string;
  kind: 'place' | 'game';
  place: FacilityPlace | null;
  distanceFromPrevMeters: number | null;
  exceedsOriginalRadius?: boolean;
}

export interface RecommendedCourseOption {
  courseId: CourseThemeId;
  title: string;
  subtitle: string;
  focusTag: string;
  steps: RecommendedCourseStep[];
  placeCount: number;
  totalRouteStraightMeters: number;
  omittedCategories: string[];
  hasOutOfOriginalRadiusStops: boolean;
}

export interface ExpansionSuggestion {
  needed: boolean;
  reasons: string[];
  suggestedDistances: number[];
}

export interface RecommendationsSuccessResponse {
  connected: true;
  stadium: StadiumRecord;
  tripType: TripType;
  gameCancel: boolean;
  maxDistance: number;
  originalMaxDistance: number;
  isExpandedRadius: boolean;
  totalMatchedCount: number;
  groups: FacilityCategoryGroup[];
  courses: RecommendedCourseOption[];
  recommendedSteps: RecommendedCourseStep[];
  notices: string[];
  expansionSuggestion: ExpansionSuggestion;
  totalRouteStraightMeters: number;
  latencyMs: number;
}

export interface RecommendationsErrorResponse {
  connected: false;
  errorCategory: DbErrorCategory;
  errorCode: string;
  safeMessage: string;
  detailHint: string;
}

export type RecommendationsResponse =
  | RecommendationsSuccessResponse
  | RecommendationsErrorResponse;

export interface SaveTravelStopInput {
  place_id: number;
  day: 1 | 2;
  visit_date: string;
  memo: string;
}

export interface SaveTravelRequest {
  stadium_id: number;
  travel_name: string;
  start_date: string;
  end_date: string;
  game_cancel: boolean;
  stops: SaveTravelStopInput[];
}

export interface SaveTravelSuccessResponse {
  saved: true;
  travel_id: number;
  inserted_plan_count: number;
  message: string;
}

export interface SaveTravelErrorResponse {
  saved: false;
  safeMessage: string;
  errorCode: string;
}

export type SaveTravelResponse =
  | SaveTravelSuccessResponse
  | SaveTravelErrorResponse;

export interface UpdateTravelRequest {
  travel_name: string;
  start_date: string;
  end_date: string;
  game_cancel: boolean;
  stops: SaveTravelStopInput[];
}

export interface UpdateTravelSuccessResponse {
  updated: true;
  travel_id: number;
  updated_plan_count: number;
  message: string;
}

export interface UpdateTravelErrorResponse {
  updated: false;
  safeMessage: string;
  errorCode: string;
}

export type UpdateTravelResponse =
  | UpdateTravelSuccessResponse
  | UpdateTravelErrorResponse;

export interface DeleteTravelSuccessResponse {
  deleted: true;
  travel_id: number;
  message: string;
}

export interface DeleteTravelErrorResponse {
  deleted: false;
  safeMessage: string;
  errorCode: string;
}

export type DeleteTravelResponse =
  | DeleteTravelSuccessResponse
  | DeleteTravelErrorResponse;

export interface SavedTravelPlanItem {
  plan_id: number;
  travel_id: number;
  place_id: number;
  place_name: string;
  address: string;
  type_id: number;
  type_label: string;
  distance: number;
  latitude: number;
  longitude: number;
  indoor: string;
  visit_date: string;
  visit_time: string | null;
  memo: string | null;
}

export interface SavedTravelSummary {
  travel_id: number;
  fan_id: number;
  fan_nickname: string;
  favorite_team: string;
  stadium_id: number;
  stadium_name: string;
  travel_name: string;
  start_date: string;
  end_date: string;
  game_cancel: boolean;
  plans: SavedTravelPlanItem[];
}
