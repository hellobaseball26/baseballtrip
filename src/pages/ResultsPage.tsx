import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { StepProgress } from '../components/StepProgress';
import { useTrip } from '../context/TripContext';
import type { FacilityPlace } from '../types/tidb';
import {
  formatDistanceMeters,
  getIndoorLabel,
  getTeamAccent,
  haversineMeters,
} from '../utils/stadiumHelpers';

export function ResultsPage() {
  const {
    selectedStadiumId,
    selectedStadium,
    tripType,
    gameCancel,
    maxDistance,
    originalMaxDistance,
    recData,
    recLoading,
    loadRecommendations,
    expandRadiusWithConsent,
    availableCourses,
    activeCourse,
    selectCourseTheme,
    courseSteps,
    hasPlaceInCourse,
    addPlaceToCourse,
    removeCourseStep,
    moveCourseStep,
    changeCourseStepDay,
    changeCourseStepMemo,
    resetCourseToRecommended,
  } = useTrip();

  const [selectedCategoryFilter, setSelectedCategoryFilter] =
    useState<string>('all');
  const [showAddPicker, setShowAddPicker] = useState(false);

  useEffect(() => {
    if (selectedStadiumId !== null) {
      void loadRecommendations(false);
    }
  }, [selectedStadiumId, loadRecommendations]);

  const computedCourse = useMemo(() => {
    if (!recData || !recData.connected) {
      return { stepsWithDist: [], totalMeters: 0 };
    }
    const stadiumLat = Number(recData.stadium.latitude);
    const stadiumLng = Number(recData.stadium.longitude);

    let prevLat = stadiumLat;
    let prevLng = stadiumLng;
    let totalMeters = 0;

    const stepsWithDist = courseSteps.map((step, idx) => {
      let targetLat = stadiumLat;
      let targetLng = stadiumLng;

      if (step.kind === 'place' && step.place) {
        targetLat = step.place.latitude;
        targetLng = step.place.longitude;
      }

      const dist =
        idx === 0 && step.kind === 'place' && step.place
          ? step.place.distance
          : Math.round(
              haversineMeters(prevLat, prevLng, targetLat, targetLng) ?? 0,
            );

      totalMeters += dist;
      prevLat = targetLat;
      prevLng = targetLng;

      return {
        ...step,
        computedLegMeters: dist,
        globalIndex: idx,
      };
    });

    return { stepsWithDist, totalMeters: Math.round(totalMeters) };
  }, [courseSteps, recData]);

  const allFacilities: FacilityPlace[] = useMemo(() => {
    if (!recData || !recData.connected) return [];
    return recData.groups.flatMap((g) => g.places);
  }, [recData]);

  if (selectedStadiumId === null) {
    return (
      <div className="bg-[#FFFFFF]">
        <StepProgress currentStep={4} />
        <section className="mx-auto max-w-3xl px-6 py-20 text-center">
          <h1
            className="text-2xl font-extrabold text-[#101E38]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            선택된 여행 조건이 없습니다
          </h1>
          <p className="mt-3 text-sm text-[#475569]">
            먼저 방문할 야구장과 여행 조건을 선택해 주세요.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-md bg-[#1749D1] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>구장 선택으로 이동</span>
          </Link>
        </section>
      </div>
    );
  }

  const teamAccent = getTeamAccent(selectedStadiumId);
  const placeStopCount = courseSteps.filter((s) => s.kind === 'place').length;
  const visibleGroups =
    recData && recData.connected
      ? selectedCategoryFilter === 'all'
        ? recData.groups
        : recData.groups.filter((g) => g.typeId === selectedCategoryFilter)
      : [];

  const daysToRender: Array<1 | 2> =
    tripType === 'overnight' ? [1, 2] : [1];

  return (
    <div className="bg-[#FFFFFF]">
      <StepProgress currentStep={4} />

      {/* Team-Accented Travel Summary Header */}
      <section
        className="border-b border-[#E2E8F0] bg-white"
        style={{ borderTopWidth: '4px', borderTopColor: teamAccent.primary }}
      >
        <div className="mx-auto max-w-6xl px-6 py-9 lg:px-10">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold text-[#475569]">
                <span style={{ color: teamAccent.primary }}>
                  {String(selectedStadium?.city ?? '')} ·{' '}
                  {String(selectedStadium?.team ?? '')}
                </span>
                <span className="mx-2 text-[#CBD5E1]">·</span>
                <span className="text-[#101E38]">
                  {String(selectedStadium?.stadium_name ?? '')}
                </span>
                <span className="mx-2 text-[#CBD5E1]">·</span>
                <span>
                  {tripType === 'overnight' ? '숙박 (1박 2일)' : '당일치기'}
                </span>
                <span className="mx-2 text-[#CBD5E1]">·</span>
                <span
                  className={gameCancel ? 'text-[#EF4444]' : 'text-[#1749D1]'}
                >
                  {gameCancel ? '경기취소' : '정상 진행'}
                </span>
                <span className="mx-2 text-[#CBD5E1]">·</span>
                <span className="tabular-nums">
                  반경 {(maxDistance / 1000).toFixed(0)}km
                </span>
              </p>

              <h1
                className="mt-2.5 text-3xl font-extrabold tracking-tight text-[#101E38] lg:text-4xl"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {String(selectedStadium?.city ?? '')} 원정 여행 추천
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/conditions"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#475569] hover:border-[#1749D1] hover:text-[#1749D1]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>조건 변경</span>
              </Link>
              <Link
                to="/my-trip"
                className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#1749D1] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#123BA8]"
              >
                <span>일정 확정 및 저장 ({placeStopCount})</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Light Travel Summary Strip (Facility Counts Shown Only After Selecting Conditions) */}
          {recData && recData.connected && (
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-[#F1F5F9] px-5 py-3.5 text-xs text-[#475569]">
              <span className="font-semibold text-[#101E38] tabular-nums">
                반경 내 조회 시설 총{' '}
                <strong className="text-[#1749D1]">
                  {recData.totalMatchedCount}곳
                </strong>
              </span>
              {recData.groups.map((g) => (
                <span key={g.typeId} className="tabular-nums">
                  {g.label}{' '}
                  <strong className="font-semibold text-[#101E38]">
                    {g.places.length}곳
                  </strong>
                </span>
              ))}
            </div>
          )}

          <p className="mt-4 text-xs text-[#64748B]">
            안내되는 모든 동선과 거리는 위도·경도 기반{' '}
            <strong className="font-semibold text-[#101E38]">
              직선거리 기반 추천 동선
            </strong>
            이며 실제 도로 이동거리 및 소요시간과 다를 수 있습니다.
          </p>
        </div>
      </section>

      {recLoading && !recData?.connected ? (
        <section className="mx-auto max-w-6xl px-6 py-16 lg:px-10">
          <div className="space-y-4">
            <div className="h-7 w-64 rounded bg-[#F1F5F9]" />
            <div className="h-44 w-full rounded bg-[#F1F5F9]" />
          </div>
        </section>
      ) : recData && !recData.connected ? (
        <section className="mx-auto max-w-6xl px-6 py-12 lg:px-10">
          <div role="alert" className="rounded-lg bg-[#FEF2F2] p-6">
            <p className="text-sm font-bold text-[#EF4444]">
              {recData.safeMessage}
            </p>
            <p className="mt-1 text-xs text-[#475569]">{recData.detailHint}</p>
          </div>
        </section>
      ) : (
        recData &&
        recData.connected && (
          <>
            {/* Consent-Based Radius Expansion Bar */}
            {(recData.expansionSuggestion.needed ||
              recData.isExpandedRadius) && (
              <section className="bg-[#EFF6FF]">
                <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-6 py-4 md:flex-row md:items-center lg:px-10">
                  <div className="text-xs leading-relaxed">
                    {recData.isExpandedRadius ? (
                      <>
                        <p className="font-bold text-[#1749D1]">
                          반경 {(recData.maxDistance / 1000).toFixed(0)}km로
                          확대 조회 중 (기존 선택:{' '}
                          {(recData.originalMaxDistance / 1000).toFixed(0)}km)
                        </p>
                        <p className="mt-0.5 text-[#475569]">
                          기존 {(recData.originalMaxDistance / 1000).toFixed(0)}
                          km 범위를 초과한 시설에는{' '}
                          <span className="font-semibold text-[#EF4444]">
                            기존 반경 초과
                          </span>{' '}
                          표시가 함께 나타납니다.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-bold text-[#101E38]">
                          현재 반경 {(recData.maxDistance / 1000).toFixed(0)}km
                          안내
                        </p>
                        <p className="mt-0.5 text-[#475569]">
                          {recData.expansionSuggestion.reasons.join(' ')} 원하시면
                          아래 버튼으로 검색 반경을 확대할 수 있습니다.
                        </p>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {recData.expansionSuggestion.suggestedDistances.map(
                      (distMeters) => (
                        <button
                          key={distMeters}
                          type="button"
                          disabled={recLoading}
                          onClick={() =>
                            void expandRadiusWithConsent(distMeters)
                          }
                          className="min-h-9 rounded-md bg-[#1749D1] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#123BA8] disabled:opacity-50"
                        >
                          {(distMeters / 1000).toFixed(0)}km로 확대 추천받기
                        </button>
                      ),
                    )}
                    {recData.isExpandedRadius && (
                      <button
                        type="button"
                        disabled={recLoading}
                        onClick={() =>
                          void expandRadiusWithConsent(originalMaxDistance)
                        }
                        className="min-h-9 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#101E38] whitespace-nowrap hover:border-[#1749D1]"
                      >
                        기존 {(originalMaxDistance / 1000).toFixed(0)}km로
                        돌아가기
                      </button>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* 1. PRIMARY SECTION: Multi-Course Switcher + Vertical Timeline */}
            <section
              aria-label="추천 여행 코스"
              className="mx-auto max-w-6xl px-6 py-12 lg:px-10 lg:py-14"
            >
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <h2
                    className="text-2xl font-extrabold tracking-tight text-[#101E38] lg:text-3xl"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    추천 여행 코스
                  </h2>
                  <p className="mt-1.5 text-sm text-[#475569]">
                    직전 방문지와의 직선거리를 고려해 구성 가능한 코스만
                    제안합니다.
                  </p>
                </div>

                {availableCourses.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setShowAddPicker((prev) => !prev)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-md border border-[#1749D1] px-3.5 py-1.5 font-semibold text-[#1749D1] hover:bg-[#EFF6FF]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {showAddPicker ? '추가 창 닫기' : '관광시설 추가'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={resetCourseToRecommended}
                      className="inline-flex min-h-9 items-center gap-1 rounded-md bg-[#F1F5F9] px-3.5 py-1.5 font-semibold text-[#475569] hover:text-[#101E38]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>코스 초기화</span>
                    </button>
                  </div>
                )}
              </div>

              {recData.notices.length > 0 && (
                <p className="mt-3 text-xs font-medium text-[#475569]">
                  {recData.notices.join(' ')}
                </p>
              )}

              {/* Empty state when 0 facilities exist in chosen radius */}
              {availableCourses.length === 0 ? (
                <div className="mt-8 rounded-lg bg-[#F1F5F9] p-10 text-center">
                  <h3 className="text-lg font-extrabold text-[#101E38]">
                    선택하신 반경 {(maxDistance / 1000).toFixed(0)}km 내에 조회
                    가능한 관광시설이 없습니다
                  </h3>
                  <p className="mt-2 text-sm text-[#475569]">
                    이용자의 동의 없이 검색 범위를 자동으로 넓히지 않았습니다.
                    원하시면 더 넓은 반경으로 확대해 추천을 받아보세요.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    {recData.expansionSuggestion.suggestedDistances.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => void expandRadiusWithConsent(d)}
                        className="min-h-10 rounded-md bg-[#1749D1] px-5 py-2 text-xs font-semibold text-white hover:bg-[#123BA8]"
                      >
                        {(d / 1000).toFixed(0)}km 반경으로 확대 추천
                      </button>
                    ))}
                    <Link
                      to="/conditions"
                      className="inline-flex min-h-10 items-center rounded-md bg-white px-5 py-2 text-xs font-semibold text-[#101E38]"
                    >
                      여행 조건 다시 선택
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  {/* Course Type Selector Tabs (Only feasible courses shown) */}
                  <div
                    role="tablist"
                    aria-label="추천 코스 유형 선택"
                    className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
                  >
                    {availableCourses.map((course) => {
                      const isActive =
                        activeCourse?.courseId === course.courseId;
                      return (
                        <button
                          key={course.courseId}
                          role="tab"
                          type="button"
                          aria-selected={isActive}
                          onClick={() => selectCourseTheme(course.courseId)}
                          className={`rounded-lg p-4 text-left transition-colors ${
                            isActive
                              ? 'bg-[#1749D1] text-white'
                              : 'bg-[#F1F5F9] text-[#101E38] hover:bg-[#E2E8F0]/75'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span
                              className={`font-semibold ${
                                isActive ? 'text-[#DBEAFE]' : 'text-[#1749D1]'
                              }`}
                            >
                              {course.focusTag}
                            </span>
                            <span
                              className={`tabular-nums ${
                                isActive ? 'text-[#DBEAFE]' : 'text-[#64748B]'
                              }`}
                            >
                              {course.placeCount}곳
                            </span>
                          </div>
                          <p className="mt-1.5 text-base font-extrabold">
                            {course.title}
                          </p>
                          <p
                            className={`mt-1 text-xs tabular-nums ${
                              isActive ? 'text-[#DBEAFE]' : 'text-[#475569]'
                            }`}
                          >
                            직선 총{' '}
                            {formatDistanceMeters(
                              course.totalRouteStraightMeters,
                            )}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Facility Adder Drawer */}
                  {showAddPicker && (
                    <div className="mt-6 rounded-lg bg-[#F1F5F9] p-5">
                      <div className="flex items-center justify-between gap-3 pb-3">
                        <h3 className="text-sm font-bold text-[#101E38]">
                          주변 관광시설에서 현재 코스에 추가하기
                        </h3>
                        <button
                          type="button"
                          onClick={() => setShowAddPicker(false)}
                          className="text-xs font-semibold text-[#475569] hover:text-[#101E38]"
                        >
                          닫기
                        </button>
                      </div>
                      <div className="max-h-64 divide-y divide-[#E2E8F0] overflow-y-auto rounded-md bg-white px-4">
                        {allFacilities.map((f) => {
                          const inCourse = hasPlaceInCourse(f.place_id);
                          return (
                            <div
                              key={f.place_id}
                              className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                            >
                              <div className="min-w-0">
                                <p className="text-xs text-[#475569]">
                                  <span className="font-semibold text-[#1749D1]">
                                    {f.type_label}
                                  </span>
                                  <span className="mx-1.5">·</span>
                                  <span className="tabular-nums">
                                    구장 직선 {formatDistanceMeters(f.distance)}
                                  </span>
                                  {f.exceeds_original_radius && (
                                    <span className="ml-2 font-semibold text-[#EF4444]">
                                      · 기존{' '}
                                      {(originalMaxDistance / 1000).toFixed(0)}
                                      km 범위 초과
                                    </span>
                                  )}
                                </p>
                                <p className="text-sm font-bold text-[#101E38] truncate">
                                  {f.place_name}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {inCourse ? (
                                  <span className="text-xs font-semibold text-[#1749D1]">
                                    코스에 포함됨
                                  </span>
                                ) : tripType === 'overnight' ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => addPlaceToCourse(f, 1)}
                                      className="rounded border border-[#1749D1] bg-white px-2.5 py-1 text-xs font-semibold text-[#1749D1] hover:bg-[#EFF6FF]"
                                    >
                                      1일차 추가
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => addPlaceToCourse(f, 2)}
                                      className="rounded border border-[#1749D1] bg-white px-2.5 py-1 text-xs font-semibold text-[#1749D1] hover:bg-[#EFF6FF]"
                                    >
                                      2일차 추가
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addPlaceToCourse(f, 1)}
                                    className="rounded bg-[#1749D1] px-3 py-1 text-xs font-semibold text-white"
                                  >
                                    추가
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Active Course Itinerary Sheet */}
                  {activeCourse && (
                    <div className="mt-7 rounded-lg bg-[#F8FAFC] p-6 sm:p-8">
                      <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-6 sm:flex-row sm:items-center">
                        <div>
                          <p className="text-xs font-semibold text-[#1749D1]">
                            {activeCourse.focusTag}
                          </p>
                          <h3
                            className="mt-1 text-2xl font-extrabold text-[#101E38]"
                            style={{ fontFamily: 'var(--font-display)' }}
                          >
                            <Link
                              to={`/courses/${activeCourse.courseId}`}
                              className="hover:text-[#1749D1] hover:underline hover:underline-offset-4"
                            >
                              {activeCourse.title}
                            </Link>
                          </h3>
                          <p className="mt-1 text-xs text-[#475569]">
                            {activeCourse.subtitle}
                          </p>
                          {activeCourse.omittedCategories.length > 0 && (
                            <p className="mt-2 text-xs text-[#475569]">
                              반경 내 데이터 없음으로 생략된 유형:{' '}
                              <strong className="font-semibold text-[#101E38]">
                                {activeCourse.omittedCategories.join(', ')}
                              </strong>
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-4 shrink-0">
                          <div className="text-right">
                            <span className="block text-xs text-[#64748B]">
                              총 직선 이동
                            </span>
                            <span className="text-base font-extrabold text-[#101E38] tabular-nums">
                              {formatDistanceMeters(computedCourse.totalMeters)}
                            </span>
                          </div>
                          <Link
                            to={`/courses/${activeCourse.courseId}`}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[#1749D1] bg-white px-4 py-2 text-xs font-semibold text-[#1749D1] whitespace-nowrap hover:bg-[#EFF6FF]"
                          >
                            <span>코스 상세 보기</span>
                            <ArrowRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </Link>
                        </div>
                      </div>

                      {/* Vertical Timeline */}
                      <div className="pt-6">
                        {computedCourse.stepsWithDist.length === 0 ? (
                          <p className="py-8 text-center text-sm text-[#475569]">
                            현재 일정이 비어 있습니다. ‘관광시설 추가’ 또는 아래
                            주변 시설 목록에서 추가해 주세요.
                          </p>
                        ) : (
                          <div className="space-y-10">
                            {daysToRender.map((dayNum) => {
                              const dayItems =
                                computedCourse.stepsWithDist.filter(
                                  (s) => s.day === dayNum,
                                );
                              if (dayItems.length === 0) {
                                return (
                                  <div key={dayNum}>
                                    <h4 className="text-base font-extrabold text-[#101E38]">
                                      {dayNum}일차
                                    </h4>
                                    <p className="mt-2 text-xs text-[#475569]">
                                      이 일차에 배정된 일정이 없습니다.
                                    </p>
                                  </div>
                                );
                              }

                              return (
                                <div key={dayNum}>
                                  <div className="flex items-baseline justify-between pb-3">
                                    <h4 className="text-lg font-extrabold text-[#101E38]">
                                      {dayNum}일차 추천 동선
                                    </h4>
                                    <span className="text-xs font-medium text-[#64748B] tabular-nums">
                                      {dayItems.length}개 구간
                                    </span>
                                  </div>

                                  <ol className="relative mt-2 ml-3 border-l border-[#CBD5E1] pl-7 space-y-5">
                                    {dayItems.map((step) => {
                                      const orderNum = step.globalIndex + 1;

                                      if (step.kind === 'game') {
                                        return (
                                          <li
                                            key={step.stepKey}
                                            className="relative"
                                          >
                                            <span
                                              aria-hidden="true"
                                              className="absolute -left-[37px] top-1 flex h-5 w-5 items-center justify-center rounded bg-[#1749D1] text-[10px] font-bold text-white tabular-nums"
                                            >
                                              {orderNum}
                                            </span>

                                            <div className="rounded-lg bg-[#EFF6FF] p-5">
                                              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                                <div>
                                                  <p className="text-xs font-semibold text-[#1749D1]">
                                                    야구 경기 관람
                                                    {step.computedLegMeters >
                                                      0 && (
                                                      <span className="ml-2 font-medium text-[#475569] tabular-nums">
                                                        · 직전 장소에서 직선{' '}
                                                        {formatDistanceMeters(
                                                          step.computedLegMeters,
                                                        )}
                                                      </span>
                                                    )}
                                                  </p>
                                                  <h5 className="mt-1 text-lg font-extrabold text-[#101E38]">
                                                    {String(
                                                      recData.stadium
                                                        .stadium_name,
                                                    )}
                                                  </h5>
                                                  <p className="mt-0.5 text-xs text-[#475569]">
                                                    {String(
                                                      recData.stadium.address ??
                                                        '',
                                                    )}
                                                  </p>
                                                </div>

                                                <div className="flex items-center gap-1 shrink-0">
                                                  <button
                                                    type="button"
                                                    disabled={
                                                      step.globalIndex === 0
                                                    }
                                                    onClick={() =>
                                                      moveCourseStep(
                                                        step.globalIndex,
                                                        -1,
                                                      )
                                                    }
                                                    aria-label="순서 위로 이동"
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded bg-white text-[#101E38] disabled:opacity-35"
                                                  >
                                                    <ArrowUp
                                                      className="h-3.5 w-3.5"
                                                      aria-hidden="true"
                                                    />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    disabled={
                                                      step.globalIndex ===
                                                      computedCourse
                                                        .stepsWithDist.length -
                                                        1
                                                    }
                                                    onClick={() =>
                                                      moveCourseStep(
                                                        step.globalIndex,
                                                        1,
                                                      )
                                                    }
                                                    aria-label="순서 아래로 이동"
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded bg-white text-[#101E38] disabled:opacity-35"
                                                  >
                                                    <ArrowDown
                                                      className="h-3.5 w-3.5"
                                                      aria-hidden="true"
                                                    />
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          </li>
                                        );
                                      }

                                      const place = step.place!;
                                      const exceeds = Boolean(
                                        step.exceedsOriginalRadius ||
                                          place.exceeds_original_radius,
                                      );

                                      return (
                                        <li
                                          key={step.stepKey}
                                          className="relative"
                                        >
                                          <span
                                            aria-hidden="true"
                                            className={`absolute -left-[37px] top-1 flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold tabular-nums ${
                                              exceeds
                                                ? 'bg-[#EF4444] text-white'
                                                : place.is_indoor_priority
                                                  ? 'bg-[#1749D1] text-white'
                                                  : 'bg-[#101E38] text-white'
                                            }`}
                                          >
                                            {orderNum}
                                          </span>

                                          <div className="flex flex-col justify-between gap-4 rounded-lg bg-white p-5 lg:flex-row lg:items-start">
                                            <div className="min-w-0 flex-1">
                                              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475569]">
                                                <span className="font-semibold text-[#1749D1]">
                                                  {place.type_label}
                                                </span>
                                                <span className="text-[#CBD5E1]">
                                                  ·
                                                </span>
                                                <span className="font-medium text-[#101E38]">
                                                  {step.roleLabel}
                                                </span>
                                                <span className="text-[#CBD5E1]">
                                                  ·
                                                </span>
                                                <span className="font-medium text-[#101E38] tabular-nums">
                                                  {step.globalIndex === 0
                                                    ? `구장에서 직선 ${formatDistanceMeters(step.computedLegMeters)}`
                                                    : `직전 시설에서 직선 ${formatDistanceMeters(step.computedLegMeters)}`}
                                                </span>
                                                <span className="text-[#CBD5E1]">
                                                  ·
                                                </span>
                                                <span className="tabular-nums">
                                                  구장 기준{' '}
                                                  {formatDistanceMeters(
                                                    place.distance,
                                                  )}
                                                </span>
                                                {place.indoor === 'indoor' && (
                                                  <>
                                                    <span className="text-[#CBD5E1]">
                                                      ·
                                                    </span>
                                                    <span className="font-semibold text-[#1749D1]">
                                                      실내 시설
                                                    </span>
                                                  </>
                                                )}
                                                {exceeds && (
                                                  <>
                                                    <span className="text-[#CBD5E1]">
                                                      ·
                                                    </span>
                                                    <span className="font-semibold text-[#EF4444]">
                                                      기존{' '}
                                                      {(
                                                        originalMaxDistance /
                                                        1000
                                                      ).toFixed(0)}
                                                      km 범위 초과
                                                    </span>
                                                  </>
                                                )}
                                              </p>

                                              <h5 className="mt-1.5 text-lg font-extrabold text-[#101E38]">
                                                <Link
                                                  to={`/places/${place.place_id}`}
                                                  className="hover:text-[#1749D1] hover:underline hover:underline-offset-4"
                                                >
                                                  {place.place_name}
                                                </Link>
                                              </h5>

                                              <p className="mt-1 text-xs text-[#475569]">
                                                {place.address}
                                              </p>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 lg:w-[370px] lg:justify-end">
                                              {tripType === 'overnight' && (
                                                <select
                                                  value={step.day}
                                                  onChange={(e) =>
                                                    changeCourseStepDay(
                                                      step.stepKey,
                                                      Number(e.target.value) ===
                                                        2
                                                        ? 2
                                                        : 1,
                                                    )
                                                  }
                                                  aria-label="일차 변경"
                                                  className="min-h-9 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#101E38]"
                                                >
                                                  <option value={1}>
                                                    1일차
                                                  </option>
                                                  <option value={2}>
                                                    2일차
                                                  </option>
                                                </select>
                                              )}

                                              <input
                                                type="text"
                                                value={step.memo}
                                                onChange={(e) =>
                                                  changeCourseStepMemo(
                                                    step.stepKey,
                                                    e.target.value,
                                                  )
                                                }
                                                placeholder="방문 메모"
                                                aria-label={`${place.place_name} 메모`}
                                                className="min-h-9 flex-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs text-[#101E38] focus:border-[#1749D1] focus:bg-white focus:outline-none"
                                              />

                                              <button
                                                type="button"
                                                disabled={
                                                  step.globalIndex === 0
                                                }
                                                onClick={() =>
                                                  moveCourseStep(
                                                    step.globalIndex,
                                                    -1,
                                                  )
                                                }
                                                aria-label="순서 위로"
                                                className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#E2E8F0] bg-white text-[#475569] hover:text-[#1749D1] disabled:opacity-35"
                                              >
                                                <ArrowUp
                                                  className="h-3.5 w-3.5"
                                                  aria-hidden="true"
                                                />
                                              </button>
                                              <button
                                                type="button"
                                                disabled={
                                                  step.globalIndex ===
                                                  computedCourse.stepsWithDist
                                                    .length -
                                                    1
                                                }
                                                onClick={() =>
                                                  moveCourseStep(
                                                    step.globalIndex,
                                                    1,
                                                  )
                                                }
                                                aria-label="순서 아래로"
                                                className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#E2E8F0] bg-white text-[#475569] hover:text-[#1749D1] disabled:opacity-35"
                                              >
                                                <ArrowDown
                                                  className="h-3.5 w-3.5"
                                                  aria-hidden="true"
                                                />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  removeCourseStep(step.stepKey)
                                                }
                                                aria-label="일정에서 삭제"
                                                className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#FECACA] bg-white text-[#EF4444] hover:bg-[#FEF2F2]"
                                              >
                                                <Trash2
                                                  className="h-3.5 w-3.5"
                                                  aria-hidden="true"
                                                />
                                              </button>
                                            </div>
                                          </div>
                                        </li>
                                      );
                                    })}
                                  </ol>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="mt-8 flex justify-end">
                    <Link
                      to="/my-trip"
                      className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#1749D1] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123BA8]"
                    >
                      <span>나의 여행에서 일정 확정 및 저장하기</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </>
              )}
            </section>

            {/* 2. SECONDARY SECTION: 주변 관광시설 (유형별 야구장 가까운 순 정렬) */}
            <section
              aria-label="주변 관광시설 목록"
              className="bg-[#F1F5F9]/75 py-14 lg:py-16"
            >
              <div className="mx-auto max-w-6xl px-6 lg:px-10">
                <div className="flex flex-col justify-between gap-4 pb-6 md:flex-row md:items-end">
                  <div>
                    <h2
                      className="text-2xl font-extrabold tracking-tight text-[#101E38] lg:text-3xl"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      유형별 주변 관광시설
                    </h2>
                    <p className="mt-1.5 text-sm text-[#475569]">
                      야구장 기준 직선거리 가까운 순으로 정렬된 실제 등록
                      시설입니다.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryFilter('all')}
                      className={`min-h-9 rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                        selectedCategoryFilter === 'all'
                          ? 'bg-[#1749D1] text-white'
                          : 'bg-white text-[#475569] hover:text-[#101E38]'
                      }`}
                    >
                      전체 ({recData.totalMatchedCount})
                    </button>
                    {recData.groups.map((g) => (
                      <button
                        key={g.typeId}
                        type="button"
                        onClick={() => setSelectedCategoryFilter(g.typeId)}
                        className={`min-h-9 rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap tabular-nums ${
                          selectedCategoryFilter === g.typeId
                            ? 'bg-[#1749D1] text-white'
                            : 'bg-white text-[#475569] hover:text-[#101E38]'
                        }`}
                      >
                        {g.label} ({g.places.length})
                      </button>
                    ))}
                  </div>
                </div>

                {tripType === 'day_trip' && (
                  <p className="mb-4 text-xs font-medium text-[#475569]">
                    당일치기 여행 선택으로 숙박시설은 목록에서 제외되었습니다.
                  </p>
                )}

                <div className="mt-4 space-y-10">
                  {visibleGroups.map((group) => (
                    <div key={group.typeId}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
                        <h3 className="text-xl font-extrabold text-[#101E38]">
                          {group.label}
                          <span className="ml-2.5 text-xs font-semibold text-[#1749D1] tabular-nums">
                            {group.places.length}곳
                          </span>
                        </h3>
                        {gameCancel && group.typeId === '14' && (
                          <span className="text-xs font-semibold text-[#EF4444]">
                            경기취소 시 실내(indoor) 문화시설을 우선 표시합니다
                          </span>
                        )}
                      </div>

                      {group.places.length === 0 ? (
                        <p className="rounded-lg bg-white px-6 py-6 text-sm text-[#475569]">
                          선택하신 반경 내에 등록된 {group.label} 데이터가
                          없습니다.
                        </p>
                      ) : (
                        <ul className="divide-y divide-[#E2E8F0] rounded-lg bg-white">
                          {group.places.map((place) => {
                            const inCourse = hasPlaceInCourse(place.place_id);
                            const showIndoor =
                              place.indoor === 'indoor' ||
                              place.indoor === 'outdoor';

                            return (
                              <li
                                key={place.place_id}
                                className="flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                                    <Link
                                      to={`/places/${place.place_id}`}
                                      className="text-base font-bold text-[#101E38] hover:text-[#1749D1] hover:underline hover:underline-offset-4"
                                    >
                                      {place.place_name}
                                    </Link>
                                    <span className="text-xs font-semibold text-[#1749D1] tabular-nums">
                                      직선 {formatDistanceMeters(place.distance)}
                                    </span>
                                    {showIndoor && (
                                      <span
                                        className={`text-xs ${
                                          place.is_indoor_priority
                                            ? 'font-semibold text-[#EF4444]'
                                            : 'text-[#475569]'
                                        }`}
                                      >
                                        · {getIndoorLabel(place.indoor)}
                                        {place.is_indoor_priority
                                          ? ' (우선 추천)'
                                          : ''}
                                      </span>
                                    )}
                                    {place.exceeds_original_radius && (
                                      <span className="text-xs font-semibold text-[#EF4444]">
                                        · 기존{' '}
                                        {(originalMaxDistance / 1000).toFixed(
                                          0,
                                        )}
                                        km 범위 초과
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-1 text-xs text-[#475569]">
                                    {place.address}
                                  </p>
                                </div>

                                <div className="flex items-center gap-3 shrink-0">
                                  <Link
                                    to={`/places/${place.place_id}`}
                                    className="text-xs font-semibold text-[#475569] underline underline-offset-4 hover:text-[#1749D1]"
                                  >
                                    상세 보기
                                  </Link>
                                  <button
                                    type="button"
                                    disabled={inCourse}
                                    onClick={() => addPlaceToCourse(place, 1)}
                                    className={`min-h-9 rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                                      inCourse
                                        ? 'bg-[#F1F5F9] text-[#64748B] cursor-default'
                                        : 'border border-[#1749D1] text-[#1749D1] hover:bg-[#1749D1] hover:text-white'
                                    }`}
                                  >
                                    {inCourse ? '일정에 포함됨' : '코스에 추가'}
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
}
