import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import heroBallparkImg from '../assets/images/hero_sports_ballpark_1796537655093.jpg';
import { StepProgress } from '../components/StepProgress';
import { useTrip } from '../context/TripContext';
import {
  getStadiumTravelProfile,
  getTeamAccent,
} from '../utils/stadiumHelpers';

function StadiumVisualArt({
  stadiumId,
  stadiumName,
}: {
  stadiumId: number;
  stadiumName: string;
}) {
  const profile = getStadiumTravelProfile(stadiumId);
  const accent = getTeamAccent(stadiumId);

  return (
    <div
      className="relative aspect-[16/10] w-full overflow-hidden"
      style={{
        background: `linear-gradient(180deg, ${profile.skyTop} 0%, ${profile.skyBottom} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 400 250"
        className="h-full w-full"
        role="img"
        aria-label={`${stadiumName} 주변 여행 풍경 일러스트`}
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Subtle Horizon & City Silhouette */}
        {stadiumId === 1 && (
          <>
            <path
              d="M0 190 Q100 175 200 190 T400 185 L400 250 L0 250 Z"
              fill={accent.primary}
              fillOpacity="0.12"
            />
            <path
              d="M0 205 Q120 195 240 208 T400 200 L400 250 L0 250 Z"
              fill={accent.primary}
              fillOpacity="0.2"
            />
          </>
        )}
        {stadiumId === 2 && (
          <>
            <path
              d="M20 185 L120 140 L220 185 M220 185 L310 150 L390 185"
              stroke={accent.primary}
              strokeOpacity="0.2"
              strokeWidth="2.5"
              fill="none"
            />
            <path
              d="M0 205 Q100 196 200 205 T400 202 L400 250 L0 250 Z"
              fill={accent.primary}
              fillOpacity="0.16"
            />
          </>
        )}
        {stadiumId === 3 && (
          <>
            <polygon
              points="120,185 160,125 240,125 280,185"
              fill={accent.primary}
              fillOpacity="0.12"
            />
            <rect x="0" y="185" width="400" height="65" fill={accent.primary} fillOpacity="0.14" />
          </>
        )}
        {stadiumId === 4 && (
          <>
            <path
              d="M0 180 C110 165, 290 195, 400 175 L400 250 L0 250 Z"
              fill={accent.primary}
              fillOpacity="0.13"
            />
            <path
              d="M60 180 Q200 130 340 180"
              stroke={accent.primary}
              strokeOpacity="0.22"
              strokeWidth="2"
              fill="none"
            />
          </>
        )}
        {stadiumId === 5 && (
          <>
            <circle cx="310" cy="70" r="28" fill={accent.primary} fillOpacity="0.12" />
            <path
              d="M0 185 Q160 155 400 188 L400 250 L0 250 Z"
              fill={accent.primary}
              fillOpacity="0.14"
            />
          </>
        )}

        {/* Baseball Diamond Outfield Arc */}
        <path
          d="M95 235 A125 125 0 0 1 305 235"
          fill="none"
          stroke={accent.primary}
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        <polygon
          points="200,152 248,200 200,242 152,200"
          fill="#FFFFFF"
          fillOpacity="0.7"
          stroke={accent.primary}
          strokeOpacity="0.45"
          strokeWidth="1.75"
        />
        <circle cx="200" cy="198" r="5" fill={accent.primary} fillOpacity="0.6" />
      </svg>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const {
    stadiums,
    selectedStadiumId,
    setSelectedStadiumId,
    dbLoading,
    traveler,
    travelerLoading,
  } = useTrip();
  const [heroImgError, setHeroImgError] = useState(false);

  const handleSelectAndProceed = (stadiumId: number) => {
    setSelectedStadiumId(stadiumId);
    if (!travelerLoading && !traveler) {
      navigate('/traveler');
    } else {
      navigate('/trip-type');
    }
  };

  return (
    <div className="bg-[#FFFFFF]">
      <StepProgress currentStep={1} />

      {/* Clean Travel-Platform Hero */}
      <section className="mx-auto max-w-6xl px-6 pt-10 pb-14 lg:px-10 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-semibold text-[#1749D1]">
              {traveler
                ? `야구따라 · ${traveler.nickname} 님 (${traveler.favorite_team})`
                : '야구따라 · 원정 야구 여행'}
            </p>

            <h1
              className="mt-4 font-extrabold tracking-tight text-[#101E38]"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.25rem, 4.2vw, 3.4rem)',
                lineHeight: 1.15,
              }}
            >
              야구를 따라,
              <br />
              새로운 도시로.
            </h1>

            <p className="mt-5 text-base leading-relaxed text-[#475569]">
              응원하는 팀의 원정 경기가 열리는 도시로 떠나 보세요. 구장 주변의
              맛집과 명소, 실내 문화공간을 여행 일정에 맞춰 한눈에 이어드립니다.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {!travelerLoading && !traveler ? (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('/traveler')}
                    className="inline-flex min-h-11 items-center rounded-md bg-[#1749D1] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#123BA8]"
                  >
                    원정 여행 시작하기
                  </button>
                  <a
                    href="#destinations"
                    className="inline-flex min-h-11 items-center rounded-md border border-[#CBD5E1] bg-white px-5 py-3 text-sm font-semibold text-[#101E38] transition-colors hover:border-[#1749D1] hover:text-[#1749D1]"
                  >
                    원정 여행지 둘러보기
                  </a>
                </>
              ) : (
                <a
                  href="#destinations"
                  className="inline-flex min-h-11 items-center rounded-md bg-[#1749D1] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#123BA8]"
                >
                  원정 여행지 둘러보기
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="aspect-[16/9] w-full overflow-hidden rounded-lg bg-[#F1F5F9]">
              {!heroImgError ? (
                <img
                  src={heroBallparkImg}
                  alt="조명이 켜진 야구장 관중석과 푸른 그라운드 풍경"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#101E38] p-8 text-center">
                  <p
                    className="text-2xl font-bold text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    야구를 따라, 새로운 도시로.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5 Ballpark Travel Destinations */}
      <section
        id="destinations"
        aria-label="방문할 야구장 여행지 선택"
        className="bg-[#F1F5F9]/75 py-14 lg:py-20"
      >
        <div className="mx-auto max-w-6xl px-6 lg:px-10">
          <div className="max-w-2xl">
            <h2
              className="text-2xl font-extrabold tracking-tight text-[#101E38] lg:text-3xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              이번 원정, 어느 도시로 떠나시나요?
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
              방문하고 싶은 야구장을 선택하면 당일치기 또는 숙박 여행 유형을
              고르는 다음 단계로 바로 이어집니다.
            </p>
          </div>

          {dbLoading && stadiums.length === 0 ? (
            <div className="mt-10 grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-72 overflow-hidden rounded-lg bg-white"
                />
              ))}
            </div>
          ) : stadiums.length === 0 ? (
            <div className="mt-10 rounded-lg bg-white px-8 py-12 text-center text-sm text-[#475569]">
              구장 정보를 불러오지 못했습니다. 하단 연결 안내를 확인해 주세요.
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
              {stadiums.map((stadium) => {
                const sid = Number(stadium.stadium_id);
                const isSelected = sid === selectedStadiumId;
                const city = String(stadium.city ?? '');
                const name = String(stadium.stadium_name ?? '');
                const team = String(stadium.team ?? '');
                const profile = getStadiumTravelProfile(sid);

                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => handleSelectAndProceed(sid)}
                    aria-pressed={isSelected}
                    className={`group flex flex-col overflow-hidden rounded-lg bg-white text-left transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1749D1] ${
                      isSelected
                        ? 'ring-2 ring-[#1749D1]'
                        : 'border border-[#E2E8F0] hover:border-[#94A3B8]'
                    }`}
                  >
                    <StadiumVisualArt stadiumId={sid} stadiumName={name} />

                    <div className="flex flex-1 flex-col p-6">
                      <p className="text-xs font-semibold text-[#1749D1]">
                        <span>{city}</span>
                        <span className="mx-1.5 text-[#CBD5E1]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#475569]">{team}</span>
                      </p>

                      <h3
                        className="mt-1.5 text-xl font-extrabold tracking-tight text-[#101E38] group-hover:text-[#1749D1] transition-colors"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {name}
                      </h3>

                      <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                        {profile.tagline}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
