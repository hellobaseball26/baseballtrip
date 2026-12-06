import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTrip } from '../context/TripContext';

export function LayoutShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const {
    dbData,
    dbLoading,
    dbFetchError,
    refreshDbTest,
    courseSteps,
    selectedStadiumId,
    traveler,
    savedTravels,
  } = useTrip();
  const [showDbDiagnostics, setShowDbDiagnostics] = useState(false);

  const coursePlaceCount = courseSteps.filter((s) => s.kind === 'place').length;
  const headerBadgeCount =
    coursePlaceCount > 0 ? coursePlaceCount : savedTravels.length;

  return (
    <div className="flex min-h-screen flex-col bg-[#FFFFFF] text-[#101E38]">
      {/* Strict 3-zone Sports Platform Header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-3.5 lg:px-10">
          {/* Zone 1: Single-element Brand Wordmark */}
          <Link
            to="/"
            className="text-xl font-extrabold tracking-tight text-[#101E38] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1749D1]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            야구따라
          </Link>

          {/* Zone 2: Clean single-line text navigation */}
          <nav
            aria-label="페이지 이동"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]"
          >
            <Link
              to="/"
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1749D1] hover:underline hover:underline-offset-4 ${
                pathname === '/'
                  ? 'font-semibold text-[#1749D1] underline underline-offset-4'
                  : ''
              }`}
            >
              구장 선택
            </Link>
            <Link
              to="/trip-type"
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1749D1] hover:underline hover:underline-offset-4 ${
                pathname === '/trip-type'
                  ? 'font-semibold text-[#1749D1] underline underline-offset-4'
                  : ''
              }`}
            >
              여행 유형
            </Link>
            <Link
              to="/conditions"
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1749D1] hover:underline hover:underline-offset-4 ${
                pathname === '/conditions'
                  ? 'font-semibold text-[#1749D1] underline underline-offset-4'
                  : ''
              }`}
            >
              여행 조건
            </Link>
            {selectedStadiumId !== null && (
              <Link
                to="/results"
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1749D1] hover:underline hover:underline-offset-4 ${
                  pathname === '/results' ||
                  pathname.startsWith('/places/') ||
                  pathname.startsWith('/courses/')
                    ? 'font-semibold text-[#1749D1] underline underline-offset-4'
                    : ''
                }`}
              >
                추천 결과
              </Link>
            )}
          </nav>

          {/* Zone 3: Traveler Session Link + Primary Action */}
          <div className="flex items-center gap-4 shrink-0">
            <Link
              to="/traveler"
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-[#1749D1] ${
                pathname === '/traveler'
                  ? 'font-semibold text-[#1749D1] underline underline-offset-4'
                  : 'text-[#475569]'
              }`}
            >
              {traveler ? `${traveler.nickname} 님` : '여행자 등록'}
            </Link>

            <Link
              to="/my-trip"
              className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#1749D1] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#123BA8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1749D1]"
            >
              <span>나의 여행</span>
              {headerBadgeCount > 0 && (
                <span className="font-mono text-xs text-[#FFFFFF] tabular-nums">
                  {headerBadgeCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Honest Error Banner if TiDB Connection Fails (Zero Mock Data) */}
      {!dbLoading && (dbFetchError || dbData?.connected === false) && (
        <div
          role="alert"
          className="border-b border-[#FECACA] bg-[#FEF2F2] px-6 py-4"
        >
          <div className="mx-auto flex max-w-6xl flex-col justify-between gap-3 sm:flex-row sm:items-center lg:px-4">
            <div className="text-sm">
              <p className="font-semibold text-[#EF4444]">
                데이터베이스 연결 오류 — 가상 데이터로 대체하지 않습니다
              </p>
              <p className="mt-0.5 text-xs text-[#475569]">
                {dbFetchError ||
                  (dbData && !dbData.connected ? dbData.safeMessage : '')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshDbTest()}
              className="min-h-9 shrink-0 rounded-md border border-[#EF4444] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#EF4444] hover:bg-[#FEF2F2]"
            >
              연결 다시 확인
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">{children}</main>

      {/* Clean Sports Platform Footer */}
      <footer className="border-t border-[#E2E8F0] bg-[#F1F5F9]">
        <div className="mx-auto max-w-6xl px-6 py-8 lg:px-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p
                className="text-base font-extrabold text-[#101E38]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                야구따라
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                야구를 따라, 새로운 도시로. · TiDB Cloud baseballtrip 실데이터 기반 원정 야구 여행 플랫폼
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs text-[#475569]">
              <Link to="/" className="hover:text-[#1749D1]">
                구장 선택
              </Link>
              <Link to="/my-trip" className="hover:text-[#1749D1]">
                나의 여행
              </Link>
              <button
                type="button"
                onClick={() => setShowDbDiagnostics((prev) => !prev)}
                className="underline underline-offset-4 hover:text-[#1749D1]"
              >
                {showDbDiagnostics ? 'DB 연결 정보 닫기' : 'TiDB 연결 상태 확인'}
              </button>
            </div>
          </div>

          {showDbDiagnostics && (
            <div className="mt-5 border-t border-[#E2E8F0] pt-4 text-xs text-[#475569]">
              {dbLoading ? (
                <p>TiDB Cloud 연결 상태를 확인하고 있습니다...</p>
              ) : dbData?.connected ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="tabular-nums">
                    TiDB Cloud TLSv1.2+ 인증서 검증 연결 정상 ·{' '}
                    <span className="font-mono">baseballtrip.stadium</span>{' '}
                    {dbData.stadiums.length}개 구장 ·{' '}
                    <span className="font-mono">baseballtrip.place</span>{' '}
                    {dbData.placeCount.toLocaleString('ko-KR')}개 시설 · 응답{' '}
                    {dbData.latencyMs}ms
                  </p>
                  <button
                    type="button"
                    onClick={() => void refreshDbTest()}
                    className="font-semibold text-[#1749D1] underline underline-offset-4"
                  >
                    새로고침
                  </button>
                </div>
              ) : (
                <p className="text-[#EF4444]">
                  {dbFetchError ||
                    (dbData && !dbData.connected
                      ? `${dbData.safeMessage} (${dbData.errorCode})`
                      : '연결 상태를 확인할 수 없습니다.')}
                </p>
              )}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
