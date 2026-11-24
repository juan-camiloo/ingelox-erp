import React from 'react';
import { STRINGS } from '../../constants/strings';

export interface FormStep {
  num: number;
  title: string;
  desc: string;
}

export interface FormStepperProps {
  currentStep: number;
  totalSteps: number;
  steps: FormStep[];
  onStepClick: (stepNum: number) => void;
  onPrevStep?: () => void;
  onNextStep?: () => void;
  isStepComplete: (stepNum: number) => boolean;
  visitedSteps: Set<number>;
  className?: string;
}

export const FormStepper: React.FC<FormStepperProps> = ({
  currentStep,
  totalSteps,
  steps,
  onStepClick,
  onPrevStep,
  onNextStep,
  isStepComplete,
  visitedSteps,
  className = '',
}) => {
  const getStepState = (stepNum: number): 'selected' | 'completed' | 'intermediate' | 'unvisited' => {
    if (currentStep === stepNum) return 'selected';
    if (isStepComplete(stepNum)) return 'completed';
    if (visitedSteps.has(stepNum) || currentStep > stepNum) return 'intermediate';
    return 'unvisited';
  };

  return (
    <div className={`erp-card p-3 sm:p-4 space-y-3 ${className}`}>
      {/* MOBILE STEPPER (< md) */}
      <div className="md:hidden space-y-2">
        <div className="flex items-center justify-between text-xs font-bold">
          <span style={{ color: 'var(--brand-orange-text)' }}>
            {STRINGS.common.step} {currentStep} {STRINGS.common.of} {totalSteps}: {steps[currentStep - 1]?.title}
          </span>
          <div className="flex items-center gap-1.5">
            {currentStep > 1 && onPrevStep && (
              <button
                type="button"
                onClick={onPrevStep}
                className="px-2 py-0.5 rounded text-[10px] font-semibold bg-surface-raised border border-border-default"
              >
                ← {STRINGS.common.prev}
              </button>
            )}
            {currentStep < totalSteps && onNextStep && (
              <button
                type="button"
                onClick={onNextStep}
                className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#ff6600]/10 border border-[#ff6600]/30 text-[var(--brand-orange-text)]"
              >
                {STRINGS.common.next} →
              </button>
            )}
          </div>
        </div>
        {/* Progress segments */}
        <div className="grid grid-cols-4 gap-1.5">
          {steps.map((st) => (
            <button
              key={st.num}
              type="button"
              onClick={() => onStepClick(st.num)}
              className={`h-2 rounded-full transition-all ${
                currentStep === st.num
                  ? 'bg-[#ff6600]'
                  : isStepComplete(st.num)
                  ? 'bg-emerald-500'
                  : 'bg-surface-raised border border-border-default'
              }`}
              title={`${STRINGS.common.step} ${st.num}: ${st.title}`}
            />
          ))}
        </div>
      </div>

      {/* DESKTOP STEPPER (>= md) */}
      <div className="hidden md:grid md:grid-cols-4 gap-2">
        {steps.map((st) => {
          const state = getStepState(st.num);
          const isComplete = isStepComplete(st.num);

          let containerStyle = '';
          let badgeStyle = '';
          let badgeIcon: React.ReactNode = st.num;
          let statusPill: React.ReactNode = null;

          if (state === 'selected') {
            containerStyle = 'border-[#ff6600] bg-[rgba(255,102,0,0.06)] ring-1 ring-[#ff6600] shadow-sm';
            badgeStyle = 'bg-[#ff6600] text-white shadow-sm';
            badgeIcon = st.num;
            statusPill = isComplete ? (
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                {STRINGS.common.stepStatusReady}
              </span>
            ) : (
              <span className="text-[10px] font-semibold text-[#ff6600]">
                {STRINGS.common.stepStatusEditing}
              </span>
            );
          } else if (state === 'completed') {
            containerStyle = 'border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-500/70 transition-all';
            badgeStyle = 'bg-emerald-500 text-white shadow-sm';
            badgeIcon = '✓';
            statusPill = (
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                ✓ {STRINGS.common.stepStatusComplete}
              </span>
            );
          } else if (state === 'intermediate') {
            containerStyle = 'border-amber-500/40 bg-amber-500/5 hover:border-amber-500/70 transition-all';
            badgeStyle = 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 font-bold';
            badgeIcon = st.num;
            statusPill = (
              <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                ● {STRINGS.common.stepStatusIncomplete}
              </span>
            );
          } else {
            containerStyle = 'border-border-default opacity-60 hover:opacity-100 bg-surface-raised transition-all';
            badgeStyle = 'bg-surface-raised text-muted border border-border-default';
            badgeIcon = st.num;
            statusPill = (
              <span className="text-[10px] text-muted">
                {STRINGS.common.stepStatusPending}
              </span>
            );
          }

          return (
            <button
              key={st.num}
              type="button"
              onClick={() => onStepClick(st.num)}
              className={`p-3 rounded-xl border text-left transition-all ${containerStyle}`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${badgeStyle}`}
                  >
                    {badgeIcon}
                  </span>
                  <span className="text-xs font-bold">{STRINGS.common.step} {st.num}</span>
                </div>
                {statusPill}
              </div>
              <div className="font-semibold text-xs truncate">{st.title}</div>
              <div className="text-[10px] text-muted truncate">{st.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Progress bar (Desktop) */}
      <div className="hidden md:block w-full bg-surface-raised h-1.5 rounded-full overflow-hidden">
        <div
          className="bg-[#ff6600] h-full transition-all duration-300"
          style={{ width: `${(currentStep / totalSteps) * 100}%` }}
        />
      </div>
    </div>
  );
};

export default FormStepper;
