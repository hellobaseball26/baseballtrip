import type { PlaceRecord, StadiumRecord } from '../types/tidb';

export interface KboTeamChoice {
  name: string;
  city: string;
  accentColor: string;
}

export const KBO_TEAM_OPTIONS: KboTeamChoice[] = [
  { name: 'KIA 타이거즈', city: '광주', accentColor: '#CE0E2D' },
  { name: '삼성 라이온즈', city: '대구', accentColor: '#074CA1' },
  { name: 'LG 트윈스', city: '서울', accentColor: '#C30452' },
  { name: '두산 베어스', city: '서울', accentColor: '#131230' },
  { name: 'KT 위즈', city: '수원', accentColor: '#101E38' },
  { name: 'SSG 랜더스', city: '인천', accentColor: '#CE0E2D' },
  { name: '롯데 자이언츠', city: '부산', accentColor: '#041E42' },
  { name: '한화 이글스', city: '대전', accentColor: '#E84A00' },
  { name: 'NC 다이노스', city: '창원', accentColor: '#1D467C' },
  { name: '키움 히어로즈', city: '서울', accentColor: '#570514' },
  { name: '응원 구단 없음', city: '자유 원정', accentColor: '#1749D1' },
];

export interface TeamVisualAccent {
  primary: string;
  secondary: string;
  softBg: string;
  shortCode: string;
}

export interface StadiumTravelProfile {
  tagline: string;
  atmosphereTitle: string;
  skyTop: string;
  skyBottom: string;
  accentLine: string;
}

const TEAM_COLOR_MAP: Record<number, TeamVisualAccent> = {
  1: {
    primary: '#1D467C',
    secondary: '#B48A3E',
    softBg: '#F1F5F9',
    shortCode: 'NC',
  },
  2: {
    primary: '#041E42',
    secondary: '#D00F31',
    softBg: '#F1F5F9',
    shortCode: 'LT',
  },
  3: {
    primary: '#074CA1',
    secondary: '#1749D1',
    softBg: '#EFF6FF',
    shortCode: 'SS',
  },
  4: {
    primary: '#E84A00',
    secondary: '#101E38',
    softBg: '#FFF7ED',
    shortCode: 'HH',
  },
  5: {
    primary: '#CE0E2D',
    secondary: '#101E38',
    softBg: '#FEF2F2',
    shortCode: 'KIA',
  },
};

const STADIUM_TRAVEL_PROFILES: Record<number, StadiumTravelProfile> = {
  1: {
    tagline: '바다 바람과 항구 산책길이 이어지는 여유로운 남해안 원정 여행',
    atmosphereTitle: '마산항의 바람과 야구 열기',
    skyTop: '#EFF6FF',
    skyBottom: '#DBEAFE',
    accentLine: '#1D467C',
  },
  2: {
    tagline: '뜨거운 사직의 응원 함성과 바닷바람, 로컬 미식이 어우러진 부산 여행',
    atmosphereTitle: '사직의 함성과 부산 골목 미식',
    skyTop: '#F1F5F9',
    skyBottom: '#E2E8F0',
    accentLine: '#041E42',
  },
  3: {
    tagline: '활기찬 도심 골목과 공원 산책로가 반겨주는 에너지 넘치는 대구 원정',
    atmosphereTitle: '탁 트인 대구 야경과 도심 산책',
    skyTop: '#EFF6FF',
    skyBottom: '#DBEAFE',
    accentLine: '#074CA1',
  },
  4: {
    tagline: '갑천 산책로와 유명 베이커리 골목이 가까운 편안한 대전 주말 여행',
    atmosphereTitle: '대전 도심 산책과 빵지순례',
    skyTop: '#FFF7ED',
    skyBottom: '#FFEDD5',
    accentLine: '#E84A00',
  },
  5: {
    tagline: '예술 거리와 깊은 남도 손맛을 함께 즐기는 감성적인 광주 원정길',
    atmosphereTitle: '예술의 거리와 남도의 미식',
    skyTop: '#FEF2F2',
    skyBottom: '#FEE2E2',
    accentLine: '#CE0E2D',
  },
};

export function getTeamAccent(stadiumId: number | null | undefined): TeamVisualAccent {
  if (stadiumId && TEAM_COLOR_MAP[stadiumId]) {
    return TEAM_COLOR_MAP[stadiumId];
  }
  return {
    primary: '#1749D1',
    secondary: '#EF4444',
    softBg: '#F1F5F9',
    shortCode: 'KBO',
  };
}

export function getStadiumTravelProfile(stadiumId: number): StadiumTravelProfile {
  return (
    STADIUM_TRAVEL_PROFILES[stadiumId] ?? {
      tagline: '야구 경기와 지역의 풍경을 함께 만나는 원정 여행',
      atmosphereTitle: '도시와 야구장을 잇는 원정 여행',
      skyTop: '#EFF6FF',
      skyBottom: '#DBEAFE',
      accentLine: '#1749D1',
    }
  );
}

export const PLACE_TYPE_LABELS: Record<string, string> = {
  '12': '관광지',
  '14': '문화시설',
  '15': '축제 · 공연 · 행사',
  '25': '여행코스',
  '28': '레포츠',
  '32': '숙박시설',
  '38': '쇼핑',
  '39': '음식점',
};

export const INDOOR_LABELS: Record<string, string> = {
  indoor: '실내',
  outdoor: '야외',
  unknown: '구분 없음',
};

export function formatDistanceMeters(metersRaw: unknown): string {
  const meters = Number(metersRaw);
  if (!Number.isFinite(meters) || meters < 0) {
    return '거리 정보 없음';
  }
  if (meters < 1000) {
    return `${Math.round(meters).toLocaleString('ko-KR')}m`;
  }
  return `${(meters / 1000).toFixed(1)}km`;
}

export function getPlaceTypeLabel(
  typeId: unknown,
  typeOptions?: Array<{ id: string; label: string }>,
): string {
  if (typeId === null || typeId === undefined) return '기타';
  const idStr = String(typeId);
  const found = typeOptions?.find((t) => t.id === idStr);
  if (found) return found.label;
  return PLACE_TYPE_LABELS[idStr] || `유형 ${idStr}`;
}

export function getIndoorLabel(indoor: unknown): string {
  if (indoor === null || indoor === undefined) return '구분 없음';
  const key = String(indoor).toLowerCase().trim();
  return INDOOR_LABELS[key] || String(indoor);
}

export function buildSafeMapSearchUrl(
  latRaw: unknown,
  lngRaw: unknown,
): string | null {
  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
}

export function haversineMeters(
  lat1Raw: unknown,
  lng1Raw: unknown,
  lat2Raw: unknown,
  lng2Raw: unknown,
): number | null {
  const lat1 = Number(lat1Raw);
  const lng1 = Number(lng1Raw);
  const lat2 = Number(lat2Raw);
  const lng2 = Number(lng2Raw);
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return null;
  }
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

export function extractStadiumLabel(stadium: StadiumRecord | null): {
  city: string;
  name: string;
  team: string;
  address: string;
} {
  return {
    city: String(stadium?.city ?? ''),
    name: String(stadium?.stadium_name ?? ''),
    team: String(stadium?.team ?? ''),
    address: String(stadium?.address ?? ''),
  };
}

export function getPlaceId(place: PlaceRecord): string {
  return String(place.place_id ?? place.id ?? place.place_name ?? '');
}
