import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import dayTripImg from '../assets/images/sports_day_trip_1796537655979.jpg';
import overnightStayImg from '../assets/images/sports_overnight_stay_1796537656640.jpg';
import { StepProgress } from '../components/StepProgress';
import { useTrip } from '../context/TripContext';
import { getTeamAccent } from '../utils/stadiumHelpers';

export function TripTypePage() {
  const navigate = useNavigate();
  const { selectedStadium, selectedStadiumId, tripType, setTripType } =
    useTrip();
  const [dayImgError, setDayImgError] = useState(false);
  const [stayImgError, setStayImgError] = useState(false);

  if (selectedStadiumId === null) {
    return (
      <div className="bg-[#FFFFFF]">
        <StepProgress currentStep={2} />
        <section className="mx-auto max-w-3xl px-6 py-20 text-center">
          <h1
            className="text-2xl font-extrabold text-[#101E38]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            방문할 야구장을 먼저 선택해 주세요
          </h1>
          <p className="mt-3 text-sm text-[#475569]">
            구장을 선택해야 맞춤 여행 유형과 주변 동선을 추천해 드릴 수
            있습니다.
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

  return (
    <div className="bg-[#FFFFFF]">
      <StepProgress currentStep={2} />

      <section className="mx-auto max-w-6xl px-6 py-12 lg:px-10 lg:py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#475569]">
            <span style={{ color: teamAccent.primary }}>
              {String(selectedStadium?.city ?? '')}
            </span>
            <span className="mx-2 text-[#CBD5E1]">·</span>
            <span className="text-[#101E38]">
              {String(selectedStadium?.stadium_name ?? '')}
            </span>
            <span className="mx-2 text-[#CBD5E1]">·</span>
            <span>{String(selectedStadium?.team ?? '')}</span>
          </p>

          <h1
            className="mt-3 text-3xl font-extrabold tracking-tight text-[#101E38] lg:text-4xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            어떤 일정으로 다녀오실 예정인가요?
          </h1>
        </div>

        {/* Two Spacious Travel Style Cards */}
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
          {/* Theme 1: Day Trip */}
          <button
            type="button"
            onClick={() => setTripType('day_trip')}
            aria-pressed={tripType === 'day_trip'}
            className={`group flex flex-col overflow-hidden rounded-lg text-left transition-colors duration-150 ${
              tripType === 'day_trip'
                ? 'bg-[#EFF6FF] ring-2 ring-[#1749D1]'
                : 'border border-[#E2E8F0] bg-white hover:border-[#94A3B8]'
            }`}
          >
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#F1F5F9]">
              {!dayImgError ? (
                <img
                  src={dayTripImg}
                  alt="햇살 아래 야구장 입구 벤치에 놓인 로열 블루 여행 가방과 모자, 경기 티켓"
                  referrerPolicy="no-referrer"
                  onError={() => setDayImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#F1F5F9] p-8">
                  <span className="text-xl font-bold text-[#101E38]">
                    당일치기 여행
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between p-7">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#1749D1]">당일 일정</span>
                  <span
                    className={`font-semibold ${
                      tripType === 'day_trip'
                        ? 'text-[#1749D1]'
                        : 'text-[#64748B]'
                    }`}
                  >
                    {tripType === 'day_trip' ? '선택됨' : '선택하기'}
                  </span>
                </div>

                <h2
                  className="mt-2.5 text-2xl font-extrabold text-[#101E38]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  당일치기 여행
                </h2>

                <p className="mt-3 text-sm leading-relaxed text-[#475569]">
                  경기 전후 식사와 구장 주변 관광·문화시설 중심으로 가볍게
                  움직이는 당일 원정 코스입니다. 숙박시설은 일정과 목록에서
                  제외됩니다.
                </p>
              </div>

              <p className="mt-6 text-xs font-medium text-[#64748B]">
                당일 일정 · 숙박시설 제외 · 경기 전후 핵심 동선
              </p>
            </div>
          </button>

          {/* Theme 2: Overnight Stay */}
          <button
            type="button"
            onClick={() => setTripType('overnight')}
            aria-pressed={tripType === 'overnight'}
            className={`group flex flex-col overflow-hidden rounded-lg text-left transition-colors duration-150 ${
              tripType === 'overnight'
                ? 'bg-[#101E38] text-white ring-2 ring-[#1749D1]'
                : 'border border-[#E2E8F0] bg-white hover:border-[#94A3B8]'
            }`}
          >
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#101E38]">
              {!stayImgError ? (
                <img
                  src={overnightStayImg}
                  alt="야구장과 도시 스카이라인 야경이 내려다보이는 모던한 숙소 객실"
                  referrerPolicy="no-referrer"
                  onError={() => setStayImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#101E38] p-8">
                  <span className="text-xl font-bold text-white">
                    숙박 여행 (1박 2일)
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between p-7">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      tripType === 'overnight'
                        ? 'text-[#60A5FA]'
                        : 'text-[#1749D1]'
                    }`}
                  >
                    1박 2일 일정
                  </span>
                  <span
                    className={`font-semibold ${
                      tripType === 'overnight'
                        ? 'text-[#EF4444]'
                        : 'text-[#64748B]'
                    }`}
                  >
                    {tripType === 'overnight' ? '선택됨' : '선택하기'}
                  </span>
                </div>

                <h2
                  className={`mt-2.5 text-2xl font-extrabold ${
                    tripType === 'overnight'
                      ? 'text-white'
                      : 'text-[#101E38]'
                  }`}
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  숙박 여행 (1박 2일)
                </h2>

                <p
                  className={`mt-3 text-sm leading-relaxed ${
                    tripType === 'overnight'
                      ? 'text-[#CBD5E1]'
                      : 'text-[#475569]'
                  }`}
                >
                  경기 종료 후 구장 인근 숙소에 머무르며 이튿날 오전 관광과
                  식사까지 여유롭게 즐기는 일정입니다. 모든 유형의 시설을
                  포함합니다.
                </p>
              </div>

              <p
                className={`mt-6 text-xs font-medium ${
                  tripType === 'overnight'
                    ? 'text-[#94A3B8]'
                    : 'text-[#64748B]'
                }`}
              >
                1박 2일 일정 · 숙박시설 포함 · 다음 날 오전 동선 연결
              </p>
            </div>
          </button>
        </div>

        {/* Navigation Row */}
        <div className="mt-12 flex items-center justify-between pt-4">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#475569] hover:text-[#1749D1]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>이전: 구장 선택</span>
          </Link>

          <button
            type="button"
            onClick={() => navigate('/conditions')}
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#1749D1] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123BA8]"
          >
            <span>다음: 여행 조건 선택</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
