import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ExternalLink, Plus } from 'lucide-react';
import { useTrip } from '../context/TripContext';
import type { FacilityPlace, StadiumRecord } from '../types/tidb';
import {
  buildSafeMapSearchUrl,
  formatDistanceMeters,
  getIndoorLabel,
  getTeamAccent,
} from '../utils/stadiumHelpers';

interface PlaceDetailApiResponse {
  connected: boolean;
  found: boolean;
  place: FacilityPlace | null;
  stadium: StadiumRecord | null;
  safeMessage?: string;
}

export function PlaceDetailPage() {
  const { placeId } = useParams<{ placeId: string }>();
  const navigate = useNavigate();
  const {
    hasPlaceInCourse,
    addPlaceToCourse,
    removePlaceFromCourse,
    originalMaxDistance,
    recData,
  } = useTrip();

  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<PlaceDetailApiResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadPlace() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(
          `/api/places/${encodeURIComponent(placeId ?? '')}`,
          {
            cache: 'no-store',
          },
        );
        const json = (await res.json()) as PlaceDetailApiResponse;
        if (active) {
          setDetail(json);
        }
      } catch {
        if (active) {
          setErrorMsg('관광시설 상세 정보를 불러오지 못했습니다.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    void loadPlace();
    return () => {
      active = false;
    };
  }, [placeId]);

  if (loading) {
    return (
      <section className="mx-auto max-w-4xl px-6 py-16 lg:px-10">
        <div className="h-4 w-32 rounded bg-[#F1F5F9]" />
        <div className="mt-4 h-10 w-72 rounded bg-[#F1F5F9]" />
        <div className="mt-8 h-48 w-full rounded bg-[#F1F5F9]" />
      </section>
    );
  }

  if (errorMsg || !detail?.connected || !detail.found || !detail.place) {
    return (
      <section className="mx-auto max-w-3xl px-6 py-20 text-center">
        <h1
          className="text-2xl font-extrabold text-[#101E38]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          시설 정보를 찾을 수 없습니다
        </h1>
        <p className="mt-3 text-sm text-[#475569]">
          {errorMsg ||
            detail?.safeMessage ||
            '요청하신 관광시설이 존재하지 않습니다.'}
        </p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-md bg-[#1749D1] px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>이전 페이지로 돌아가기</span>
        </button>
      </section>
    );
  }

  const place = detail.place;
  const stadium = detail.stadium;
  const inCourse = hasPlaceInCourse(place.place_id);
  const mapUrl = buildSafeMapSearchUrl(place.latitude, place.longitude);
  const hasKnownIndoor =
    place.indoor === 'indoor' || place.indoor === 'outdoor';
  const teamAccent = getTeamAccent(place.stadium_id);
  const isOutOfOriginalRadius =
    recData?.connected &&
    recData.isExpandedRadius &&
    place.distance > originalMaxDistance;

  return (
    <section className="mx-auto max-w-4xl px-6 py-12 lg:px-10 lg:py-16">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#1749D1]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>이전 화면으로 돌아가기</span>
        </button>

        <Link
          to="/my-trip"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1749D1] hover:underline hover:underline-offset-4"
        >
          <span>나의 여행 보기</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Clean Travel Detail View */}
      <article
        className="mt-6 rounded-lg border border-[#E2E8F0] bg-white p-6 sm:p-8"
        style={{ borderTopWidth: '4px', borderTopColor: teamAccent.primary }}
      >
        <p className="text-xs font-semibold text-[#475569]">
          <span className="text-[#1749D1]">{place.type_label}</span>
          {stadium && (
            <>
              <span className="mx-2 text-[#CBD5E1]">·</span>
              <span>
                {String(stadium.city ?? '')} {String(stadium.stadium_name ?? '')}{' '}
                인근
              </span>
            </>
          )}
          {hasKnownIndoor && (
            <>
              <span className="mx-2 text-[#CBD5E1]">·</span>
              <span className="text-[#EF4444]">
                {getIndoorLabel(place.indoor)} 시설
              </span>
            </>
          )}
          {isOutOfOriginalRadius && (
            <>
              <span className="mx-2 text-[#CBD5E1]">·</span>
              <span className="text-[#EF4444]">
                기존 {(originalMaxDistance / 1000).toFixed(0)}km 범위 초과
              </span>
            </>
          )}
        </p>

        <h1
          className="mt-3 text-3xl font-extrabold tracking-tight text-[#101E38] lg:text-4xl"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {place.place_name}
        </h1>

        <p className="mt-2.5 text-base text-[#475569]">{place.address}</p>

        {/* Action Row */}
        <div className="mt-7 flex flex-wrap items-center gap-3 pb-7">
          <button
            type="button"
            onClick={() => {
              if (inCourse) {
                removePlaceFromCourse(place.place_id);
              } else {
                addPlaceToCourse(place, 1);
              }
            }}
            className={`inline-flex min-h-11 items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold transition-colors ${
              inCourse
                ? 'bg-[#101E38] text-white hover:bg-[#1E293B]'
                : 'bg-[#1749D1] text-white hover:bg-[#123BA8]'
            }`}
          >
            {inCourse ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>내 여행에 추가됨 (클릭 시 제거)</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>내 여행에 추가하기</span>
              </>
            )}
          </button>

          {mapUrl && (
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#101E38] hover:border-[#1749D1] hover:text-[#1749D1]"
            >
              <span>지도에서 좌표 확인</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        {/* Confirmed TiDB Specification Table */}
        <dl className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
          <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
            <dt className="text-xs font-semibold text-[#64748B]">시설 유형</dt>
            <dd className="text-sm font-semibold text-[#101E38] sm:col-span-2">
              {place.type_label}
            </dd>
          </div>

          <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
            <dt className="text-xs font-semibold text-[#64748B]">기준 야구장</dt>
            <dd className="text-sm font-medium text-[#101E38] sm:col-span-2">
              {stadium
                ? `${String(stadium.stadium_name)} (${String(stadium.city)} · ${String(stadium.team)})`
                : `구장 #${place.stadium_id}`}
            </dd>
          </div>

          <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
            <dt className="text-xs font-semibold text-[#64748B]">
              야구장과의 직선거리
            </dt>
            <dd className="text-sm font-bold text-[#1749D1] sm:col-span-2 tabular-nums">
              {formatDistanceMeters(place.distance)} (
              {place.distance.toLocaleString('ko-KR')} m)
              <span className="ml-2 text-xs font-normal text-[#475569]">
                — 위도·경도 기반 직선거리이며 실제 도로 거리와 다를 수 있습니다.
              </span>
            </dd>
          </div>

          <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
            <dt className="text-xs font-semibold text-[#64748B]">주소</dt>
            <dd className="text-sm text-[#101E38] sm:col-span-2">
              {place.address}
            </dd>
          </div>

          {hasKnownIndoor && (
            <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
              <dt className="text-xs font-semibold text-[#64748B]">
                실내/야외 구분
              </dt>
              <dd className="text-sm font-semibold text-[#101E38] sm:col-span-2">
                {getIndoorLabel(place.indoor)}
              </dd>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-3">
            <dt className="text-xs font-semibold text-[#64748B]">
              좌표 (위도 / 경도)
            </dt>
            <dd className="font-mono text-xs text-[#475569] sm:col-span-2 tabular-nums">
              {place.latitude}, {place.longitude}
            </dd>
          </div>
        </dl>

        <p className="mt-6 rounded-md bg-[#F1F5F9] px-4 py-3 text-xs leading-relaxed text-[#475569]">
          본 페이지는 TiDB <code className="font-mono">baseballtrip.place</code>
          에 실제로 저장된 정보만 표시합니다. 확인되지 않은 운영시간, 평점,
          이용요금이나 임의의 시설 사진은 생성하거나 표시하지 않습니다.
        </p>
      </article>
    </section>
  );
}
