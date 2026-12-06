import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, UserRoundPlus } from 'lucide-react';
import { useTrip } from '../context/TripContext';
import { KBO_TEAM_OPTIONS } from '../utils/stadiumHelpers';

export function TravelerPage() {
  const navigate = useNavigate();
  const {
    traveler,
    travelerLoading,
    registerTraveler,
    selectedStadium,
    selectedStadiumId,
  } = useTrip();

  const [nickname, setNickname] = useState('');
  const [favoriteTeam, setFavoriteTeam] = useState<string>('응원 구단 없음');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showReplaceForm, setShowReplaceForm] = useState(false);

  const handleSubmit = async (e: React.FormEvent, replaceExisting = false) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (trimmed.length === 0) {
      setErrorMessage('이름 또는 닉네임을 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await registerTraveler(trimmed, favoriteTeam, replaceExisting);
      if (!res.registered) {
        setErrorMessage(
          res.safeMessage || '여행자 등록 중 오류가 발생했습니다.',
        );
        return;
      }

      setShowReplaceForm(false);
      setNickname('');
      if (selectedStadiumId !== null) {
        navigate('/trip-type');
      } else {
        navigate('/');
      }
    } catch {
      setErrorMessage('네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSubmitting(false);
    }
  };

  if (travelerLoading) {
    return (
      <div className="mx-auto max-w-3xl bg-[#FFFFFF] px-6 py-20 lg:px-10">
        <div className="h-8 w-56 rounded bg-[#F1F5F9]" />
        <div className="mt-6 h-48 w-full rounded-lg bg-[#F1F5F9]" />
      </div>
    );
  }

  // Already registered in current session -> protect against accidental duplicate INSERT
  if (traveler && !showReplaceForm) {
    return (
      <div className="bg-[#FFFFFF]">
        <section className="mx-auto max-w-3xl px-6 py-14 lg:px-10 lg:py-20">
          <p className="text-sm font-semibold text-[#1749D1]">
            현재 원정 여행 세션
          </p>
          <h1
            className="mt-3 text-3xl font-extrabold tracking-tight text-[#101E38] lg:text-4xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {traveler.nickname} 님의 원정 여행이 준비되어 있습니다
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#475569]">
            이미 여행자 등록이 완료되어 새로고침하거나 페이지를 이동해도 동일한
            정보가 안전하게 유지됩니다.
          </p>

          <div className="mt-8 rounded-lg bg-[#F1F5F9] p-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold text-[#64748B]">
                  여행자 이름 · 응원 구단
                </p>
                <p className="mt-1.5 text-2xl font-extrabold text-[#101E38]">
                  {traveler.nickname}
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1749D1]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{traveler.favorite_team}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {selectedStadium ? (
                  <button
                    type="button"
                    onClick={() => navigate('/trip-type')}
                    className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#1749D1] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123BA8]"
                  >
                    <span>
                      {String(selectedStadium.stadium_name)} 일정 계속하기
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <Link
                    to="/"
                    className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#1749D1] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123BA8]"
                  >
                    <span>방문할 야구장 선택하기</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}

                <Link
                  to="/my-trip"
                  className="inline-flex min-h-11 items-center rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#101E38] hover:border-[#1749D1] hover:text-[#1749D1]"
                >
                  나의 여행 일정 보기
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center justify-between border-t border-[#E2E8F0] pt-6">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#1749D1]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>구장 목록으로 돌아가기</span>
            </Link>

            <button
              type="button"
              onClick={() => setShowReplaceForm(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] underline underline-offset-4 hover:text-[#1749D1]"
            >
              <UserRoundPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>다른 여행자로 새로 시작하기</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="bg-[#FFFFFF]">
      <section className="mx-auto max-w-4xl px-6 py-12 lg:px-10 lg:py-16">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#1749D1]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>야구장 선택 화면으로</span>
          </Link>

          {traveler && showReplaceForm && (
            <button
              type="button"
              onClick={() => setShowReplaceForm(false)}
              className="text-xs font-semibold text-[#1749D1] hover:underline hover:underline-offset-4"
            >
              현재 여행자({traveler.nickname}) 유지하기
            </button>
          )}
        </div>

        <div className="mt-6 max-w-2xl">
          <p className="text-sm font-semibold text-[#1749D1]">
            {selectedStadium
              ? `${String(selectedStadium.city ?? '')} · ${String(selectedStadium.stadium_name ?? '')} 원정 출발 준비`
              : '야구따라 원정 출발 준비'}
          </p>
          <h1
            className="mt-3 text-3xl font-extrabold tracking-tight text-[#101E38] lg:text-4xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            이번 원정, 누구와 함께 떠나시나요?
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#475569]">
            이름이나 닉네임과 응원하는 구단만 알려주시면 바로 여행 일정을
            계획하고 나만의 원정 기록을 저장할 수 있습니다.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e, showReplaceForm)}
          className="mt-10 space-y-10"
        >
          {/* 1. Nickname */}
          <div className="rounded-lg bg-[#F1F5F9] p-6 sm:p-8">
            <label
              htmlFor="traveler-nickname"
              className="block text-base font-bold text-[#101E38]"
            >
              이름 또는 닉네임
            </label>
            <p className="mt-1 text-xs text-[#475569]">
              여행 일정 저장 시 함께 기록될 이름입니다. (1~20자)
            </p>
            <input
              id="traveler-nickname"
              type="text"
              required
              maxLength={20}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="예: 민수, 사직갈매기"
              className="mt-4 min-h-12 w-full max-w-md rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-base font-medium text-[#101E38] placeholder:text-[#94A3B8] focus:border-[#1749D1] focus:outline-none"
            />
          </div>

          {/* 2. KBO 10 Teams + No Team */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-[#101E38]">
                응원하는 야구 구단
              </h2>
              <span className="text-xs text-[#64748B]">
                KBO 10개 구단 또는 응원 구단 없음 선택
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {KBO_TEAM_OPTIONS.map((team) => {
                const isSelected = favoriteTeam === team.name;
                return (
                  <button
                    key={team.name}
                    type="button"
                    onClick={() => setFavoriteTeam(team.name)}
                    aria-pressed={isSelected}
                    className={`flex flex-col justify-between rounded-lg p-4 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#EFF6FF] ring-2 ring-[#1749D1]'
                        : 'border border-[#E2E8F0] bg-white hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: team.accentColor }}
                        aria-hidden="true"
                      />
                      <span className="text-xs text-[#64748B]">{team.city}</span>
                    </div>
                    <p
                      className={`mt-3 text-sm font-extrabold ${
                        isSelected ? 'text-[#1749D1]' : 'text-[#101E38]'
                      }`}
                    >
                      {team.name}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-md bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#EF4444]"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex flex-col justify-between gap-4 border-t border-[#E2E8F0] pt-6 sm:flex-row sm:items-center">
            <p className="text-xs text-[#64748B]">
              별도 비밀번호나 회원가입 없이 현재 여행 세션에서 바로 시작합니다.
            </p>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-[#1749D1] px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#123BA8] disabled:opacity-50"
            >
              <span>
                {submitting
                  ? '여행자 정보 등록 중...'
                  : selectedStadium
                    ? `${String(selectedStadium.stadium_name)} 원정 시작하기`
                    : '원정 여행 시작하기'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
