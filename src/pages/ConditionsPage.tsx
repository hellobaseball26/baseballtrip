import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { StepProgress } from '../components/StepProgress';
import { useTrip } from '../context/TripContext';
import { getTeamAccent } from '../utils/stadiumHelpers';

const DISTANCE_OPTIONS = [
  {
    meters: 1000,
    label: '1km',
    title: '구장 바로 주변',
    desc: '야구장 도보권 중심. 가용 시설이 적은 경우 가능한 시설만 담아 간결하게 구성합니다.',
  },
  {
    meters: 3000,
    label: '3km',
    title: '인접 동네까지',
    desc: '구장 인근 상권의 맛집과 문화공간, 숙소까지 고르게 둘러보는 표준 반경입니다.',
  },
  {
    meters: 5000,
    label: '5km',
    title: '도시 주요 권역',
    desc: '도시의 대표 명소와 다양한 테마 코스를 여유롭게 담을 수 있습니다.',
  },
];

export function ConditionsPage() {
  const navigate = useNavigate();
  const {
    selectedStadium,
    selectedStadiumId,
    tripType,
    gameCancel,
    setGameCancel,
    maxDistance,
    setMaxDistance,
    startDate,
    setStartDate,
  } = useTrip();

  if (selectedStadiumId === null) {
    return (
      <div className="bg-[#FFFFFF]">
        <StepProgress currentStep={3} />
        <section className="mx-auto max-w-3xl px-6 py-20 text-center">
          <h1
            className="text-2xl font-extrabold text-[#101E38]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            방문할 야구장을 먼저 선택해 주세요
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

  const teamAccent = getTeamAccent(selectedStadiumId);

  const handleViewResults = () => {
    navigate('/results');
  };

  return (
    <div className="bg-[#FFFFFF]">
      <StepProgress currentStep={3} />

      <section className="mx-auto max-w-3xl px-6 py-12 lg:px-10 lg:py-16">
        <p className="text-xs font-semibold text-[#475569]">
          <span style={{ color: teamAccent.primary }}>
            {String(selectedStadium?.city ?? '')}
          </span>
          <span className="mx-2 text-[#CBD5E1]">·</span>
          <span className="text-[#101E38]">
            {String(selectedStadium?.stadium_name ?? '')}
          </span>
          <span className="mx-2 text-[#CBD5E1]">·</span>
          <span>
            {tripType === 'overnight' ? '숙박 여행 (1박 2일)' : '당일치기 여행'}
          </span>
        </p>

        <h1
          className="mt-3 text-3xl font-extrabold tracking-tight text-[#101E38] lg:text-4xl"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          경기 진행 여부와 이동 반경을 정해 주세요
        </h1>

        <div className="mt-12 space-y-12">
          {/* Question 1: Game Cancel */}
          <div>
            <h2 className="text-base font-bold text-[#101E38]">
              경기 진행 여부
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setGameCancel(false)}
                aria-pressed={!gameCancel}
                className={`rounded-lg px-5 py-5 text-left transition-colors ${
                  !gameCancel
                    ? 'bg-[#EFF6FF] ring-2 ring-[#1749D1]'
                    : 'bg-[#F1F5F9] hover:bg-[#E2E8F0]/70'
                }`}
              >
                <span className="block text-xs font-semibold text-[#1749D1]">
                  정상 경기 일정
                </span>
                <span className="mt-1.5 block text-base font-extrabold text-[#101E38]">
                  경기 정상 진행
                </span>
                <span className="mt-1.5 block text-xs leading-relaxed text-[#475569]">
                  야구 경기 관람 일정을 포함해 앞뒤 식사·관광 동선을 구성합니다.
                </span>
              </button>

              <button
                type="button"
                onClick={() => setGameCancel(true)}
                aria-pressed={gameCancel}
                className={`rounded-lg px-5 py-5 text-left transition-colors ${
                  gameCancel
                    ? 'bg-[#FEF2F2] ring-2 ring-[#EF4444]'
                    : 'bg-[#F1F5F9] hover:bg-[#E2E8F0]/70'
                }`}
              >
                <span className="block text-xs font-semibold text-[#EF4444]">
                  우천 · 경기취소 대체
                </span>
                <span className="mt-1.5 block text-base font-extrabold text-[#101E38]">
                  경기취소
                </span>
                <span className="mt-1.5 block text-xs leading-relaxed text-[#475569]">
                  야구 관람 일정을 제외하고 실내 문화시설 중심의 대체 코스를
                  추천합니다.
                </span>
              </button>
            </div>
          </div>

          {/* Question 2: Distance Radius */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-[#101E38]">
                야구장 기준 이동 가능 거리 (직선거리)
              </h2>
              <span className="text-xs text-[#475569]">
                선택한 반경을 우선 적용하며 동의 없이 확대하지 않습니다
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {DISTANCE_OPTIONS.map((opt) => {
                const active = maxDistance === opt.meters;
                return (
                  <button
                    key={opt.meters}
                    type="button"
                    onClick={() => setMaxDistance(opt.meters)}
                    aria-pressed={active}
                    className={`rounded-lg px-5 py-5 text-left transition-colors ${
                      active
                        ? 'bg-[#101E38] text-white ring-2 ring-[#1749D1]'
                        : 'bg-[#F1F5F9] text-[#101E38] hover:bg-[#E2E8F0]/70'
                    }`}
                  >
                    <span
                      className={`block text-xl font-extrabold tabular-nums ${
                        active ? 'text-[#60A5FA]' : 'text-[#1749D1]'
                      }`}
                    >
                      {opt.label}
                    </span>
                    <span className="mt-1 block text-xs font-bold">
                      {opt.title}
                    </span>
                    <span
                      className={`mt-1.5 block text-xs leading-relaxed ${
                        active ? 'text-[#CBD5E1]' : 'text-[#475569]'
                      }`}
                    >
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question 3: Start Date */}
          <div>
            <label className="block text-base font-bold text-[#101E38]">
              여행 시작 날짜
            </label>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-11 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#101E38] tabular-nums focus:border-[#1749D1] focus:outline-none"
              />
              <span className="text-xs text-[#475569]">
                {tripType === 'overnight'
                  ? '1박 2일 일정으로 다음 날까지 자동 설정됩니다.'
                  : '당일치기 일정으로 설정됩니다.'}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Row */}
        <div className="mt-14 flex items-center justify-between border-t border-[#E2E8F0] pt-6">
          <Link
            to="/trip-type"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#475569] hover:text-[#1749D1]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>이전: 여행 유형</span>
          </Link>

          <button
            type="button"
            onClick={handleViewResults}
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#1749D1] px-7 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123BA8]"
          >
            <span>결과 보기</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
