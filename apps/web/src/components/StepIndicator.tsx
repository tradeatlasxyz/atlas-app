"use client";

interface Step {
  id: number;
  label: string;
}

interface StepIndicatorProps {
  steps: Step[];
  currentStep: number;
  onStepClick?: (step: number) => void;
}

export function StepIndicator({ steps, currentStep, onStepClick }: StepIndicatorProps) {
  return (
    <div className="flex items-center justify-center w-full">
      {steps.map((step, index) => {
        const isCompleted = step.id < currentStep;
        const isActive = step.id === currentStep;
        const isPending = step.id > currentStep;
        const isLast = index === steps.length - 1;

        return (
          <div key={step.id} className="flex items-center">
            {/* Step dot and label */}
            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => onStepClick?.(step.id)}
                disabled={isPending}
                className={`
                  w-2.5 h-2.5 rounded-full border transition-all duration-200
                  ${isCompleted || isActive
                    ? "bg-foreground border-foreground"
                    : "bg-background border-muted"
                  }
                  ${!isPending && onStepClick ? "cursor-pointer hover:scale-110" : "cursor-default"}
                `}
              />
              <span
                className={`
                  mt-1.5 text-[10px] font-medium transition-colors duration-200
                  ${isActive ? "text-foreground" : "text-muted"}
                `}
              >
                {step.label}
              </span>
            </div>

            {/* Connector line */}
            {!isLast && (
              <div
                className={`
                  w-12 h-px mx-1.5 transition-colors duration-200
                  ${isCompleted ? "bg-foreground" : "bg-border"}
                `}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
