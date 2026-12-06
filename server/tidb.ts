import mysql from 'mysql2/promise';
import type { FieldPacket, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type {
  CourseThemeId,
  DbErrorCategory,
  DbTestResponse,
  DeleteTravelResponse,
  ExpansionSuggestion,
  FacilityCategoryGroup,
  FacilityPlace,
  FanRecord,
  PlaceRecord,
  PlaceTypeOption,
  PlacesQueryResponse,
  RecommendationsResponse,
  RecommendedCourseOption,
  RecommendedCourseStep,
  RegisterTravelerResponse,
  SaveTravelRequest,
  SaveTravelResponse,
  SavedTravelPlanItem,
  SavedTravelSummary,
  StadiumRecord,
  TripType,
  UpdateTravelRequest,
  UpdateTravelResponse,
} from '../src/types/tidb.ts';

const KBO_TEAM_ALLOWLIST = new Set<string>([
  'KIA 타이거즈',
  '삼성 라이온즈',
  'LG 트윈스',
  '두산 베어스',
  'KT 위즈',
  'SSG 랜더스',
  '롯데 자이언츠',
  '한화 이글스',
  'NC 다이노스',
  '키움 히어로즈',
  '응원 구단 없음',
]);

const REQUIRED_ENV_VARS = [
  'TIDB_HOST',
  'TIDB_PORT',
  'TIDB_USER',
  'TIDB_PASSWORD',
  'TIDB_DATABASE',
] as const;

const EXECUTED_QUERIES = [
  'SELECT COUNT(*) AS place_count FROM baseballtrip.place;',
  'SELECT * FROM baseballtrip.stadium;',
];

const TOUR_API_TYPE_LABELS: Record<string, string> = {
  '12': '관광지',
  '14': '문화시설',
  '15': '축제 · 공연 · 행사',
  '25': '여행코스',
  '28': '레포츠',
  '32': '숙박시설',
  '38': '쇼핑',
  '39': '음식점',
};

function sanitizeSensitiveText(
  rawText: string,
  secrets: Array<string | undefined>,
): string {
  let sanitized = rawText || '알 수 없는 오류가 발생했습니다.';

  for (const secret of secrets) {
    if (secret && secret.trim().length > 0) {
      sanitized = sanitized.split(secret.trim()).join('[보안상 숨김]');
    }
  }

  sanitized = sanitized
    .replace(/'[^']*'@'[^']*'/g, "'[계정]'@'[호스트]'")
    .replace(/[a-zA-Z0-9.-]+\.tidbcloud\.com/gi, '[TiDB 호스트]')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '[IP 주소]')
    .replace(/mysql:\/\/\S+/gi, '[연결 문자열]');

  return sanitized;
}

function normalizeCellValue(
  value: unknown,
): string | number | boolean | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'bigint') {
    return Number(value);
  }
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (Buffer.isBuffer(value)) {
    return value.toString('utf8');
  }
  return String(value);
}

function formatDateYmd(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  const str = String(value ?? '');
  return str.length >= 10 ? str.slice(0, 10) : str;
}

function classifyTiDBError(
  err: unknown,
  secrets: Array<string | undefined>,
): {
  errorCategory: DbErrorCategory;
  errorCode: string;
  safeMessage: string;
  detailHint: string;
} {
  const errObj = err as { code?: string; errno?: number; message?: string };
  const code = errObj?.code || (errObj?.errno ? `ERRNO_${errObj.errno}` : 'DB_ERROR');
  const rawMessage = errObj?.message || '';
  const cleaned = sanitizeSensitiveText(rawMessage, secrets);

  if (
    code === 'ER_ACCESS_DENIED_ERROR' ||
    code === 'ER_ACCESS_DENIED_NO_PASSWORD_ERROR' ||
    errObj?.errno === 1045
  ) {
    return {
      errorCategory: 'AUTH_ERROR',
      errorCode: code,
      safeMessage: '데이터베이스 사용자 인증에 실패했습니다.',
      detailHint:
        'Secrets에 등록된 TIDB_USER 및 TIDB_PASSWORD 값을 확인해 주세요.',
    };
  }

  if (
    code === 'SELF_SIGNED_CERT_IN_CHAIN' ||
    code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' ||
    code === 'CERT_HAS_EXPIRED' ||
    code === 'DEPTH_ZERO_SELF_SIGNED_CERT' ||
    code === 'ERR_TLS_CERT_ALTNAME_INVALID' ||
    code === 'HANDSHAKE_SSL_ERROR' ||
    code === 'ER_SECURE_TRANSPORT_REQUIRED'
  ) {
    return {
      errorCategory: 'TLS_ERROR',
      errorCode: code,
      safeMessage: `TLS 암호화 및 서버 인증서 검증 단계에서 오류가 발생했습니다 (${cleaned}).`,
      detailHint:
        '서버 인증서 검증(rejectUnauthorized: true)이 유지된 상태입니다.',
    };
  }

  if (
    code === 'ENOTFOUND' ||
    code === 'EAI_AGAIN' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNREFUSED' ||
    code === 'ECONNRESET' ||
    code === 'PROTOCOL_CONNECTION_LOST'
  ) {
    return {
      errorCategory: 'NETWORK_ERROR',
      errorCode: code,
      safeMessage: `TiDB Cloud 서버에 네트워크로 도달할 수 없거나 연결 시간이 초과되었습니다 (${code}).`,
      detailHint:
        'TIDB_HOST, TIDB_PORT 값과 TiDB Cloud 콘솔의 IP Access List 설정을 확인해 주세요.',
    };
  }

  if (
    code === 'ER_BAD_DB_ERROR' ||
    code === 'ER_NO_SUCH_TABLE' ||
    code === 'ER_TABLEACCESS_DENIED_ERROR' ||
    code === 'ER_DBACCESS_DENIED_ERROR' ||
    errObj?.errno === 1049 ||
    errObj?.errno === 1146
  ) {
    return {
      errorCategory: 'QUERY_ERROR',
      errorCode: code,
      safeMessage: `데이터베이스 또는 테이블 조회 중 오류가 발생했습니다: ${cleaned}`,
      detailHint:
        'baseballtrip 데이터베이스 내 테이블 존재 여부와 권한을 확인해 주세요.',
    };
  }

  return {
    errorCategory: 'UNKNOWN_ERROR',
    errorCode: code,
    safeMessage: `데이터베이스 처리 중 오류가 발생했습니다: ${cleaned}`,
    detailHint: '환경변수와 TiDB Cloud 클러스터 상태를 점검해 주세요.',
  };
}

function getValidatedEnv():
  | {
      ok: true;
      host: string;
      port: number;
      user: string;
      password: string;
      database: string;
    }
  | {
      ok: false;
      errorCategory: DbErrorCategory;
      errorCode: string;
      safeMessage: string;
      detailHint: string;
      missingVars: string[];
    } {
  const missingVars = REQUIRED_ENV_VARS.filter((key) => {
    const val = process.env[key];
    return !val || val.trim().length === 0;
  });

  if (missingVars.length > 0) {
    return {
      ok: false,
      errorCategory: 'MISSING_ENV',
      errorCode: 'MISSING_ENV',
      safeMessage: `필수 서버 환경변수(${missingVars.join(', ')})가 설정되지 않았습니다.`,
      detailHint:
        'AI Studio의 Secrets 패널에 위 환경변수를 등록한 뒤 다시 연결 테스트를 실행해 주세요.',
      missingVars: [...missingVars],
    };
  }

  const host = process.env.TIDB_HOST!.trim();
  const portRaw = process.env.TIDB_PORT!.trim();
  const user = process.env.TIDB_USER!.trim();
  const password = process.env.TIDB_PASSWORD!.trim();
  const database = process.env.TIDB_DATABASE!.trim();

  const port = Number(portRaw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return {
      ok: false,
      errorCategory: 'INVALID_CONFIG',
      errorCode: 'INVALID_PORT',
      safeMessage: 'TIDB_PORT 값이 올바른 포트 번호(1~65535)가 아닙니다.',
      detailHint:
        'TiDB Cloud General 연결의 기본 포트(예: 4000)로 TIDB_PORT를 설정해 주세요.',
      missingVars: [],
    };
  }

  return { ok: true, host, port, user, password, database };
}

async function createTiDBConnection(env: {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}): Promise<mysql.Connection> {
  return mysql.createConnection({
    host: env.host,
    port: env.port,
    user: env.user,
    password: env.password,
    database: env.database,
    connectTimeout: 10000,
    ssl: {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true,
    },
  });
}

async function loadTypeLookupMap(
  connection: mysql.Connection,
  tables: string[],
): Promise<Record<string, string>> {
  const map: Record<string, string> = { ...TOUR_API_TYPE_LABELS };
  const typeTable = tables.find((t) =>
    ['place_type', 'type', 'category', 'place_category'].includes(
      t.toLowerCase(),
    ),
  );

  if (!typeTable || !/^[a-zA-Z0-9_]+$/.test(typeTable)) {
    return map;
  }

  try {
    const [rows] = await connection.query<RowDataPacket[]>(
      `SELECT * FROM baseballtrip.\`${typeTable}\`;`,
    );
    for (const row of rows) {
      const id =
        row.type_id ?? row.id ?? row.category_id ?? row.code ?? undefined;
      const name =
        row.type_name ??
        row.name ??
        row.category_name ??
        row.label ??
        row.title ??
        undefined;
      if (id !== undefined && id !== null && name) {
        map[String(id)] = String(name).trim();
      }
    }
  } catch {
    // Fallback gracefully
  }

  return map;
}

function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function runTiDBConnectionTest(): Promise<DbTestResponse> {
  const startedAt = Date.now();
  const checkedAt = new Date().toISOString();

  const env = getValidatedEnv();
  if (!env.ok) {
    return {
      connected: false,
      tlsEnabled: true,
      tlsVerified: true,
      databaseName: 'baseballtrip',
      errorCategory: env.errorCategory,
      errorCode: env.errorCode,
      safeMessage: env.safeMessage,
      detailHint: env.detailHint,
      missingVars: env.missingVars,
      queries: EXECUTED_QUERIES,
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  }

  let connection: mysql.Connection | null = null;

  try {
    connection = await createTiDBConnection(env);

    const [placeRows] = await connection.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS place_count FROM baseballtrip.place;',
    );
    const placeCountRaw = placeRows?.[0]?.place_count ?? 0;
    const placeCount = Number(placeCountRaw);

    const [stadiumRows, stadiumFields] = await connection.query<
      RowDataPacket[]
    >('SELECT * FROM baseballtrip.stadium;');

    const columns: string[] = Array.isArray(stadiumFields)
      ? (stadiumFields as FieldPacket[]).map((field) => field.name)
      : stadiumRows.length > 0
        ? Object.keys(stadiumRows[0])
        : [];

    const stadiums: StadiumRecord[] = stadiumRows.map((row) => {
      const normalized: StadiumRecord = {};
      for (const [key, value] of Object.entries(row)) {
        normalized[key] = normalizeCellValue(value);
      }
      return normalized;
    });

    const [tableRows] = await connection.query<RowDataPacket[]>(
      'SHOW TABLES IN baseballtrip;',
    );
    const tables = tableRows
      .map((r) => String(Object.values(r)[0] ?? ''))
      .filter((t) => t.length > 0);

    const [descRows] = await connection.query<RowDataPacket[]>(
      'DESCRIBE baseballtrip.place;',
    );
    const placeColumns = descRows
      .map((r) => String(r.Field ?? ''))
      .filter((c) => c.length > 0);

    const stadiumPlaceCounts: Record<string, number> = {};
    if (placeColumns.includes('stadium_id')) {
      const [groupRows] = await connection.query<RowDataPacket[]>(
        'SELECT stadium_id, COUNT(*) AS cnt FROM baseballtrip.place GROUP BY stadium_id;',
      );
      for (const gr of groupRows) {
        if (gr.stadium_id !== null && gr.stadium_id !== undefined) {
          stadiumPlaceCounts[String(gr.stadium_id)] = Number(gr.cnt || 0);
        }
      }
    }

    const typeMap = await loadTypeLookupMap(connection, tables);
    const placeTypes: PlaceTypeOption[] = [];
    if (placeColumns.includes('type_id')) {
      const [typeRows] = await connection.query<RowDataPacket[]>(
        'SELECT type_id, COUNT(*) AS cnt FROM baseballtrip.place WHERE type_id IS NOT NULL GROUP BY type_id ORDER BY cnt DESC;',
      );
      for (const tr of typeRows) {
        const idStr = String(tr.type_id);
        placeTypes.push({
          id: idStr,
          label: typeMap[idStr] || `유형 ${idStr}`,
          count: Number(tr.cnt || 0),
        });
      }
    }

    let indoorValues: string[] = [];
    if (placeColumns.includes('indoor')) {
      const [indoorRows] = await connection.query<RowDataPacket[]>(
        'SELECT DISTINCT indoor FROM baseballtrip.place WHERE indoor IS NOT NULL ORDER BY indoor ASC;',
      );
      indoorValues = indoorRows
        .map((r) => String(r.indoor ?? '').trim())
        .filter((v) => v.length > 0);
    }

    return {
      connected: true,
      tlsEnabled: true,
      tlsVerified: true,
      databaseName: 'baseballtrip',
      placeCount: Number.isFinite(placeCount) ? placeCount : 0,
      stadiums,
      columns,
      placeColumns,
      tables,
      stadiumPlaceCounts,
      placeTypes,
      indoorValues,
      queries: EXECUTED_QUERIES,
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  } catch (err) {
    const classified = classifyTiDBError(err, [
      env.host,
      env.user,
      env.password,
      env.database,
    ]);
    return {
      connected: false,
      tlsEnabled: true,
      tlsVerified: true,
      databaseName: 'baseballtrip',
      errorCategory: classified.errorCategory,
      errorCode: classified.errorCode,
      safeMessage: classified.safeMessage,
      detailHint: classified.detailHint,
      missingVars: [],
      queries: EXECUTED_QUERIES,
      latencyMs: Date.now() - startedAt,
      checkedAt,
    };
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}

export async function queryPlaces(params: {
  stadiumId?: string;
  typeId?: string;
  indoor?: string;
  maxDistance?: number;
  search?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}): Promise<PlacesQueryResponse> {
  const startedAt = Date.now();
  const env = getValidatedEnv();

  if (!env.ok) {
    return {
      connected: false,
      errorCategory: env.errorCategory,
      errorCode: env.errorCode,
      safeMessage: env.safeMessage,
      detailHint: env.detailHint,
    };
  }

  let connection: mysql.Connection | null = null;

  try {
    connection = await createTiDBConnection(env);

    const [tableRows] = await connection.query<RowDataPacket[]>(
      'SHOW TABLES IN baseballtrip;',
    );
    const tables = tableRows
      .map((r) => String(Object.values(r)[0] ?? ''))
      .filter((t) => t.length > 0);
    const typeMap = await loadTypeLookupMap(connection, tables);

    const whereClauses: string[] = [];
    const queryValues: Array<string | number> = [];

    if (params.stadiumId && params.stadiumId !== 'all') {
      const parsedId = Number(params.stadiumId);
      if (Number.isInteger(parsedId) && parsedId > 0) {
        whereClauses.push('stadium_id = ?');
        queryValues.push(parsedId);
      }
    }

    if (params.typeId && params.typeId !== 'all') {
      const parsedType = Number(params.typeId);
      if (Number.isInteger(parsedType)) {
        whereClauses.push('type_id = ?');
        queryValues.push(parsedType);
      }
    }

    if (params.indoor && params.indoor !== 'all') {
      whereClauses.push('indoor = ?');
      queryValues.push(params.indoor);
    }

    if (
      params.maxDistance !== undefined &&
      Number.isFinite(params.maxDistance) &&
      params.maxDistance > 0
    ) {
      whereClauses.push('distance <= ?');
      queryValues.push(params.maxDistance);
    }

    if (params.search && params.search.trim().length > 0) {
      const term = `%${params.search.trim()}%`;
      whereClauses.push('(place_name LIKE ? OR address LIKE ?)');
      queryValues.push(term, term);
    }

    const whereSql =
      whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const [countRows] = await connection.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM baseballtrip.place ${whereSql};`,
      queryValues,
    );
    const total = Number(countRows?.[0]?.total ?? 0);

    const pageSize = Math.min(Math.max(params.pageSize || 12, 1), 48);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(params.page || 1, 1), totalPages);
    const offset = (page - 1) * pageSize;

    let orderBySql = 'ORDER BY distance ASC, place_id ASC';
    if (params.sort === 'distance_desc') {
      orderBySql = 'ORDER BY distance DESC, place_id ASC';
    } else if (params.sort === 'name_asc') {
      orderBySql = 'ORDER BY place_name ASC, distance ASC';
    }

    const [rows, fields] = await connection.query<RowDataPacket[]>(
      `SELECT * FROM baseballtrip.place ${whereSql} ${orderBySql} LIMIT ? OFFSET ?;`,
      [...queryValues, pageSize, offset],
    );

    const columns = Array.isArray(fields)
      ? (fields as FieldPacket[]).map((f) => f.name)
      : rows.length > 0
        ? Object.keys(rows[0])
        : [];

    const places: PlaceRecord[] = rows.map((row) => {
      const normalized: PlaceRecord = {};
      for (const [key, value] of Object.entries(row)) {
        normalized[key] = normalizeCellValue(value);
      }
      return normalized;
    });

    const facetWhereParts: string[] = [];
    const facetValues: Array<string | number> = [];
    if (params.stadiumId && params.stadiumId !== 'all') {
      const parsedId = Number(params.stadiumId);
      if (Number.isInteger(parsedId) && parsedId > 0) {
        facetWhereParts.push('stadium_id = ?');
        facetValues.push(parsedId);
      }
    }
    const facetWhereSql =
      facetWhereParts.length > 0 ? `WHERE ${facetWhereParts.join(' AND ')}` : '';

    const [typeRows] = await connection.query<RowDataPacket[]>(
      `SELECT type_id, COUNT(*) AS cnt FROM baseballtrip.place ${facetWhereSql} GROUP BY type_id ORDER BY cnt DESC;`,
      facetValues,
    );

    const typeOptions: PlaceTypeOption[] = typeRows
      .filter((tr) => tr.type_id !== null && tr.type_id !== undefined)
      .map((tr) => {
        const idStr = String(tr.type_id);
        return {
          id: idStr,
          label: typeMap[idStr] || `유형 ${idStr}`,
          count: Number(tr.cnt || 0),
        };
      });

    const [indoorRows] = await connection.query<RowDataPacket[]>(
      `SELECT DISTINCT indoor FROM baseballtrip.place ${facetWhereSql} ORDER BY indoor ASC;`,
      facetValues,
    );
    const indoorValues = indoorRows
      .map((r) => String(r.indoor ?? '').trim())
      .filter((v) => v.length > 0);

    return {
      connected: true,
      places,
      columns,
      total,
      page,
      pageSize,
      totalPages,
      typeOptions,
      indoorValues,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    const classified = classifyTiDBError(err, [
      env.host,
      env.user,
      env.password,
      env.database,
    ]);
    return {
      connected: false,
      errorCategory: classified.errorCategory,
      errorCode: classified.errorCode,
      safeMessage: classified.safeMessage,
      detailHint: classified.detailHint,
    };
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}

interface CourseSession {
  addPlace: (
    day: 1 | 2,
    roleLabel: string,
    memo: string,
    typeIds: number[],
    options?: {
      preferIndoor?: boolean;
      strictIndoorOnly?: boolean;
      mode?: 'balanced' | 'closest';
    },
  ) => FacilityPlace | null;
  addGame: (day: 1 | 2) => void;
  markOmitted: (label: string) => void;
  finalize: (meta: {
    courseId: CourseThemeId;
    title: string;
    subtitle: string;
    focusTag: string;
  }) => RecommendedCourseOption;
}

function createCourseSession(params: {
  stadium: StadiumRecord;
  facilities: FacilityPlace[];
  gameCancel: boolean;
}): CourseSession {
  const { stadium, facilities, gameCancel } = params;
  const stadiumLat = Number(stadium.latitude);
  const stadiumLng = Number(stadium.longitude);
  const stadiumName = String(stadium.stadium_name ?? '야구장');

  const usedPlaceIds = new Set<number>();
  const omittedSet = new Set<string>();
  const steps: RecommendedCourseStep[] = [];
  let cursorLat = stadiumLat;
  let cursorLng = stadiumLng;
  let totalRouteStraightMeters = 0;

  const addPlace: CourseSession['addPlace'] = (
    day,
    roleLabel,
    memo,
    typeIds,
    options = {},
  ) => {
    const {
      preferIndoor = false,
      strictIndoorOnly = false,
      mode = 'balanced',
    } = options;

    let candidates = facilities.filter(
      (f) => typeIds.includes(f.type_id) && !usedPlaceIds.has(f.place_id),
    );

    if (strictIndoorOnly) {
      candidates = candidates.filter((f) => f.indoor === 'indoor');
    } else if (preferIndoor) {
      const indoorCands = candidates.filter((f) => f.indoor === 'indoor');
      if (indoorCands.length > 0) {
        candidates = indoorCands;
      }
    }

    if (candidates.length === 0) {
      return null;
    }

    let best: FacilityPlace | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    let bestAnchorDist = 0;

    for (const cand of candidates) {
      const dPrev = haversineMeters(
        cursorLat,
        cursorLng,
        cand.latitude,
        cand.longitude,
      );
      const score =
        mode === 'closest'
          ? dPrev * 0.65 + cand.distance * 0.35
          : dPrev + cand.distance * 0.15;
      if (score < bestScore) {
        bestScore = score;
        best = cand;
        bestAnchorDist = dPrev;
      }
    }

    if (!best) return null;
    usedPlaceIds.add(best.place_id);

    const legDist =
      steps.length === 0 ? best.distance : Math.round(bestAnchorDist);
    totalRouteStraightMeters += legDist;

    steps.push({
      stepKey: `place-${best.place_id}-${day}-${steps.length}`,
      day,
      roleLabel,
      memo,
      kind: 'place',
      place: best,
      distanceFromPrevMeters: legDist,
      exceedsOriginalRadius: Boolean(best.exceeds_original_radius),
    });

    cursorLat = best.latitude;
    cursorLng = best.longitude;
    return best;
  };

  const addGame: CourseSession['addGame'] = (day) => {
    if (gameCancel) return;
    const distToStadium =
      steps.length === 0
        ? 0
        : Math.round(
            haversineMeters(cursorLat, cursorLng, stadiumLat, stadiumLng),
          );
    totalRouteStraightMeters += distToStadium;

    steps.push({
      stepKey: `game-stadium-${day}`,
      day,
      roleLabel: '야구 경기 관람',
      memo: `${stadiumName} 경기 관람 (기준 거점)`,
      kind: 'game',
      place: null,
      distanceFromPrevMeters: distToStadium,
      exceedsOriginalRadius: false,
    });

    cursorLat = stadiumLat;
    cursorLng = stadiumLng;
  };

  const markOmitted = (label: string) => {
    omittedSet.add(label);
  };

  const finalize: CourseSession['finalize'] = (meta) => {
    const placeSteps = steps.filter((s) => s.kind === 'place');
    return {
      courseId: meta.courseId,
      title: meta.title,
      subtitle: meta.subtitle,
      focusTag: meta.focusTag,
      steps,
      placeCount: placeSteps.length,
      totalRouteStraightMeters: Math.round(totalRouteStraightMeters),
      omittedCategories: Array.from(omittedSet),
      hasOutOfOriginalRadiusStops: placeSteps.some(
        (s) => s.exceedsOriginalRadius,
      ),
    };
  };

  return { addPlace, addGame, markOmitted, finalize };
}

function buildFlexibleCourses(params: {
  stadium: StadiumRecord;
  facilities: FacilityPlace[];
  tripType: TripType;
  gameCancel: boolean;
  maxDistance: number;
  originalMaxDistance: number;
}): {
  courses: RecommendedCourseOption[];
  notices: string[];
  expansionSuggestion: ExpansionSuggestion;
} {
  const {
    stadium,
    facilities,
    tripType,
    gameCancel,
    maxDistance,
    originalMaxDistance,
  } = params;

  const notices: string[] = [];
  const scarcityReasons: string[] = [];

  const foodCount = facilities.filter((f) => f.type_id === 39).length;
  const sightCount = facilities.filter((f) => f.type_id === 12).length;
  const cultureCount = facilities.filter((f) => f.type_id === 14).length;
  const indoorCultureCount = facilities.filter(
    (f) => f.type_id === 14 && f.indoor === 'indoor',
  ).length;
  const stayCount = facilities.filter((f) => f.type_id === 32).length;

  const radiusKmLabel = `${(maxDistance / 1000).toFixed(0)}km`;

  if (facilities.length === 0) {
    scarcityReasons.push(
      `선택하신 반경 ${radiusKmLabel} 내에 등록된 관광시설이 없습니다.`,
    );
  } else {
    if (facilities.length < 4) {
      scarcityReasons.push(
        `반경 ${radiusKmLabel} 내 조회 가능한 시설이 ${facilities.length}곳으로 적어 가용 시설 중심으로 코스를 간결하게 구성했습니다.`,
      );
    }
    if (tripType === 'overnight' && stayCount === 0) {
      scarcityReasons.push(
        `반경 ${radiusKmLabel} 내에 등록된 숙박시설이 없어 숙박 일정을 생략했습니다.`,
      );
    }
    if (gameCancel && indoorCultureCount === 0) {
      scarcityReasons.push(
        `반경 ${radiusKmLabel} 내에 확인된 실내 문화시설이 없어 가용 시설 중심으로 일정을 구성했습니다.`,
      );
    }
    if (sightCount + cultureCount === 0 && facilities.length > 0) {
      notices.push(
        `반경 ${radiusKmLabel} 내에 관광지·문화시설이 없어 음식점 등 가용 시설만 포함했습니다.`,
      );
    }
  }

  const suggestedDistances: number[] = [];
  if (scarcityReasons.length > 0 && maxDistance < 5000) {
    if (maxDistance < 3000) suggestedDistances.push(3000);
    if (maxDistance < 5000) suggestedDistances.push(5000);
  }

  const expansionSuggestion: ExpansionSuggestion = {
    needed: scarcityReasons.length > 0 && suggestedDistances.length > 0,
    reasons: scarcityReasons,
    suggestedDistances,
  };

  if (facilities.length === 0) {
    return {
      courses: [],
      notices: [
        `반경 ${radiusKmLabel} 내에서 조건에 맞는 시설을 찾지 못했습니다. 아래 반경 확대 옵션을 선택해 주변 시설을 확인해 보세요.`,
      ],
      expansionSuggestion,
    };
  }

  const candidates: RecommendedCourseOption[] = [];

  // 1. 가까운 원정 코스 (Always built when >= 1 facility exists, omitting absent types gracefully)
  {
    const s = createCourseSession({ stadium, facilities, gameCancel });
    if (!gameCancel) {
      const pre1 = s.addPlace(1, '경기 전 가까운 식사', '경기 전 식사', [39], {
        mode: 'closest',
      });
      if (!pre1 && foodCount === 0) s.markOmitted('음식점');

      const pre2 = s.addPlace(
        1,
        '경기 전 가까운 관람',
        '경기 전 주변 방문',
        [12, 14],
        { mode: 'closest' },
      );
      if (!pre2 && sightCount + cultureCount === 0) {
        s.markOmitted('관광지·문화시설');
      }

      s.addGame(1);

      s.addPlace(
        1,
        '경기 후 가까운 방문',
        '경기 후 식사 및 주변 휴식',
        [39, 12, 14],
        { mode: 'closest' },
      );

      if (tripType === 'overnight') {
        const stay = s.addPlace(
          1,
          '가까운 숙박 체크인',
          '1일차 숙소 체크인',
          [32],
          { mode: 'closest' },
        );
        if (!stay && stayCount === 0) s.markOmitted('숙박시설');

        s.addPlace(
          2,
          '2일차 가까운 오전 일정',
          '체크아웃 후 오전 방문',
          [12, 14, 39],
          { mode: 'closest' },
        );
        s.addPlace(
          2,
          '귀가 전 마무리 일정',
          '귀가 전 가까운 방문',
          [39, 12],
          { mode: 'closest' },
        );
      }
    } else {
      const s1 = s.addPlace(1, '가까운 식사', '경기취소 대체 — 인근 식사', [39], {
        mode: 'closest',
      });
      if (!s1 && foodCount === 0) s.markOmitted('음식점');

      const s2 = s.addPlace(
        1,
        '가까운 문화 · 관광 방문',
        '경기취소 대체 관람',
        [14, 12],
        { preferIndoor: true, mode: 'closest' },
      );
      if (!s2 && sightCount + cultureCount === 0) {
        s.markOmitted('관광지·문화시설');
      }

      s.addPlace(
        1,
        '오후 인근 추가 방문',
        '직선거리 기준 인접 시설 방문',
        [39, 12, 14],
        { preferIndoor: true, mode: 'closest' },
      );

      if (tripType === 'overnight') {
        const stay = s.addPlace(
          1,
          '가까운 숙박 체크인',
          '1일차 숙소 체크인',
          [32],
          { mode: 'closest' },
        );
        if (!stay && stayCount === 0) s.markOmitted('숙박시설');

        s.addPlace(
          2,
          '2일차 오전 방문',
          '2일차 인근 시설 방문',
          [14, 12, 39],
          { preferIndoor: true, mode: 'closest' },
        );
      }
    }

    // Safety net: if facilities exist only in a category not yet picked (e.g. only 1 stay in 1km)
    let built = s.finalize({
      courseId: 'nearest',
      title: '가까운 원정 코스',
      subtitle: '구장 및 직전 방문지 기준 직선 이동거리를 최소화한 핵심 코스',
      focusTag: '이동거리 최소화',
    });
    if (built.placeCount === 0 && facilities.length > 0) {
      const fallbackS = createCourseSession({ stadium, facilities, gameCancel });
      fallbackS.addPlace(
        1,
        '가까운 시설 방문',
        '반경 내 최단 거리 시설 방문',
        [12, 14, 39, 32],
        { mode: 'closest' },
      );
      if (!gameCancel) fallbackS.addGame(1);
      built = fallbackS.finalize({
        courseId: 'nearest',
        title: '가까운 원정 코스',
        subtitle: '반경 내 실제 조회 가능한 시설만으로 구성한 간결한 코스',
        focusTag: '이동거리 최소화',
      });
    }
    candidates.push(built);
  }

  // 2. 실내 대체 코스 (Only when gameCancel === true and >= 1 indoor cultural facility exists)
  if (gameCancel && indoorCultureCount >= 1) {
    const s = createCourseSession({ stadium, facilities, gameCancel: true });
    s.addPlace(
      1,
      '실내 문화시설 1차 방문',
      '경기취소 대체 — 실내 문화공간 관람',
      [14],
      { strictIndoorOnly: true },
    );
    const meal1 = s.addPlace(1, '인근 점심 식사', '실내 관람 후 인근 식사', [39]);
    if (!meal1 && foodCount === 0) s.markOmitted('음식점');

    s.addPlace(
      1,
      '실내 문화시설 2차 방문',
      '추가 실내 문화공간 관람',
      [14],
      { strictIndoorOnly: true },
    );
    s.addPlace(1, '저녁 식사', '인근 저녁 식사', [39]);

    if (tripType === 'overnight') {
      const stay = s.addPlace(1, '숙박 체크인', '1일차 숙소 체크인', [32]);
      if (!stay && stayCount === 0) s.markOmitted('숙박시설');

      s.addPlace(
        2,
        '2일차 실내 문화 관람',
        '2일차 오전 실내 문화시설 방문',
        [14],
        { strictIndoorOnly: true },
      );
      s.addPlace(2, '2일차 식사', '귀가 전 점심 식사', [39]);
    }

    candidates.push(
      s.finalize({
        courseId: 'indoor',
        title: '실내 대체 코스',
        subtitle: '경기취소 시 날씨 영향을 덜 받는 실내 문화시설 중심 대체 동선',
        focusTag: '실내 문화시설 중심',
      }),
    );
  }

  // 3. 지역 탐방 코스 (Only when >= 2 sightseeing or cultural places exist)
  if (sightCount + cultureCount >= 2) {
    const s = createCourseSession({ stadium, facilities, gameCancel });
    s.addPlace(1, '핵심 관광지 탐방', '구장 주변 주요 관광지 방문', [12, 14], {
      preferIndoor: gameCancel,
    });
    s.addPlace(
      1,
      '문화 · 명소 연계 방문',
      '직전 방문지에서 가까운 지역 명소',
      [14, 12],
      { preferIndoor: gameCancel },
    );

    const meal = s.addPlace(1, '지역 식사', '탐방 중간 식사', [39]);
    if (!meal && foodCount === 0) s.markOmitted('음식점');

    s.addGame(1);

    if (tripType === 'overnight') {
      const stay = s.addPlace(1, '숙박 체크인', '1일차 숙소 체크인', [32]);
      if (!stay && stayCount === 0) s.markOmitted('숙박시설');

      s.addPlace(
        2,
        '2일차 오전 명소 탐방',
        '체크아웃 후 오전 지역 탐방',
        [12, 14],
        { preferIndoor: gameCancel },
      );
      s.addPlace(
        2,
        '귀가 전 문화 · 산책',
        '귀가 전 추가 명소 관람',
        [14, 12],
        { preferIndoor: gameCancel },
      );
    } else {
      s.addPlace(
        1,
        '오후 추가 명소',
        '추가 관광 · 문화시설 방문',
        [12, 14],
        { preferIndoor: gameCancel },
      );
    }

    candidates.push(
      s.finalize({
        courseId: 'explore',
        title: '지역 탐방 코스',
        subtitle: '관광지와 문화시설을 중심으로 원정 도시의 매력을 둘러보는 동선',
        focusTag: '관광지 · 문화시설 중심',
      }),
    );
  }

  // 4. 먹거리 원정 코스 (Only when >= 2 restaurants exist)
  if (foodCount >= 2) {
    const s = createCourseSession({ stadium, facilities, gameCancel });
    s.addPlace(1, '경기 전 · 점심 식사', '구장 인근 음식점 방문', [39]);
    s.addPlace(
      1,
      '인접 먹거리 코스',
      '직전 위치에서 가까운 추가 음식점',
      [39],
    );
    s.addGame(1);
    s.addPlace(1, '저녁 · 야식 원정', '경기 후 식사 코스', [39]);

    if (tripType === 'overnight') {
      const stay = s.addPlace(1, '숙박 체크인', '1일차 숙소 체크인', [32]);
      if (!stay && stayCount === 0) s.markOmitted('숙박시설');

      s.addPlace(2, '2일차 로컬 식사', '2일차 현지 맛집 방문', [39]);
      s.addPlace(2, '식후 주변 관광', '귀가 전 인접 명소 산책', [12, 14]);
    }

    candidates.push(
      s.finalize({
        courseId: 'foodie',
        title: '먹거리 원정 코스',
        subtitle: '구장 주변 로컬 음식점을 직선 이동 최소 동선으로 잇는 식도락 코스',
        focusTag: '음식점 중심',
      }),
    );
  }

  // Prioritize indoor course first when gameCancel is true
  const orderedCandidates = gameCancel
    ? [
        ...candidates.filter((c) => c.courseId === 'indoor'),
        ...candidates.filter((c) => c.courseId !== 'indoor'),
      ]
    : candidates;

  // Deduplicate courses that produce the exact same sequence of place_ids
  const uniqueCourses: RecommendedCourseOption[] = [];
  const seenSequences = new Set<string>();
  for (const course of orderedCandidates) {
    const seqKey = course.steps
      .filter((st) => st.kind === 'place' && st.place)
      .map((st) => st.place!.place_id)
      .join(',');
    if (!seenSequences.has(seqKey)) {
      seenSequences.add(seqKey);
      uniqueCourses.push(course);
    }
  }

  if (originalMaxDistance < maxDistance) {
    notices.push(
      `이용자 동의에 따라 검색 반경을 ${(originalMaxDistance / 1000).toFixed(0)}km에서 ${radiusKmLabel}로 확대했습니다. 기존 ${(originalMaxDistance / 1000).toFixed(0)}km 범위를 넘는 시설은 별도로 표시됩니다.`,
    );
  }

  return {
    courses: uniqueCourses,
    notices,
    expansionSuggestion,
  };
}

export async function getRecommendations(params: {
  stadiumId: number;
  tripType: TripType;
  gameCancel: boolean;
  maxDistance: number;
  originalMaxDistance?: number;
}): Promise<RecommendationsResponse> {
  const startedAt = Date.now();
  const env = getValidatedEnv();

  if (!env.ok) {
    return {
      connected: false,
      errorCategory: env.errorCategory,
      errorCode: env.errorCode,
      safeMessage: env.safeMessage,
      detailHint: env.detailHint,
    };
  }

  const originalMaxDistance =
    params.originalMaxDistance !== undefined
      ? Math.min(params.originalMaxDistance, params.maxDistance)
      : params.maxDistance;

  let connection: mysql.Connection | null = null;

  try {
    connection = await createTiDBConnection(env);

    const [stadiumRows] = await connection.query<RowDataPacket[]>(
      'SELECT * FROM baseballtrip.stadium WHERE stadium_id = ? LIMIT 1;',
      [params.stadiumId],
    );

    if (stadiumRows.length === 0) {
      return {
        connected: false,
        errorCategory: 'QUERY_ERROR',
        errorCode: 'STADIUM_NOT_FOUND',
        safeMessage: '선택한 야구장 정보를 찾을 수 없습니다.',
        detailHint: '유효한 야구장을 다시 선택해 주세요.',
      };
    }

    const stadium: StadiumRecord = {};
    for (const [k, v] of Object.entries(stadiumRows[0])) {
      stadium[k] = normalizeCellValue(v);
    }

    const [tableRows] = await connection.query<RowDataPacket[]>(
      'SHOW TABLES IN baseballtrip;',
    );
    const tables = tableRows
      .map((r) => String(Object.values(r)[0] ?? ''))
      .filter((t) => t.length > 0);
    const typeMap = await loadTypeLookupMap(connection, tables);

    // Day trip excludes accommodations (type_id = 32)
    const whereParts = ['stadium_id = ?', 'distance <= ?'];
    const queryArgs: Array<number> = [params.stadiumId, params.maxDistance];
    if (params.tripType === 'day_trip') {
      whereParts.push('type_id <> 32');
    }

    const orderSql = params.gameCancel
      ? "ORDER BY CASE WHEN type_id = 14 AND indoor = 'indoor' THEN 0 WHEN type_id = 14 AND indoor = 'unknown' THEN 1 ELSE 2 END ASC, distance ASC, place_id ASC"
      : 'ORDER BY distance ASC, place_id ASC';

    const [placeRows] = await connection.query<RowDataPacket[]>(
      `SELECT place_id, stadium_id, type_id, place_name, address, distance, latitude, longitude, indoor FROM baseballtrip.place WHERE ${whereParts.join(' AND ')} ${orderSql};`,
      queryArgs,
    );

    const facilities: FacilityPlace[] = placeRows.map((r) => {
      const tid = Number(r.type_id);
      const dist = Number(r.distance ?? 0);
      const indoorVal = String(r.indoor ?? 'unknown').trim().toLowerCase();
      return {
        place_id: Number(r.place_id),
        stadium_id: Number(r.stadium_id),
        type_id: tid,
        type_label: typeMap[String(tid)] || `유형 ${tid}`,
        place_name: String(r.place_name ?? ''),
        address: String(r.address ?? ''),
        distance: dist,
        latitude: Number(r.latitude ?? 0),
        longitude: Number(r.longitude ?? 0),
        indoor: indoorVal,
        is_indoor_priority: params.gameCancel && tid === 14 && indoorVal === 'indoor',
        exceeds_original_radius: dist > originalMaxDistance,
      };
    });

    const categoryOrder = params.gameCancel
      ? [14, 39, 12, ...(params.tripType === 'overnight' ? [32] : [])]
      : [39, 12, 14, ...(params.tripType === 'overnight' ? [32] : [])];

    const groups: FacilityCategoryGroup[] = categoryOrder.map((tid) => {
      const items = facilities
        .filter((f) => f.type_id === tid)
        .sort((a, b) => {
          if (params.gameCancel && tid === 14) {
            const rankA = a.indoor === 'indoor' ? 0 : a.indoor === 'unknown' ? 1 : 2;
            const rankB = b.indoor === 'indoor' ? 0 : b.indoor === 'unknown' ? 1 : 2;
            if (rankA !== rankB) return rankA - rankB;
          }
          return a.distance - b.distance;
        });

      return {
        typeId: String(tid),
        label: typeMap[String(tid)] || `유형 ${tid}`,
        places: items,
      };
    });

    const { courses, notices, expansionSuggestion } = buildFlexibleCourses({
      stadium,
      facilities,
      tripType: params.tripType,
      gameCancel: params.gameCancel,
      maxDistance: params.maxDistance,
      originalMaxDistance,
    });

    const primaryCourse = courses[0];

    return {
      connected: true,
      stadium,
      tripType: params.tripType,
      gameCancel: params.gameCancel,
      maxDistance: params.maxDistance,
      originalMaxDistance,
      isExpandedRadius: originalMaxDistance < params.maxDistance,
      totalMatchedCount: facilities.length,
      groups,
      courses,
      recommendedSteps: primaryCourse ? primaryCourse.steps : [],
      notices,
      expansionSuggestion,
      totalRouteStraightMeters: primaryCourse
        ? primaryCourse.totalRouteStraightMeters
        : 0,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    const classified = classifyTiDBError(err, [
      env.host,
      env.user,
      env.password,
      env.database,
    ]);
    return {
      connected: false,
      errorCategory: classified.errorCategory,
      errorCode: classified.errorCode,
      safeMessage: classified.safeMessage,
      detailHint: classified.detailHint,
    };
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}

export async function getFanById(fanId: number): Promise<{
  connected: boolean;
  fan: FanRecord | null;
  safeMessage?: string;
}> {
  const env = getValidatedEnv();
  if (!env.ok) {
    return { connected: false, fan: null, safeMessage: env.safeMessage };
  }

  if (!Number.isInteger(fanId) || fanId <= 0) {
    return { connected: true, fan: null };
  }

  let connection: mysql.Connection | null = null;
  try {
    connection = await createTiDBConnection(env);
    const [rows] = await connection.query<RowDataPacket[]>(
      'SELECT fan_id, nickname, favorite_team FROM baseballtrip.fan WHERE fan_id = ? LIMIT 1;',
      [fanId],
    );
    if (rows.length === 0) {
      return { connected: true, fan: null };
    }
    return {
      connected: true,
      fan: {
        fan_id: Number(rows[0].fan_id),
        nickname: String(rows[0].nickname ?? ''),
        favorite_team: String(rows[0].favorite_team ?? ''),
      },
    };
  } catch (err) {
    const classified = classifyTiDBError(err, [
      env.host,
      env.user,
      env.password,
      env.database,
    ]);
    return { connected: false, fan: null, safeMessage: classified.safeMessage };
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}

export async function registerFan(params: {
  nickname: string;
  favoriteTeam: string;
}): Promise<RegisterTravelerResponse> {
  const env = getValidatedEnv();
  if (!env.ok) {
    return {
      registered: false,
      created: false,
      traveler: null,
      safeMessage: env.safeMessage,
      errorCode: env.errorCode,
    };
  }

  const nickname = String(params.nickname ?? '').trim();
  const favoriteTeam = String(params.favoriteTeam ?? '').trim();

  if (nickname.length === 0 || nickname.length > 20) {
    return {
      registered: false,
      created: false,
      traveler: null,
      safeMessage: '이름 또는 닉네임은 1~20자 이내로 입력해 주세요.',
      errorCode: 'INVALID_NICKNAME',
    };
  }

  if (!KBO_TEAM_ALLOWLIST.has(favoriteTeam)) {
    return {
      registered: false,
      created: false,
      traveler: null,
      safeMessage: '올바른 응원 구단을 선택해 주세요.',
      errorCode: 'INVALID_TEAM',
    };
  }

  let connection: mysql.Connection | null = null;
  try {
    connection = await createTiDBConnection(env);
    const [result] = await connection.query<ResultSetHeader>(
      'INSERT INTO baseballtrip.fan (nickname, favorite_team) VALUES (?, ?);',
      [nickname, favoriteTeam],
    );
    const fanId = Number(result.insertId);

    return {
      registered: true,
      created: true,
      traveler: {
        fan_id: fanId,
        nickname,
        favorite_team: favoriteTeam,
      },
      message: `${nickname} 여행자 등록이 완료되었습니다.`,
    };
  } catch (err) {
    const classified = classifyTiDBError(err, [
      env.host,
      env.user,
      env.password,
      env.database,
    ]);
    return {
      registered: false,
      created: false,
      traveler: null,
      safeMessage: classified.safeMessage,
      errorCode: classified.errorCode,
    };
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}

export async function saveTravelItinerary(
  fanId: number,
  payload: SaveTravelRequest,
): Promise<SaveTravelResponse> {
  const env = getValidatedEnv();
  if (!env.ok) {
    return {
      saved: false,
      safeMessage: env.safeMessage,
      errorCode: env.errorCode,
    };
  }

  const stadiumId = Number(payload.stadium_id);
  const travelName = String(payload.travel_name ?? '').trim();
  const startDate = String(payload.start_date ?? '').trim();
  const endDate = String(payload.end_date ?? '').trim();
  const gameCancel = payload.game_cancel ? 1 : 0;
  const stops = Array.isArray(payload.stops) ? payload.stops : [];

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!Number.isInteger(fanId) || fanId <= 0) {
    return { saved: false, safeMessage: '먼저 여행자 등록을 완료해 주세요.', errorCode: 'UNAUTHORIZED' };
  }
  if (!Number.isInteger(stadiumId) || stadiumId <= 0) {
    return { saved: false, safeMessage: '유효한 야구장을 선택해 주세요.', errorCode: 'INVALID_STADIUM' };
  }
  if (travelName.length === 0 || travelName.length > 100) {
    return { saved: false, safeMessage: '여행 이름은 1~100자 이내로 입력해 주세요.', errorCode: 'INVALID_NAME' };
  }
  if (!datePattern.test(startDate) || !datePattern.test(endDate)) {
    return { saved: false, safeMessage: '시작일과 종료일 형식이 올바르지 않습니다.', errorCode: 'INVALID_DATE' };
  }
  if (endDate < startDate) {
    return { saved: false, safeMessage: '종료일은 시작일보다 빠를 수 없습니다.', errorCode: 'INVALID_DATE_RANGE' };
  }
  if (stops.length === 0 || stops.length > 50) {
    return { saved: false, safeMessage: '저장할 관광시설 일정은 1개 이상 50개 이하로 구성해 주세요.', errorCode: 'INVALID_STOPS' };
  }

  const normalizedStops = stops.map((stop) => ({
    placeId: Number(stop.place_id),
    visitDate: datePattern.test(String(stop.visit_date ?? ''))
      ? String(stop.visit_date)
      : startDate,
    memo: String(stop.memo ?? '').trim().slice(0, 255) || null,
  }));

  if (normalizedStops.some((s) => !Number.isInteger(s.placeId) || s.placeId <= 0)) {
    return { saved: false, safeMessage: '유효하지 않은 관광시설 ID가 포함되어 있습니다.', errorCode: 'INVALID_PLACE' };
  }

  let connection: mysql.Connection | null = null;
  try {
    connection = await createTiDBConnection(env);
    await connection.beginTransaction();

    const [fanRows] = await connection.query<RowDataPacket[]>(
      'SELECT fan_id FROM baseballtrip.fan WHERE fan_id = ? LIMIT 1;',
      [fanId],
    );
    if (fanRows.length === 0) {
      await connection.rollback();
      return { saved: false, safeMessage: '등록된 여행자 정보를 찾을 수 없습니다.', errorCode: 'FAN_NOT_FOUND' };
    }

    const [stadiumRows] = await connection.query<RowDataPacket[]>(
      'SELECT stadium_id FROM baseballtrip.stadium WHERE stadium_id = ? LIMIT 1;',
      [stadiumId],
    );
    if (stadiumRows.length === 0) {
      await connection.rollback();
      return { saved: false, safeMessage: '선택한 야구장을 찾을 수 없습니다.', errorCode: 'STADIUM_NOT_FOUND' };
    }

    const uniquePlaceIds = Array.from(new Set(normalizedStops.map((s) => s.placeId)));
    const placePlaceholders = uniquePlaceIds.map(() => '?').join(',');
    const [existingPlaces] = await connection.query<RowDataPacket[]>(
      `SELECT place_id FROM baseballtrip.place WHERE place_id IN (${placePlaceholders});`,
      uniquePlaceIds,
    );
    if (existingPlaces.length !== uniquePlaceIds.length) {
      await connection.rollback();
      return { saved: false, safeMessage: '존재하지 않는 관광시설이 포함되어 있습니다.', errorCode: 'PLACE_NOT_FOUND' };
    }

    const [travelResult] = await connection.query<ResultSetHeader>(
      'INSERT INTO baseballtrip.travel (fan_id, stadium_id, travel_name, start_date, end_date, game_cancel) VALUES (?, ?, ?, ?, ?, ?);',
      [fanId, stadiumId, travelName, startDate, endDate, gameCancel],
    );

    const travelId = Number(travelResult.insertId);

    for (const stop of normalizedStops) {
      await connection.query<ResultSetHeader>(
        'INSERT INTO baseballtrip.travel_plan (travel_id, place_id, visit_date, visit_time, memo) VALUES (?, ?, ?, NULL, ?);',
        [travelId, stop.placeId, stop.visitDate, stop.memo],
      );
    }

    await connection.commit();
    return {
      saved: true,
      travel_id: travelId,
      inserted_plan_count: normalizedStops.length,
      message: `나의 원정 일정과 방문 계획 ${normalizedStops.length}건이 TiDB에 안전하게 저장되었습니다.`,
    };
  } catch (err) {
    if (connection) {
      await connection.rollback().catch(() => {});
    }
    const classified = classifyTiDBError(err, [
      env.host,
      env.user,
      env.password,
      env.database,
    ]);
    return {
      saved: false,
      safeMessage: classified.safeMessage,
      errorCode: classified.errorCode,
    };
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}

export async function updateTravelItinerary(
  fanId: number,
  travelId: number,
  payload: UpdateTravelRequest,
): Promise<{ status: number; body: UpdateTravelResponse }> {
  const env = getValidatedEnv();
  if (!env.ok) {
    return {
      status: 503,
      body: { updated: false, safeMessage: env.safeMessage, errorCode: env.errorCode },
    };
  }

  const travelName = String(payload.travel_name ?? '').trim();
  const startDate = String(payload.start_date ?? '').trim();
  const endDate = String(payload.end_date ?? '').trim();
  const gameCancel = payload.game_cancel ? 1 : 0;
  const stops = Array.isArray(payload.stops) ? payload.stops : [];
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (!Number.isInteger(fanId) || fanId <= 0) {
    return {
      status: 401,
      body: { updated: false, safeMessage: '세션 인증이 필요합니다.', errorCode: 'UNAUTHORIZED' },
    };
  }
  if (!Number.isInteger(travelId) || travelId <= 0) {
    return {
      status: 400,
      body: { updated: false, safeMessage: '유효하지 않은 여행 일정 번호입니다.', errorCode: 'INVALID_TRAVEL_ID' },
    };
  }
  if (travelName.length === 0 || travelName.length > 100) {
    return {
      status: 400,
      body: { updated: false, safeMessage: '여행 이름은 1~100자 이내로 입력해 주세요.', errorCode: 'INVALID_NAME' },
    };
  }
  if (!datePattern.test(startDate) || !datePattern.test(endDate) || endDate < startDate) {
    return {
      status: 400,
      body: { updated: false, safeMessage: '시작일과 종료일 범위가 올바르지 않습니다.', errorCode: 'INVALID_DATE_RANGE' },
    };
  }
  if (stops.length === 0 || stops.length > 50) {
    return {
      status: 400,
      body: { updated: false, safeMessage: '최소 1개 이상의 방문 시설이 필요합니다.', errorCode: 'INVALID_STOPS' },
    };
  }

  const normalizedStops = stops.map((stop) => ({
    placeId: Number(stop.place_id),
    visitDate: datePattern.test(String(stop.visit_date ?? ''))
      ? String(stop.visit_date)
      : startDate,
    memo: String(stop.memo ?? '').trim().slice(0, 255) || null,
  }));

  if (normalizedStops.some((s) => !Number.isInteger(s.placeId) || s.placeId <= 0)) {
    return {
      status: 400,
      body: { updated: false, safeMessage: '유효하지 않은 관광시설 ID가 포함되어 있습니다.', errorCode: 'INVALID_PLACE' },
    };
  }

  let connection: mysql.Connection | null = null;
  try {
    connection = await createTiDBConnection(env);
    await connection.beginTransaction();

    const [travelRows] = await connection.query<RowDataPacket[]>(
      'SELECT travel_id, fan_id FROM baseballtrip.travel WHERE travel_id = ? FOR UPDATE;',
      [travelId],
    );
    if (travelRows.length === 0) {
      await connection.rollback();
      return {
        status: 404,
        body: { updated: false, safeMessage: '수정할 여행 일정을 찾을 수 없습니다.', errorCode: 'NOT_FOUND' },
      };
    }

    if (Number(travelRows[0].fan_id) !== fanId) {
      await connection.rollback();
      return {
        status: 403,
        body: { updated: false, safeMessage: '다른 여행자의 일정은 수정할 수 없습니다.', errorCode: 'FORBIDDEN' },
      };
    }

    const uniquePlaceIds = Array.from(new Set(normalizedStops.map((s) => s.placeId)));
    const placePlaceholders = uniquePlaceIds.map(() => '?').join(',');
    const [existingPlaces] = await connection.query<RowDataPacket[]>(
      `SELECT place_id FROM baseballtrip.place WHERE place_id IN (${placePlaceholders});`,
      uniquePlaceIds,
    );
    if (existingPlaces.length !== uniquePlaceIds.length) {
      await connection.rollback();
      return {
        status: 400,
        body: { updated: false, safeMessage: '존재하지 않는 관광시설이 포함되어 있습니다.', errorCode: 'PLACE_NOT_FOUND' },
      };
    }

    await connection.query<ResultSetHeader>(
      'UPDATE baseballtrip.travel SET travel_name = ?, start_date = ?, end_date = ?, game_cancel = ? WHERE travel_id = ? AND fan_id = ?;',
      [travelName, startDate, endDate, gameCancel, travelId, fanId],
    );

    await connection.query<ResultSetHeader>(
      'DELETE FROM baseballtrip.travel_plan WHERE travel_id = ?;',
      [travelId],
    );

    for (const stop of normalizedStops) {
      await connection.query<ResultSetHeader>(
        'INSERT INTO baseballtrip.travel_plan (travel_id, place_id, visit_date, visit_time, memo) VALUES (?, ?, ?, NULL, ?);',
        [travelId, stop.placeId, stop.visitDate, stop.memo],
      );
    }

    await connection.commit();
    return {
      status: 200,
      body: {
        updated: true,
        travel_id: travelId,
        updated_plan_count: normalizedStops.length,
        message: `저장된 여행 일정(${normalizedStops.length}개 시설)이 수정되었습니다.`,
      },
    };
  } catch (err) {
    if (connection) {
      await connection.rollback().catch(() => {});
    }
    const classified = classifyTiDBError(err, [
      env.host,
      env.user,
      env.password,
      env.database,
    ]);
    return {
      status: 500,
      body: { updated: false, safeMessage: classified.safeMessage, errorCode: classified.errorCode },
    };
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}

export async function deleteTravelItinerary(
  fanId: number,
  travelId: number,
): Promise<{ status: number; body: DeleteTravelResponse }> {
  const env = getValidatedEnv();
  if (!env.ok) {
    return {
      status: 503,
      body: { deleted: false, safeMessage: env.safeMessage, errorCode: env.errorCode },
    };
  }

  if (!Number.isInteger(fanId) || fanId <= 0) {
    return {
      status: 401,
      body: { deleted: false, safeMessage: '세션 인증이 필요합니다.', errorCode: 'UNAUTHORIZED' },
    };
  }
  if (!Number.isInteger(travelId) || travelId <= 0) {
    return {
      status: 400,
      body: { deleted: false, safeMessage: '유효하지 않은 여행 일정 번호입니다.', errorCode: 'INVALID_TRAVEL_ID' },
    };
  }

  let connection: mysql.Connection | null = null;
  try {
    connection = await createTiDBConnection(env);
    await connection.beginTransaction();

    const [travelRows] = await connection.query<RowDataPacket[]>(
      'SELECT travel_id, fan_id FROM baseballtrip.travel WHERE travel_id = ? FOR UPDATE;',
      [travelId],
    );
    if (travelRows.length === 0) {
      await connection.rollback();
      return {
        status: 404,
        body: { deleted: false, safeMessage: '삭제할 여행 일정을 찾을 수 없습니다.', errorCode: 'NOT_FOUND' },
      };
    }

    if (Number(travelRows[0].fan_id) !== fanId) {
      await connection.rollback();
      return {
        status: 403,
        body: { deleted: false, safeMessage: '다른 여행자의 일정은 삭제할 수 없습니다.', errorCode: 'FORBIDDEN' },
      };
    }

    await connection.query<ResultSetHeader>(
      'DELETE FROM baseballtrip.travel_plan WHERE travel_id = ?;',
      [travelId],
    );

    await connection.query<ResultSetHeader>(
      'DELETE FROM baseballtrip.travel WHERE travel_id = ? AND fan_id = ?;',
      [travelId, fanId],
    );

    await connection.commit();
    return {
      status: 200,
      body: {
        deleted: true,
        travel_id: travelId,
        message: '선택한 여행 일정이 삭제되었습니다.',
      },
    };
  } catch (err) {
    if (connection) {
      await connection.rollback().catch(() => {});
    }
    const classified = classifyTiDBError(err, [
      env.host,
      env.user,
      env.password,
      env.database,
    ]);
    return {
      status: 500,
      body: { deleted: false, safeMessage: classified.safeMessage, errorCode: classified.errorCode },
    };
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}

export async function getSavedTravelsByFan(fanId: number): Promise<{
  connected: boolean;
  travels: SavedTravelSummary[];
  safeMessage?: string;
}> {
  const env = getValidatedEnv();
  if (!env.ok) {
    return { connected: false, travels: [], safeMessage: env.safeMessage };
  }

  if (!Number.isInteger(fanId) || fanId <= 0) {
    return { connected: true, travels: [] };
  }

  let connection: mysql.Connection | null = null;
  try {
    connection = await createTiDBConnection(env);

    const [tableRows] = await connection.query<RowDataPacket[]>(
      'SHOW TABLES IN baseballtrip;',
    );
    const tables = tableRows
      .map((r) => String(Object.values(r)[0] ?? ''))
      .filter((t) => t.length > 0);
    const typeMap = await loadTypeLookupMap(connection, tables);

    const [travelRows] = await connection.query<RowDataPacket[]>(
      `SELECT t.travel_id, t.fan_id, f.nickname AS fan_nickname, f.favorite_team,
              t.stadium_id, s.stadium_name, t.travel_name,
              t.start_date, t.end_date, t.game_cancel
       FROM baseballtrip.travel t
       JOIN baseballtrip.fan f ON t.fan_id = f.fan_id
       JOIN baseballtrip.stadium s ON t.stadium_id = s.stadium_id
       WHERE t.fan_id = ?
       ORDER BY t.travel_id DESC
       LIMIT 30;`,
      [fanId],
    );

    if (travelRows.length === 0) {
      return { connected: true, travels: [] };
    }

    const travelIds = travelRows.map((r) => Number(r.travel_id));
    const placeholders = travelIds.map(() => '?').join(',');

    const [planRows] = await connection.query<RowDataPacket[]>(
      `SELECT tp.plan_id, tp.travel_id, tp.place_id, p.place_name, p.address,
              p.type_id, p.distance, p.latitude, p.longitude, p.indoor,
              tp.visit_date, tp.visit_time, tp.memo
       FROM baseballtrip.travel_plan tp
       JOIN baseballtrip.place p ON tp.place_id = p.place_id
       WHERE tp.travel_id IN (${placeholders})
       ORDER BY tp.visit_date ASC, tp.plan_id ASC;`,
      travelIds,
    );

    const plansByTravel = new Map<number, SavedTravelPlanItem[]>();
    for (const pr of planRows) {
      const tid = Number(pr.travel_id);
      const typeId = Number(pr.type_id);
      const item: SavedTravelPlanItem = {
        plan_id: Number(pr.plan_id),
        travel_id: tid,
        place_id: Number(pr.place_id),
        place_name: String(pr.place_name ?? ''),
        address: String(pr.address ?? ''),
        type_id: typeId,
        type_label: typeMap[String(typeId)] || `유형 ${typeId}`,
        distance: Number(pr.distance ?? 0),
        latitude: Number(pr.latitude ?? 0),
        longitude: Number(pr.longitude ?? 0),
        indoor: String(pr.indoor ?? 'unknown').trim().toLowerCase(),
        visit_date: formatDateYmd(pr.visit_date),
        visit_time: pr.visit_time ? String(pr.visit_time) : null,
        memo: pr.memo ? String(pr.memo) : null,
      };
      const existing = plansByTravel.get(tid) ?? [];
      existing.push(item);
      plansByTravel.set(tid, existing);
    }

    const travels: SavedTravelSummary[] = travelRows.map((tr) => ({
      travel_id: Number(tr.travel_id),
      fan_id: Number(tr.fan_id),
      fan_nickname: String(tr.fan_nickname ?? ''),
      favorite_team: String(tr.favorite_team ?? ''),
      stadium_id: Number(tr.stadium_id),
      stadium_name: String(tr.stadium_name ?? ''),
      travel_name: String(tr.travel_name ?? ''),
      start_date: formatDateYmd(tr.start_date),
      end_date: formatDateYmd(tr.end_date),
      game_cancel: Boolean(tr.game_cancel),
      plans: plansByTravel.get(Number(tr.travel_id)) ?? [],
    }));

    return { connected: true, travels };
  } catch (err) {
    const classified = classifyTiDBError(err, [
      env.host,
      env.user,
      env.password,
      env.database,
    ]);
    return { connected: false, travels: [], safeMessage: classified.safeMessage };
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}

export async function getPlaceById(placeId: number): Promise<{
  connected: boolean;
  found: boolean;
  place: FacilityPlace | null;
  stadium: StadiumRecord | null;
  safeMessage?: string;
}> {
  const env = getValidatedEnv();
  if (!env.ok) {
    return {
      connected: false,
      found: false,
      place: null,
      stadium: null,
      safeMessage: env.safeMessage,
    };
  }

  let connection: mysql.Connection | null = null;
  try {
    connection = await createTiDBConnection(env);

    const [tableRows] = await connection.query<RowDataPacket[]>(
      'SHOW TABLES IN baseballtrip;',
    );
    const tables = tableRows
      .map((r) => String(Object.values(r)[0] ?? ''))
      .filter((t) => t.length > 0);
    const typeMap = await loadTypeLookupMap(connection, tables);

    const [placeRows] = await connection.query<RowDataPacket[]>(
      'SELECT place_id, stadium_id, type_id, place_name, address, distance, latitude, longitude, indoor FROM baseballtrip.place WHERE place_id = ? LIMIT 1;',
      [placeId],
    );

    if (placeRows.length === 0) {
      return {
        connected: true,
        found: false,
        place: null,
        stadium: null,
        safeMessage: '해당 관광시설을 찾을 수 없습니다.',
      };
    }

    const r = placeRows[0];
    const tid = Number(r.type_id);
    const indoorVal = String(r.indoor ?? 'unknown').trim().toLowerCase();
    const place: FacilityPlace = {
      place_id: Number(r.place_id),
      stadium_id: Number(r.stadium_id),
      type_id: tid,
      type_label: typeMap[String(tid)] || `유형 ${tid}`,
      place_name: String(r.place_name ?? ''),
      address: String(r.address ?? ''),
      distance: Number(r.distance ?? 0),
      latitude: Number(r.latitude ?? 0),
      longitude: Number(r.longitude ?? 0),
      indoor: indoorVal,
      is_indoor_priority: tid === 14 && indoorVal === 'indoor',
    };

    const [stadiumRows] = await connection.query<RowDataPacket[]>(
      'SELECT * FROM baseballtrip.stadium WHERE stadium_id = ? LIMIT 1;',
      [place.stadium_id],
    );

    let stadium: StadiumRecord | null = null;
    if (stadiumRows.length > 0) {
      stadium = {};
      for (const [k, v] of Object.entries(stadiumRows[0])) {
        stadium[k] = normalizeCellValue(v);
      }
    }

    return {
      connected: true,
      found: true,
      place,
      stadium,
    };
  } catch (err) {
    const classified = classifyTiDBError(err, [
      env.host,
      env.user,
      env.password,
      env.database,
    ]);
    return {
      connected: false,
      found: false,
      place: null,
      stadium: null,
      safeMessage: classified.safeMessage,
    };
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}
