import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useTrip } from '../context/TripContext';
import type {
  DeleteTravelResponse,
  FacilityPlace,
  PlacesQueryResponse,
  RecommendedCourseStep,
  SaveTravelResponse,
  SavedTravelSummary,
  UpdateTravelResponse,
} from '../types/tidb';
import {
  formatDistanceMeters,
  getPlaceTypeLabel,
  getTeamAccent,
} from '../utils/stadiumHelpers';

export function MyTripPage() {
  const {
    traveler,
    travelerLoading,
    selectedStadium,
    selectedStadiumId,
    tripType,
    gameCancel,
    setGameCancel,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    travelName,
    setTravelName,
    courseSteps,
    hasPlaceInCourse,
    addPlaceToCourse,
    moveCourseStep,
    removeCourseStep,
    changeCourseStepDay,
    changeCourseStepMemo,
    editingTravelId,
    startEditingTravel,
    cancelEditingTravel,
    savedTravels,
    travelsLoading,
    refreshSavedTravels,
  } = useTrip();

  const [saving, setSaving] = useState(false);
  const [actionMessage, setActionMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [showAddPicker, setShowAddPicker] = useState(false);
  const [pickerPlaces, setPickerPlaces] = useState<FacilityPlace[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);

  useEffect(() => {
    if (!showAddPicker || selectedStadiumId === null) return;
    let cancelled = false;
    setPickerLoading(true);
    fetch(
      `/api/places?stadiumId=${selectedStadiumId}&maxDistance=5000&pageSize=36&sort=distance_asc`,
      { cache: 'no-store' },
    )
      .then((r) => r.json())
      .then((json: PlacesQueryResponse) => {
        if (cancelled || !json.connected) return;
        const mapped: FacilityPlace[] = json.places
          .filter((p) => (tripType === 'day_trip' ? Number(p.type_id) !== 32 : true))
          .map((p) => {
            const tid = Number(p.type_id);
            const indoorVal = String(p.indoor ?? 'unknown').trim().toLowerCase();
            return {
              place_id: Number(p.place_id),
              stadium_id: Number(p.stadium_id),
              type_id: tid,
              type_label: getPlaceTypeLabel(tid, json.typeOptions),
              place_name: String(p.place_name ?? ''),
              address: String(p.address ?? ''),
              distance: Number(p.distance ?? 0),
              latitude: Number(p.latitude ?? 0),
              longitude: Number(p.longitude ?? 0),
              indoor: indoorVal,
              is_indoor_priority: tid === 14 && indoorVal === 'indoor',
            };
          });
        setPickerPlaces(mapped);
      })
      .catch(() => {
        if (!cancelled) setPickerPlaces([]);
      })
      .finally(() => {
        if (!cancelled) setPickerLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [showAddPicker, selectedStadiumId, tripType]);

  const placeStops = courseSteps.filter(
    (s): s is RecommendedCourseStep & { place: FacilityPlace } =>
      s.kind === 'place' && s.place !== null,
  );

  const teamAccent = getTeamAccent(selectedStadiumId);

  const handleSaveOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!traveler || selectedStadiumId === null || placeStops.length === 0) {
      return;
    }

    setSaving(true);
    setActionMessage(null);

    const stopsPayload = placeStops.map((s) => ({
      place_id: s.place.place_id,
      day: s.day,
      visit_date:
        tripType === 'overnight' && s.day === 2 ? endDate : startDate,
      memo: s.memo,
    }));

    const resolvedName =
      travelName.trim() ||
      `${String(selectedStadium?.stadium_name ?? '원정')} 여행`;

    try {
      if (editingTravelId !== null) {
        const response = await fetch(`/api/travels/${editingTravelId}`, {
          method: 'PUT',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({
            travel_name: resolvedName,
            start_date: startDate,
            end_date: endDate,
            game_cancel: gameCancel,
            stops: stopsPayload,
          }),
        });
        const json = (await response.json()) as UpdateTravelResponse;
        if (json.updated) {
          setActionMessage({ ok: true, text: json.message });
          cancelEditingTravel();
          await refreshSavedTravels();
        } else {
          setActionMessage({ ok: false, text: json.safeMessage });
        }
      } else {
        const response = await fetch('/api/travels', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({
            stadium_id: selectedStadiumId,
            travel_name: resolvedName,
            start_date: startDate,
            end_date: endDate,
            game_cancel: gameCancel,
            stops: stopsPayload,
          }),
        });
        const json = (await response.json()) as SaveTravelResponse;
        if (json.saved) {
          setActionMessage({ ok: true, text: json.message });
          await refreshSavedTravels();
        } else {
          setActionMessage({ ok: false, text: json.safeMessage });
        }
      }
    } catch {
      setActionMessage({
        ok: false,
        text: '일정 저장 요청 중 네트워크 오류가 발생했습니다.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (travel: SavedTravelSummary) => {
    setActionMessage(null);
    setConfirmDeleteId(null);
    startEditingTravel(travel);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmDelete = async (travelId: number) => {
    setDeletingId(travelId);
    setActionMessage(null);

    try {
      const response = await fetch(`/api/travels/${travelId}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      const json = (await response.json()) as DeleteTravelResponse;
      if (json.deleted) {
        setConfirmDeleteId(null);
        if (editingTravelId === travelId) {
          cancelEditingTravel();
        }
        setActionMessage({ ok: true, text: json.message });
        await refreshSavedTravels();
      } else {
        setActionMessage({ ok: false, text: json.safeMessage });
      }
    } catch {
      setActionMessage({
        ok: false,
        text: '일정 삭제 중 네트워크 오류가 발생했습니다.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl bg-[#FFFFFF] px-6 py-12 lg:px-10 lg:py-16">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-[#1749D1]">
            {editingTravelId !== null
              ? '저장된 일정 수정 및 관리'
              : '최종 여행 일정 확인 및 저장'}
          </p>
          <h1
            className="mt-2 text-3xl font-extrabold tracking-tight text-[#101E38] lg:text-4xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            나의 여행 일정
          </h1>
        </div>

        <Link
          to={selectedStadiumId !== null ? '/results' : '/'}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#1749D1]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {selectedStadiumId !== null
              ? '추천 결과 페이지로 돌아가기'
              : '새 여행 시작하기'}
          </span>
        </Link>
      </div>

      {editingTravelId !== null && (
        <div className="mt-6 flex flex-col justify-between gap-3 rounded-lg bg-[#EFF6FF] px-5 py-4 sm:flex-row sm:items-center">
          <div className="text-sm">
            <p className="font-bold text-[#1749D1]">
              저장된 여행 일정을 수정하고 있습니다
            </p>
            <p className="mt-0.5 text-xs text-[#475569]">
              방문 시설 추가·삭제, 순서 변경, 메모 및 날짜 수정 후 ‘수정 사항
              저장하기’를 눌러 주세요.
            </p>
          </div>
          <button
            type="button"
            onClick={cancelEditingTravel}
            className="min-h-9 shrink-0 rounded border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#101E38] hover:border-[#1749D1]"
          >
            수정 취소
          </button>
        </div>
      )}

      {/* Section A: Current Draft / Active Editor + Save/Update to TiDB */}
      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-[#101E38]">
              방문 순서 ({placeStops.length}개 시설)
            </h2>
            {selectedStadiumId !== null && (
              <button
                type="button"
                onClick={() => setShowAddPicker((prev) => !prev)}
                className="inline-flex min-h-9 items-center gap-1 rounded border border-[#1749D1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1749D1] hover:bg-[#EFF6FF]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showAddPicker ? '추가 창 닫기' : '주변 시설 추가'}</span>
              </button>
            )}
          </div>

          {showAddPicker && selectedStadiumId !== null && (
            <div className="mt-4 rounded-lg bg-[#F1F5F9] p-4">
              <p className="text-xs font-semibold text-[#101E38]">
                {String(selectedStadium?.stadium_name ?? '야구장')} 반경 5km 내
                시설 추가
              </p>
              {pickerLoading ? (
                <p className="mt-3 text-xs text-[#475569]">
                  주변 시설을 불러오는 중입니다...
                </p>
              ) : (
                <div className="mt-3 max-h-56 divide-y divide-[#E2E8F0] overflow-y-auto rounded bg-white px-3">
                  {pickerPlaces.map((f) => {
                    const included = hasPlaceInCourse(f.place_id);
                    return (
                      <div
                        key={f.place_id}
                        className="flex items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#101E38] truncate">
                            {f.place_name}
                          </p>
                          <p className="text-[#475569]">
                            {f.type_label} · 직선{' '}
                            {formatDistanceMeters(f.distance)}
                          </p>
                        </div>
                        {included ? (
                          <span className="shrink-0 font-semibold text-[#1749D1]">
                            포함됨
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addPlaceToCourse(f, 1)}
                            className="shrink-0 rounded bg-[#1749D1] px-2.5 py-1 font-semibold text-white hover:bg-[#123BA8]"
                          >
                            추가
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {courseSteps.length === 0 ? (
            <div className="mt-5 rounded-lg bg-[#F1F5F9] px-6 py-12 text-center">
              <p className="text-sm text-[#475569]">
                아직 구성된 여행 일정이 없습니다.
              </p>
              <Link
                to="/"
                className="mt-4 inline-flex min-h-10 items-center rounded-md bg-[#1749D1] px-4 py-2 text-xs font-semibold text-white"
              >
                야구장 선택하고 추천 받기
              </Link>
            </div>
          ) : (
            <ol className="mt-5 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-white">
              {courseSteps.map((step, idx) => {
                if (step.kind === 'game') {
                  return (
                    <li
                      key={step.stepKey}
                      className="flex items-center justify-between gap-4 bg-[#EFF6FF] px-5 py-4"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#1749D1]">
                          <span className="mr-2 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          {step.day}일차 · 야구 경기 관람
                        </p>
                        <p className="mt-0.5 text-sm font-extrabold text-[#101E38]">
                          {String(selectedStadium?.stadium_name ?? '야구장')}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveCourseStep(idx, -1)}
                          aria-label="위로 이동"
                          className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#CBD5E1] bg-white text-[#101E38] disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === courseSteps.length - 1}
                          onClick={() => moveCourseStep(idx, 1)}
                          aria-label="아래로 이동"
                          className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#CBD5E1] bg-white text-[#101E38] disabled:opacity-35"
                        >
                          <ArrowDown
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </li>
                  );
                }

                const place = step.place!;
                return (
                  <li
                    key={step.stepKey}
                    className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#475569]">
                        <span className="mr-2 font-bold text-[#1749D1] tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="font-semibold text-[#101E38]">
                          {step.day}일차
                        </span>
                        <span className="mx-1.5">·</span>
                        <span>{place.type_label}</span>
                        <span className="mx-1.5">·</span>
                        <span className="tabular-nums">
                          직선 {formatDistanceMeters(place.distance)}
                        </span>
                      </p>
                      <Link
                        to={`/places/${place.place_id}`}
                        className="mt-1 block text-base font-extrabold text-[#101E38] hover:text-[#1749D1] hover:underline hover:underline-offset-4"
                      >
                        {place.place_name}
                      </Link>
                      <input
                        type="text"
                        value={step.memo}
                        onChange={(e) =>
                          changeCourseStepMemo(step.stepKey, e.target.value)
                        }
                        placeholder="일정 메모"
                        className="mt-2 w-full rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#101E38] focus:border-[#1749D1] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {tripType === 'overnight' && (
                        <select
                          value={step.day}
                          onChange={(e) =>
                            changeCourseStepDay(
                              step.stepKey,
                              Number(e.target.value) === 2 ? 2 : 1,
                            )
                          }
                          aria-label="일차 선택"
                          className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-xs font-medium text-[#101E38]"
                        >
                          <option value={1}>1일차</option>
                          <option value={2}>2일차</option>
                        </select>
                      )}
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveCourseStep(idx, -1)}
                        aria-label="위로 이동"
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#E2E8F0] bg-white text-[#475569] hover:text-[#1749D1] disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === courseSteps.length - 1}
                        onClick={() => moveCourseStep(idx, 1)}
                        aria-label="아래로 이동"
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#E2E8F0] bg-white text-[#475569] hover:text-[#1749D1] disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCourseStep(step.stepKey)}
                        aria-label="삭제"
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#FECACA] bg-white text-[#EF4444] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Save / Update Panel */}
        <aside className="lg:col-span-5">
          <form
            onSubmit={handleSaveOrUpdate}
            style={{ borderTopWidth: '4px', borderTopColor: teamAccent.primary }}
            className="rounded-lg bg-[#F1F5F9] p-6 space-y-5"
          >
            <div className="border-b border-[#CBD5E1] pb-4">
              <p className="text-xs font-semibold text-[#1749D1]">
                {editingTravelId !== null
                  ? '저장된 일정 수정'
                  : '일정 확정 및 저장'}
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-[#101E38]">
                {editingTravelId !== null
                  ? '일정 변경 내용 저장하기'
                  : '내 원정 여행 저장하기'}
              </h2>
            </div>

            {/* Session-Authenticated Traveler Info (Read-only from server session) */}
            <div>
              <p className="text-xs font-semibold text-[#101E38]">
                현재 여행자
              </p>
              {travelerLoading ? (
                <div className="mt-1.5 h-12 rounded bg-white" />
              ) : traveler ? (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded border border-[#CBD5E1] bg-white px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-sm">
                    <UserCheck
                      className="h-4 w-4 text-[#1749D1] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-bold text-[#101E38]">
                      {traveler.nickname}
                    </span>
                    <span className="text-xs text-[#475569]">
                      · {traveler.favorite_team}
                    </span>
                  </div>
                  <Link
                    to="/traveler"
                    className="text-xs font-semibold text-[#1749D1] hover:underline"
                  >
                    정보 확인
                  </Link>
                </div>
              ) : (
                <div className="mt-1.5 rounded border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs">
                  <p className="font-semibold text-[#EF4444]">
                    일정을 저장하려면 먼저 여행자 등록이 필요합니다.
                  </p>
                  <Link
                    to="/traveler"
                    className="mt-2 inline-flex min-h-9 items-center rounded bg-[#1749D1] px-3.5 py-1.5 font-semibold text-white hover:bg-[#123BA8]"
                  >
                    여행자 등록하기
                  </Link>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="travel-name-input"
                className="block text-xs font-semibold text-[#101E38]"
              >
                여행 이름
              </label>
              <input
                id="travel-name-input"
                type="text"
                required
                maxLength={100}
                value={travelName}
                onChange={(e) => setTravelName(e.target.value)}
                placeholder="예: 부산 원정 직관 여행"
                className="mt-1.5 min-h-10 w-full rounded border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#101E38] focus:border-[#1749D1] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="travel-start-date"
                  className="block text-xs font-semibold text-[#101E38]"
                >
                  시작일
                </label>
                <input
                  id="travel-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs text-[#101E38] tabular-nums focus:border-[#1749D1] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="travel-end-date"
                  className="block text-xs font-semibold text-[#101E38]"
                >
                  종료일
                </label>
                <input
                  id="travel-end-date"
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs text-[#101E38] tabular-nums focus:border-[#1749D1] focus:outline-none"
                />
              </div>
            </div>

            {editingTravelId !== null && (
              <div>
                <span className="block text-xs font-semibold text-[#101E38]">
                  경기 진행 여부
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGameCancel(false)}
                    className={`min-h-9 rounded border px-3 py-1.5 text-xs font-semibold ${
                      !gameCancel
                        ? 'border-[#1749D1] bg-[#EFF6FF] text-[#1749D1]'
                        : 'border-[#CBD5E1] bg-white text-[#475569]'
                    }`}
                  >
                    정상 진행
                  </button>
                  <button
                    type="button"
                    onClick={() => setGameCancel(true)}
                    className={`min-h-9 rounded border px-3 py-1.5 text-xs font-semibold ${
                      gameCancel
                        ? 'border-[#EF4444] bg-[#FEF2F2] text-[#EF4444]'
                        : 'border-[#CBD5E1] bg-white text-[#475569]'
                    }`}
                  >
                    경기취소 대체
                  </button>
                </div>
              </div>
            )}

            <div className="border-t border-[#CBD5E1] pt-3 text-xs text-[#475569] space-y-1">
              <p>
                구장:{' '}
                <strong className="text-[#101E38]">
                  {selectedStadium
                    ? String(selectedStadium.stadium_name)
                    : '미선택'}
                </strong>
              </p>
              <p>
                경기 상태:{' '}
                <strong
                  className={gameCancel ? 'text-[#EF4444]' : 'text-[#1749D1]'}
                >
                  {gameCancel ? '경기취소' : '정상 진행'}
                </strong>
              </p>
              <p className="tabular-nums">
                저장될 방문 시설:{' '}
                <strong className="text-[#101E38]">{placeStops.length}곳</strong>
              </p>
            </div>

            <button
              type="submit"
              disabled={
                saving ||
                !traveler ||
                selectedStadiumId === null ||
                placeStops.length === 0
              }
              className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-[#1749D1] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123BA8] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {saving
                ? '처리하는 중...'
                : editingTravelId !== null
                  ? '수정 사항 저장하기'
                  : '최종 여행 일정 저장하기'}
            </button>

            {actionMessage && (
              <div
                role="status"
                className={`rounded px-4 py-3 text-xs leading-relaxed ${
                  actionMessage.ok
                    ? 'bg-[#EFF6FF] text-[#101E38]'
                    : 'bg-[#FEF2F2] text-[#EF4444]'
                }`}
              >
                {actionMessage.ok ? (
                  <p className="flex items-start gap-2 font-semibold text-[#1749D1]">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{actionMessage.text}</span>
                  </p>
                ) : (
                  <p className="font-semibold">{actionMessage.text}</p>
                )}
              </div>
            )}
          </form>
        </aside>
      </div>

      {/* Section B: Session-Scoped Personal Saved Travels */}
      <section className="mt-16 border-t border-[#E2E8F0] pt-12">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#1749D1]">
              {traveler ? `${traveler.nickname} 님의 원정 기록` : '개인 여행 기록'}
            </p>
            <h2
              className="mt-1 text-2xl font-extrabold text-[#101E38]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              저장된 나의 원정 여행
            </h2>
          </div>

          {traveler && (
            <button
              type="button"
              onClick={() => void refreshSavedTravels()}
              disabled={travelsLoading}
              className="inline-flex min-h-9 items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#475569] hover:border-[#1749D1] hover:text-[#1749D1]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${travelsLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>새로고침</span>
            </button>
          )}
        </div>

        {!traveler ? (
          <div className="mt-6 rounded-lg bg-[#F1F5F9] px-6 py-10 text-center">
            <p className="text-sm text-[#475569]">
              여행자 등록을 완료하면 내가 저장한 원정 일정을 확인하고 수정하거나
              삭제할 수 있습니다.
            </p>
            <Link
              to="/traveler"
              className="mt-4 inline-flex min-h-10 items-center rounded-md bg-[#1749D1] px-5 py-2 text-xs font-semibold text-white hover:bg-[#123BA8]"
            >
              여행자 등록하러 가기
            </Link>
          </div>
        ) : savedTravels.length === 0 ? (
          <p className="mt-6 text-sm text-[#475569]">
            아직 저장한 여행 일정이 없습니다. 위에서 일정을 구성하고 저장해
            보세요.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            {savedTravels.map((tr) => {
              const cardAccent = getTeamAccent(tr.stadium_id);
              const isEditingThis = editingTravelId === tr.travel_id;
              const isConfirmingDelete = confirmDeleteId === tr.travel_id;

              return (
                <article
                  key={tr.travel_id}
                  style={{
                    borderTopWidth: '4px',
                    borderTopColor: cardAccent.primary,
                  }}
                  className={`rounded-lg border bg-white p-6 ${
                    isEditingThis
                      ? 'border-[#1749D1] ring-2 ring-[#1749D1]/20'
                      : 'border-[#E2E8F0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                    <div>
                      <p className="text-xs text-[#475569]">
                        <span className="font-semibold text-[#101E38]">
                          {tr.stadium_name}
                        </span>
                        <span className="mx-1.5">·</span>
                        <span>{tr.fan_nickname}</span>
                      </p>
                      <h3 className="mt-1 text-lg font-extrabold text-[#101E38]">
                        {tr.travel_name}
                      </h3>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-medium text-[#475569] tabular-nums">
                        {tr.start_date === tr.end_date
                          ? tr.start_date
                          : `${tr.start_date} ~ ${tr.end_date}`}
                      </p>
                      <p
                        className={`mt-1 font-semibold ${
                          tr.game_cancel ? 'text-[#EF4444]' : 'text-[#1749D1]'
                        }`}
                      >
                        {tr.game_cancel ? '경기취소 대체' : '정상 진행'}
                      </p>
                    </div>
                  </div>

                  <ol className="mt-4 divide-y divide-[#F1F5F9]">
                    {tr.plans.map((p, idx) => (
                      <li key={p.plan_id} className="py-2.5 text-xs">
                        <div className="flex items-baseline justify-between gap-2">
                          <Link
                            to={`/places/${p.place_id}`}
                            className="font-bold text-[#101E38] hover:text-[#1749D1] hover:underline"
                          >
                            <span className="mr-2 font-semibold text-[#1749D1] tabular-nums">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            {p.place_name}
                          </Link>
                          <span className="text-[#475569] tabular-nums shrink-0">
                            {p.visit_date} · {p.type_label}
                          </span>
                        </div>
                        {p.memo && (
                          <p className="mt-0.5 pl-6 text-[#475569]">{p.memo}</p>
                        )}
                      </li>
                    ))}
                  </ol>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4">
                    {isConfirmingDelete ? (
                      <div className="flex w-full items-center justify-between gap-2 rounded bg-[#FEF2F2] px-3 py-2 text-xs">
                        <span className="font-semibold text-[#EF4444]">
                          이 여행 일정을 삭제할까요?
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deletingId === tr.travel_id}
                            onClick={() => void handleConfirmDelete(tr.travel_id)}
                            className="rounded bg-[#EF4444] px-3 py-1 font-semibold text-white hover:bg-[#DC2626] disabled:opacity-50"
                          >
                            {deletingId === tr.travel_id
                              ? '삭제 중...'
                              : '삭제 확인'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 font-semibold text-[#475569]"
                          >
                            취소
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(tr)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded border border-[#1749D1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1749D1] hover:bg-[#EFF6FF]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isEditingThis ? '편집 중' : '일정 수정'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tr.travel_id)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded border border-[#FECACA] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#EF4444] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>일정 삭제</span>
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
