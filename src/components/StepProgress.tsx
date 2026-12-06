import { Link } from 'react-router-dom';

interface StepProgressProps {
  currentStep: 1 | 2 | 3 | 4;
}

const STEPS = [
  { step: 1, label: '구장 선택', path: '/' },
  { step: 2, label: '여행 유형', path: '/trip-type' },
  { step: 3, label: '여행 조건', path: '/conditions' },
  { step: 4, label: '추천 코스', path: '/results' },
] as const;

export function StepProgress({ currentStep }: StepProgressProps) {
  return (
    <div className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3 lg:px-10">
        <ol className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          {STEPS.map((item, idx) => {
            const isCurrent = item.step === currentStep;
            const isPast = item.step < currentStep;

            return (
              <li key={item.path} className="flex items-center gap-2">
                {idx > 0 && (
                  <span className="mr-3 text-[#CBD5E1]" aria-hidden="true">
                    /
                  </span>
                )}
                {isPast ? (
                  <Link
                    to={item.path}
                    className="font-semibold text-[#1749D1] hover:underline hover:underline-offset-4 whitespace-nowrap"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span
                    aria-current={isCurrent ? 'step' : undefined}
                    className={`whitespace-nowrap ${
                      isCurrent
                        ? 'font-bold text-[#101E38]'
                        : 'text-[#64748B]'
                    }`}
                  >
                    {item.label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        <span className="hidden sm:inline text-xs font-medium text-[#64748B] tabular-nums">
          {currentStep} / 4단계
        </span>
      </div>
    </div>
  );
}
