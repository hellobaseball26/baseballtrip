import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  CourseThemeId,
  DbTestResponse,
  FacilityPlace,
  FanRecord,
  RecommendationsResponse,
  RecommendedCourseOption,
  RecommendedCourseStep,
  RegisterTravelerResponse,
  SavedTravelSummary,
  StadiumRecord,
  TravelerSessionResponse,
  TripType,
} from '../types/tidb';

const SESSION_STORAGE_KEY = 'yaguttara_trip_state_v4';

function getTodayYmd(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function addDaysYmd(ymd: string, days: number): string {
  const dt = new Date(`${ymd}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return ymd;
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

interface PersistedTripState {
  selectedStadiumId: number | null;
  tripType: TripType;
  gameCancel: boolean;
  maxDistance: number;
  originalMaxDistance: number;
  startDate: string;
  endDate: string;
  travelName: string;
  activeCourseId: CourseThemeId;
  courseSteps: RecommendedCourseStep[];
  loadedSignature: string | null;
  recData: RecommendationsResponse | null;
  editingTravelId: number | null;
}

function loadInitialPersistedState(): PersistedTripState {
  const today = getTodayYmd();
  const defaults: PersistedTripState = {
    selectedStadiumId: null,
    tripType: 'day_trip',
    gameCancel: false,
    maxDistance: 3000,
    originalMaxDistance: 3000,
    startDate: today,
    endDate: today,
    travelName: '',
    activeCourseId: 'nearest',
    courseSteps: [],
    loadedSignature: null,
    recData: null,
    editingTravelId: null,
  };

  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedTripState>;
    return {
      ...defaults,
      ...parsed,
    };
  } catch {
    return defaults;
  }
}

interface TripContextValue {
  dbData: DbTestResponse | null;
  dbLoading: boolean;
  dbFetchError: string | null;
  refreshDbTest: () => Promise<void>;
  stadiums: StadiumRecord[];
  stadiumPlaceCounts: Record<string, number>;
  selectedStadium: StadiumRecord | null;

  traveler: FanRecord | null;
  travelerLoading: boolean;
  refreshTravelerSession: () => Promise<void>;
  registerTraveler: (
    nickname: string,
    favoriteTeam: string,
    replaceExisting?: boolean,
  ) => Promise<RegisterTravelerResponse>;
  clearTravelerSession: () => Promise<void>;

  selectedStadiumId: number | null;
  setSelectedStadiumId: (id: number) => void;
  tripType: TripType;
  setTripType: (type: TripType) => void;
  gameCancel: boolean;
  setGameCancel: (canceled: boolean) => void;
  maxDistance: number;
  originalMaxDistance: number;
  setMaxDistance: (meters: number) => void;
  startDate: string;
  setStartDate: (date: string) => void;
  endDate: string;
  setEndDate: (date: string) => void;
  travelName: string;
  setTravelName: (name: string) => void;

  recData: RecommendationsResponse | null;
  recLoading: boolean;
  currentSignature: string;
  loadRecommendations: (forceReset?: boolean) => Promise<void>;
  expandRadiusWithConsent: (expandedMeters: number) => Promise<void>;

  availableCourses: RecommendedCourseOption[];
  activeCourseId: CourseThemeId;
  activeCourse: RecommendedCourseOption | null;
  selectCourseTheme: (courseId: CourseThemeId) => void;

  courseSteps: RecommendedCourseStep[];
  hasPlaceInCourse: (placeId: number) => boolean;
  addPlaceToCourse: (place: FacilityPlace, day?: 1 | 2) => void;
  removePlaceFromCourse: (placeId: number) => void;
  removeCourseStep: (stepKey: string) => void;
  moveCourseStep: (index: number, direction: -1 | 1) => void;
  changeCourseStepDay: (stepKey: string, day: 1 | 2) => void;
  changeCourseStepMemo: (stepKey: string, memo: string) => void;
  resetCourseToRecommended: () => void;

  editingTravelId: number | null;
  startEditingTravel: (travel: SavedTravelSummary) => void;
  cancelEditingTravel: () => void;

  savedTravels: SavedTravelSummary[];
  travelsLoading: boolean;
  refreshSavedTravels: () => Promise<void>;
}

const TripContext = createContext<TripContextValue | null>(null);

export function TripProvider({ children }: { children: ReactNode }) {
  const [persisted, setPersisted] = useState<PersistedTripState>(
    loadInitialPersistedState,
  );

  const [dbData, setDbData] = useState<DbTestResponse | null>(null);
  const [dbLoading, setDbLoading] = useState<boolean>(true);
  const [dbFetchError, setDbFetchError] = useState<string | null>(null);

  const [traveler, setTraveler] = useState<FanRecord | null>(null);
  const [travelerLoading, setTravelerLoading] = useState<boolean>(true);

  const [recLoading, setRecLoading] = useState<boolean>(false);
  const [savedTravels, setSavedTravels] = useState<SavedTravelSummary[]>([]);
  const [travelsLoading, setTravelsLoading] = useState<boolean>(false);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify(persisted),
      );
    } catch {
      // Ignore quota issues
    }
  }, [persisted]);

  const refreshDbTest = useCallback(async () => {
    setDbLoading(true);
    setDbFetchError(null);
    try {
      const response = await fetch('/api/db-test', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const payload = (await response.json()) as DbTestResponse;
      setDbData(payload);
    } catch {
      setDbData(null);
      setDbFetchError(
        '서버 연결 테스트 API(/api/db-test)에 연결하지 못했습니다.',
      );
    } finally {
      setDbLoading(false);
    }
  }, []);

  const refreshTravelerSession = useCallback(async () => {
    setTravelerLoading(true);
    try {
      const response = await fetch('/api/session/me', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const payload = (await response.json()) as TravelerSessionResponse;
      if (payload.authenticated && payload.traveler) {
        setTraveler(payload.traveler);
      } else {
        setTraveler(null);
      }
    } catch {
      setTraveler(null);
    } finally {
      setTravelerLoading(false);
    }
  }, []);

  const refreshSavedTravels = useCallback(async () => {
    setTravelsLoading(true);
    try {
      const response = await fetch('/api/travels', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const payload = (await response.json()) as {
        connected: boolean;
        authenticated?: boolean;
        travels?: SavedTravelSummary[];
      };
      if (payload.connected && Array.isArray(payload.travels)) {
        setSavedTravels(payload.travels);
      } else {
        setSavedTravels([]);
      }
    } catch {
      // Non-fatal
    } finally {
      setTravelsLoading(false);
    }
  }, []);

  const registerTraveler = useCallback(
    async (
      nickname: string,
      favoriteTeam: string,
      replaceExisting = false,
    ): Promise<RegisterTravelerResponse> => {
      const response = await fetch('/api/session/register', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          nickname,
          favorite_team: favoriteTeam,
          replaceExisting,
        }),
      });
      const payload = (await response.json()) as RegisterTravelerResponse;
      if (payload.registered && payload.traveler) {
        setTraveler(payload.traveler);
        if (replaceExisting) {
          setPersisted((prev) => ({
            ...prev,
            editingTravelId: null,
          }));
        }
        await refreshSavedTravels();
      }
      return payload;
    },
    [refreshSavedTravels],
  );

  const clearTravelerSession = useCallback(async () => {
    try {
      await fetch('/api/session/clear', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
    } finally {
      setTraveler(null);
      setSavedTravels([]);
      setPersisted((prev) => ({
        ...prev,
        editingTravelId: null,
      }));
    }
  }, []);

  useEffect(() => {
    void refreshDbTest();
    void refreshTravelerSession();
  }, [refreshDbTest, refreshTravelerSession]);

  useEffect(() => {
    if (dbData?.connected && traveler) {
      void refreshSavedTravels();
    } else if (!travelerLoading && !traveler) {
      setSavedTravels([]);
    }
  }, [dbData?.connected, traveler, travelerLoading, refreshSavedTravels]);

  const stadiums = dbData?.connected ? dbData.stadiums : [];
  const stadiumPlaceCounts = dbData?.connected ? dbData.stadiumPlaceCounts : {};

  const selectedStadium = useMemo(() => {
    if (persisted.selectedStadiumId === null) return null;
    return (
      stadiums.find(
        (s) => Number(s.stadium_id) === persisted.selectedStadiumId,
      ) ?? null
    );
  }, [stadiums, persisted.selectedStadiumId]);

  const currentSignature = `${persisted.selectedStadiumId ?? 'none'}:${persisted.tripType}:${persisted.gameCancel}:${persisted.maxDistance}:${persisted.originalMaxDistance}`;

  const fetchRecommendationsInternal = useCallback(
    async (opts: {
      stadiumId: number;
      tripType: TripType;
      gameCancel: boolean;
      maxDistance: number;
      originalMaxDistance: number;
    }) => {
      const sig = `${opts.stadiumId}:${opts.tripType}:${opts.gameCancel}:${opts.maxDistance}:${opts.originalMaxDistance}`;
      setRecLoading(true);
      try {
        const qs = new URLSearchParams({
          stadiumId: String(opts.stadiumId),
          tripType: opts.tripType,
          gameCancel: opts.gameCancel ? '1' : '0',
          maxDistance: String(opts.maxDistance),
          originalMaxDistance: String(opts.originalMaxDistance),
        });
        const response = await fetch(`/api/recommendations?${qs.toString()}`, {
          cache: 'no-store',
        });
        const payload = (await response.json()) as RecommendationsResponse;

        if (payload.connected) {
          const stadiumName = String(payload.stadium.stadium_name ?? '야구장');
          const tripLabel =
            opts.tripType === 'overnight' ? '1박 2일' : '당일치기';
          const weatherLabel = opts.gameCancel ? '우천 대체' : '직관';
          const firstCourse = payload.courses[0];

          setPersisted((prev) => ({
            ...prev,
            maxDistance: opts.maxDistance,
            originalMaxDistance: opts.originalMaxDistance,
            recData: payload,
            loadedSignature: sig,
            activeCourseId: firstCourse ? firstCourse.courseId : 'nearest',
            courseSteps: firstCourse ? firstCourse.steps : [],
            travelName: `${stadiumName} ${tripLabel} ${weatherLabel} 여행`,
            editingTravelId: null,
          }));
        } else {
          setPersisted((prev) => ({
            ...prev,
            recData: payload,
          }));
        }
      } catch {
        setPersisted((prev) => ({
          ...prev,
          recData: {
            connected: false,
            errorCategory: 'NETWORK_ERROR',
            errorCode: 'FETCH_ERROR',
            safeMessage: '추천 여행 정보를 불러오는 중 네트워크 오류가 발생했습니다.',
            detailHint: '잠시 후 다시 시도해 주세요.',
          },
        }));
      } finally {
        setRecLoading(false);
      }
    },
    [],
  );

  const loadRecommendations = useCallback(
    async (forceReset = false) => {
      if (persisted.selectedStadiumId === null) return;
      if (
        !forceReset &&
        persisted.loadedSignature === currentSignature &&
        persisted.recData?.connected
      ) {
        return;
      }

      await fetchRecommendationsInternal({
        stadiumId: persisted.selectedStadiumId,
        tripType: persisted.tripType,
        gameCancel: persisted.gameCancel,
        maxDistance: persisted.maxDistance,
        originalMaxDistance: persisted.originalMaxDistance,
      });
    },
    [
      persisted.selectedStadiumId,
      persisted.tripType,
      persisted.gameCancel,
      persisted.maxDistance,
      persisted.originalMaxDistance,
      persisted.loadedSignature,
      persisted.recData,
      currentSignature,
      fetchRecommendationsInternal,
    ],
  );

  const expandRadiusWithConsent = useCallback(
    async (expandedMeters: number) => {
      if (persisted.selectedStadiumId === null) return;
      await fetchRecommendationsInternal({
        stadiumId: persisted.selectedStadiumId,
        tripType: persisted.tripType,
        gameCancel: persisted.gameCancel,
        maxDistance: expandedMeters,
        originalMaxDistance: persisted.originalMaxDistance,
      });
    },
    [
      persisted.selectedStadiumId,
      persisted.tripType,
      persisted.gameCancel,
      persisted.originalMaxDistance,
      fetchRecommendationsInternal,
    ],
  );

  const availableCourses = useMemo(
    () => (persisted.recData?.connected ? persisted.recData.courses : []),
    [persisted.recData],
  );

  const activeCourse = useMemo(() => {
    if (availableCourses.length === 0) return null;
    return (
      availableCourses.find((c) => c.courseId === persisted.activeCourseId) ??
      availableCourses[0]
    );
  }, [availableCourses, persisted.activeCourseId]);

  const selectCourseTheme = useCallback((courseId: CourseThemeId) => {
    setPersisted((prev) => {
      if (!prev.recData || !prev.recData.connected) return prev;
      const found = prev.recData.courses.find((c) => c.courseId === courseId);
      if (!found) return prev;
      const stadiumName = String(prev.recData.stadium.stadium_name ?? '야구장');
      return {
        ...prev,
        activeCourseId: found.courseId,
        courseSteps: found.steps,
        travelName: `${stadiumName} ${found.title}`,
        editingTravelId: null,
      };
    });
  }, []);

  const setSelectedStadiumId = useCallback((id: number) => {
    setPersisted((prev) => ({
      ...prev,
      selectedStadiumId: id,
      editingTravelId: null,
    }));
  }, []);

  const setTripType = useCallback((type: TripType) => {
    setPersisted((prev) => ({
      ...prev,
      tripType: type,
      endDate:
        type === 'overnight' ? addDaysYmd(prev.startDate, 1) : prev.startDate,
    }));
  }, []);

  const setGameCancel = useCallback((canceled: boolean) => {
    setPersisted((prev) => ({ ...prev, gameCancel: canceled }));
  }, []);

  const setMaxDistance = useCallback((meters: number) => {
    setPersisted((prev) => ({
      ...prev,
      maxDistance: meters,
      originalMaxDistance: meters,
    }));
  }, []);

  const setStartDate = useCallback((date: string) => {
    setPersisted((prev) => ({
      ...prev,
      startDate: date,
      endDate: prev.tripType === 'overnight' ? addDaysYmd(date, 1) : date,
    }));
  }, []);

  const setEndDate = useCallback((date: string) => {
    setPersisted((prev) => ({ ...prev, endDate: date }));
  }, []);

  const setTravelName = useCallback((name: string) => {
    setPersisted((prev) => ({ ...prev, travelName: name }));
  }, []);

  const hasPlaceInCourse = useCallback(
    (placeId: number) =>
      persisted.courseSteps.some(
        (s) => s.kind === 'place' && s.place?.place_id === placeId,
      ),
    [persisted.courseSteps],
  );

  const addPlaceToCourse = useCallback(
    (place: FacilityPlace, day: 1 | 2 = 1) => {
      setPersisted((prev) => {
        if (
          prev.courseSteps.some(
            (s) => s.kind === 'place' && s.place?.place_id === place.place_id,
          )
        ) {
          return prev;
        }
        const assignedDay: 1 | 2 = prev.tripType === 'day_trip' ? 1 : day;
        const newStep: RecommendedCourseStep = {
          stepKey: `place-${place.place_id}-${Date.now()}`,
          day: assignedDay,
          roleLabel: place.is_indoor_priority
            ? '실내 문화시설'
            : place.type_label,
          memo: `${place.type_label} 방문`,
          kind: 'place',
          place,
          distanceFromPrevMeters: null,
          exceedsOriginalRadius: Boolean(place.exceeds_original_radius),
        };
        return {
          ...prev,
          courseSteps: [...prev.courseSteps, newStep],
        };
      });
    },
    [],
  );

  const removePlaceFromCourse = useCallback((placeId: number) => {
    setPersisted((prev) => ({
      ...prev,
      courseSteps: prev.courseSteps.filter(
        (s) => !(s.kind === 'place' && s.place?.place_id === placeId),
      ),
    }));
  }, []);

  const removeCourseStep = useCallback((stepKey: string) => {
    setPersisted((prev) => ({
      ...prev,
      courseSteps: prev.courseSteps.filter((s) => s.stepKey !== stepKey),
    }));
  }, []);

  const moveCourseStep = useCallback((index: number, direction: -1 | 1) => {
    setPersisted((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.courseSteps.length) return prev;
      const next = [...prev.courseSteps];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, courseSteps: next };
    });
  }, []);

  const changeCourseStepDay = useCallback((stepKey: string, day: 1 | 2) => {
    setPersisted((prev) => ({
      ...prev,
      courseSteps: prev.courseSteps.map((s) =>
        s.stepKey === stepKey ? { ...s, day } : s,
      ),
    }));
  }, []);

  const changeCourseStepMemo = useCallback((stepKey: string, memo: string) => {
    setPersisted((prev) => ({
      ...prev,
      courseSteps: prev.courseSteps.map((s) =>
        s.stepKey === stepKey ? { ...s, memo } : s,
      ),
    }));
  }, []);

  const resetCourseToRecommended = useCallback(() => {
    setPersisted((prev) => {
      if (prev.recData && prev.recData.connected) {
        const found =
          prev.recData.courses.find(
            (c) => c.courseId === prev.activeCourseId,
          ) ?? prev.recData.courses[0];
        return {
          ...prev,
          courseSteps: found ? found.steps : [],
          editingTravelId: null,
        };
      }
      return prev;
    });
  }, []);

  const startEditingTravel = useCallback((travel: SavedTravelSummary) => {
    const isOvernight = travel.end_date > travel.start_date;
    const mappedSteps: RecommendedCourseStep[] = travel.plans.map((p, idx) => {
      const dayNum: 1 | 2 =
        isOvernight && p.visit_date > travel.start_date ? 2 : 1;
      const facility: FacilityPlace = {
        place_id: p.place_id,
        stadium_id: travel.stadium_id,
        type_id: p.type_id,
        type_label: p.type_label,
        place_name: p.place_name,
        address: p.address,
        distance: p.distance,
        latitude: p.latitude,
        longitude: p.longitude,
        indoor: p.indoor,
        is_indoor_priority: p.type_id === 14 && p.indoor === 'indoor',
      };
      return {
        stepKey: `edit-${travel.travel_id}-${p.plan_id}-${idx}`,
        day: dayNum,
        roleLabel: p.type_label,
        memo: p.memo ?? `${p.type_label} 방문`,
        kind: 'place',
        place: facility,
        distanceFromPrevMeters: null,
      };
    });

    setPersisted((prev) => ({
      ...prev,
      selectedStadiumId: travel.stadium_id,
      tripType: isOvernight ? 'overnight' : 'day_trip',
      gameCancel: travel.game_cancel,
      startDate: travel.start_date,
      endDate: travel.end_date,
      travelName: travel.travel_name,
      courseSteps: mappedSteps,
      editingTravelId: travel.travel_id,
    }));
  }, []);

  const cancelEditingTravel = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      editingTravelId: null,
    }));
  }, []);

  const value: TripContextValue = {
    dbData,
    dbLoading,
    dbFetchError,
    refreshDbTest,
    stadiums,
    stadiumPlaceCounts,
    selectedStadium,

    traveler,
    travelerLoading,
    refreshTravelerSession,
    registerTraveler,
    clearTravelerSession,

    selectedStadiumId: persisted.selectedStadiumId,
    setSelectedStadiumId,
    tripType: persisted.tripType,
    setTripType,
    gameCancel: persisted.gameCancel,
    setGameCancel,
    maxDistance: persisted.maxDistance,
    originalMaxDistance: persisted.originalMaxDistance,
    setMaxDistance,
    startDate: persisted.startDate,
    setStartDate,
    endDate: persisted.endDate,
    setEndDate,
    travelName: persisted.travelName,
    setTravelName,

    recData: persisted.recData,
    recLoading,
    currentSignature,
    loadRecommendations,
    expandRadiusWithConsent,

    availableCourses,
    activeCourseId: persisted.activeCourseId,
    activeCourse,
    selectCourseTheme,

    courseSteps: persisted.courseSteps,
    hasPlaceInCourse,
    addPlaceToCourse,
    removePlaceFromCourse,
    removeCourseStep,
    moveCourseStep,
    changeCourseStepDay,
    changeCourseStepMemo,
    resetCourseToRecommended,

    editingTravelId: persisted.editingTravelId,
    startEditingTravel,
    cancelEditingTravel,

    savedTravels,
    travelsLoading,
    refreshSavedTravels,
  };

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTrip(): TripContextValue {
  const ctx = useContext(TripContext);
  if (!ctx) {
    throw new Error('useTrip must be used within TripProvider');
  }
  return ctx;
}
