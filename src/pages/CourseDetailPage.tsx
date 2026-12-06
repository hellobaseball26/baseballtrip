import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { StepProgress } from '../components/StepProgress';
import { useTrip } from '../context/TripContext';
import type { CourseThemeId } from '../types/tidb';
import {
  formatDistanceMeters,
  getIndoorLabel,
  getTeamAccent,
} from '../utils/stadiumHelpers';

export function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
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
    availableCourses,
    activeCourseId,
    selectCourseTheme,
  } = useTrip();

  useEffect(() => {
    if (selectedStadiumId !== null && (!recData || !recData.connected)) {
      void loadRecommendations(false);
    }
  }, [selectedStadiumId, recData, loadRecommendations]);

  if (selectedStadiumId === null) {
    return (
      <div className="bg-[#FFFFFF]">
        <StepProgress currentStep={4} />
        <section className="mx-auto max-w-3xl px-6 py-20 text-center">
          <h1
            className="text-2xl font-extrabold text-[#101E38]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            선택된 야구장이 없습니다
          </h1>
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

  const course = availableCourses.find((c) => c.courseId === courseId) ?? null;
  const teamAccent = getTeamAccent(selectedStadiumId);

  if (recLoading && !course) {
    return (
      <div className="bg-[#FFFFFF]">
        <StepProgress currentStep={4} />
        <section className="mx-auto max-w-4xl px-6 py-16">
          <div className="h-8 w-64 rounded bg-[#F1F5F9]" />
          <div className="mt-6 h-56 w-full rounded bg-[#F1F5F9]" />
        </section>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="bg-[#FFFFFF]">
        <StepProgress currentStep={4} />
        <section className="mx-auto max-w-3xl px-6 py-20 text-center">
          <h1
            className="text-2xl font-extrabold text-[#101E38]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            해당 추천 코스를 찾을 수 없습니다
          </h1>
          <p className="mt-3 text-sm text-[#475569]">
            현재 선택한 여행 조건과 반경에서는 구성할 수 없거나 존재하지 않는
            코스입니다.
          </p>
          <Link
            to="/results"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-md bg-[#1749D1] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>추천 결과로 돌아가기</span>
          </Link>
        </section>
      </div>
    );
  }

  const isApplied = activeCourseId === course.courseId;

  const handleApplyAndGoMyTrip = () => {
    selectCourseTheme(course.courseId as CourseThemeId);
    navigate('/my-trip');
  };

  return (
    <div className="bg-[#FFFFFF]">
      <StepProgress currentStep={4} />

      <section className="mx-auto max-w-4xl px-6 py-12 lg:px-10 lg:py-16">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/results"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#1749D1]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>추천 결과 페이지로 돌아가기</span>
          </Link>

          <span className="text-xs font-semibold text-[#1749D1]">
            {course.focusTag}
          </span>
        </div>

        {/* Clean Travel Course Detail Sheet */}
        <article
          className="mt-6 overflow-hidden rounded-lg border border-[#E2E8F0] bg-white"
          style={{ borderTopWidth: '4px', borderTopColor: teamAccent.primary }}
        >
          <div className="p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="text-xs font-semibold text-[#475569]">
                  <span style={{ color: teamAccent.primary }}>
                    {String(selectedStadium?.city ?? '')}
                  </span>
                  <span className="mx-2 text-[#CBD5E1]">·</span>
                  <span>{String(selectedStadium?.stadium_name ?? '')}</span>
                  <span className="mx-2 text-[#CBD5E1]">·</span>
                  <span>
                    {tripType === 'overnight' ? '1박 2일' : '당일치기'}
                  </span>
                  <span className="mx-2 text-[#CBD5E1]">·</span>
                  <span
                    className={
                      gameCancel ? 'text-[#EF4444]' : 'text-[#1749D1]'
                    }
                  >
                    {gameCancel ? '경기취소 대체' : '경기 정상'}
                  </span>
                </p>
                <h1
                  className="mt-2 text-3xl font-extrabold tracking-tight text-[#101E38]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {course.title}
                </h1>
                <p className="mt-2 text-sm text-[#475569]">{course.subtitle}</p>
              </div>

              <div className="shrink-0 rounded-lg bg-[#F1F5F9] px-5 py-3 text-right">
                <p className="text-xs text-[#64748B]">총 직선 이동</p>
                <p className="mt-0.5 text-xl font-extrabold text-[#101E38] tabular-nums">
                  {formatDistanceMeters(course.totalRouteStraightMeters)}
                </p>
                <p className="text-xs text-[#475569] tabular-nums">
                  방문 시설 {course.placeCount}곳 · 반경{' '}
                  {(maxDistance / 1000).toFixed(0)}km
                </p>
              </div>
            </div>

            {course.omittedCategories.length > 0 && (
              <p className="mt-5 rounded-md bg-[#F1F5F9] px-4 py-2.5 text-xs text-[#475569]">
                현재 반경 내{' '}
                <strong className="font-semibold text-[#101E38]">
                  {course.omittedCategories.join(', ')}
                </strong>{' '}
                데이터가 없어 해당 유형을 생략하고 가용 시설만으로 구성했습니다.
              </p>
            )}

            <p className="mt-4 text-xs text-[#64748B]">
              본 동선은 데이터베이스의 위도·경도를 바탕으로 계산한{' '}
              <strong className="font-semibold text-[#101E38]">
                직선거리 기반 추천 동선
              </strong>
              이며, 실제 도로 이동거리 및 소요시간과 다를 수 있습니다.
            </p>
          </div>

          <div className="bg-[#F8FAFC] px-6 py-7 sm:px-8">
            <h2 className="text-sm font-bold text-[#101E38]">
              구간별 방문 순서 및 직선거리
            </h2>

            <ol className="relative mt-5 ml-3 border-l border-[#CBD5E1] pl-7 space-y-5">
              {course.steps.map((step, idx) => {
                const isGame = step.kind === 'game';
                const place = step.place;
                const exceeds = Boolean(
                  step.exceedsOriginalRadius || place?.exceeds_original_radius,
                );

                return (
                  <li key={step.stepKey} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[37px] top-1 flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold tabular-nums ${
                        isGame
                          ? 'bg-[#1749D1] text-white'
                          : exceeds
                            ? 'bg-[#EF4444] text-white'
                            : 'bg-[#101E38] text-white'
                      }`}
                    >
                      {idx + 1}
                    </span>

                    {isGame ? (
                      <div className="rounded-lg bg-[#EFF6FF] p-5">
                        <p className="text-xs font-semibold text-[#1749D1]">
                          {step.day}일차 · 야구 경기 관람
                          {step.distanceFromPrevMeters !== null &&
                            step.distanceFromPrevMeters > 0 && (
                              <span className="ml-2 font-medium text-[#475569] tabular-nums">
                                · 직전 장소에서 직선{' '}
                                {formatDistanceMeters(
                                  step.distanceFromPrevMeters,
                                )}
                              </span>
                            )}
                        </p>
                        <p className="mt-1 text-base font-extrabold text-[#101E38]">
                          {String(selectedStadium?.stadium_name ?? '')}
                        </p>
                        <p className="mt-0.5 text-xs text-[#475569]">
                          {String(selectedStadium?.address ?? '')}
                        </p>
                      </div>
                    ) : (
                      place && (
                        <div className="rounded-lg bg-white p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-[#475569]">
                              <span className="font-semibold text-[#1749D1]">
                                {step.day}일차
                              </span>
                              <span className="mx-1.5 text-[#CBD5E1]">·</span>
                              <span className="font-semibold text-[#101E38]">
                                {step.roleLabel}
                              </span>
                              <span className="mx-1.5 text-[#CBD5E1]">·</span>
                              <span>{place.type_label}</span>
                              {place.indoor === 'indoor' && (
                                <>
                                  <span className="mx-1.5 text-[#CBD5E1]">
                                    ·
                                  </span>
                                  <span className="font-semibold text-[#1749D1]">
                                    {getIndoorLabel(place.indoor)}
                                  </span>
                                </>
                              )}
                              {exceeds && (
                                <>
                                  <span className="mx-1.5 text-[#CBD5E1]">
                                    ·
                                  </span>
                                  <span className="font-semibold text-[#EF4444]">
                                    기존 {(originalMaxDistance / 1000).toFixed(0)}
                                    km 범위 초과
                                  </span>
                                </>
                              )}
                            </p>

                            <span className="text-xs font-semibold text-[#101E38] tabular-nums">
                              {idx === 0
                                ? `구장에서 직선 ${formatDistanceMeters(step.distanceFromPrevMeters ?? place.distance)}`
                                : `직전 장소에서 직선 ${formatDistanceMeters(step.distanceFromPrevMeters ?? place.distance)}`}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                            <div>
                              <Link
                                to={`/places/${place.place_id}`}
                                className="text-lg font-extrabold text-[#101E38] hover:text-[#1749D1] hover:underline hover:underline-offset-4"
                              >
                                {place.place_name}
                              </Link>
                              <p className="mt-0.5 text-xs text-[#475569]">
                                {place.address} · 구장 기준 직선{' '}
                                {formatDistanceMeters(place.distance)}
                              </p>
                            </div>

                            <Link
                              to={`/places/${place.place_id}`}
                              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#1749D1] hover:underline hover:underline-offset-4"
                            >
                              <span>시설 상세</span>
                              <ArrowRight
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </Link>
                          </div>
                        </div>
                      )
                    )}
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="flex flex-col justify-between gap-3 border-t border-[#E2E8F0] bg-white px-6 py-5 sm:flex-row sm:items-center sm:px-8">
            <Link
              to="/results"
              className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#1749D1]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>다른 코스 및 시설 더 보기</span>
            </Link>

            <button
              type="button"
              onClick={handleApplyAndGoMyTrip}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#1749D1] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123BA8]"
            >
              {isApplied && (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isApplied
                  ? '현재 적용된 코스 — 나의 여행에서 저장하기'
                  : '이 코스를 나의 여행으로 선택하고 저장하기'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </article>
      </section>
    </div>
  );
}
