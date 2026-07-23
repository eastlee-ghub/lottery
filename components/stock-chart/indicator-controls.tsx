"use client";

import { useState } from "react";
import { Field, FieldContent, FieldLabel, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export const MIN_PERIOD = 1;
export const MAX_PERIOD = 200;
const RANGE_ERROR_MESSAGE = "1~200 사이 값을 입력하세요";

export function isValidPeriod(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_PERIOD && value <= MAX_PERIOD;
}

interface PeriodInputProps {
  id: string;
  label: string;
  value: number;
  onChange: (period: number) => void;
}

// Shared by every period field (MA short/long, RSI) so the 1~200 validation
// rule and its wiring only exist once.
export function PeriodInput({ id, label, value, onChange }: PeriodInputProps) {
  const [text, setText] = useState(String(value));
  const [invalid, setInvalid] = useState(false);

  return (
    <Field data-invalid={invalid || undefined}>
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input
          id={id}
          type="number"
          aria-invalid={invalid}
          value={text}
          onChange={(event) => {
            const raw = event.target.value;
            setText(raw);

            const parsed = Number(raw);
            if (isValidPeriod(parsed)) {
              setInvalid(false);
              onChange(parsed);
            } else {
              setInvalid(true);
            }
          }}
        />
        {invalid && <FieldError>{RANGE_ERROR_MESSAGE}</FieldError>}
      </FieldContent>
    </Field>
  );
}

interface IndicatorControlsProps {
  shortMaPeriod: number;
  onShortMaPeriodChange: (period: number) => void;
  longMaPeriod: number;
  onLongMaPeriodChange: (period: number) => void;
  rsiPeriod: number;
  onRsiPeriodChange: (period: number) => void;
}

export function IndicatorControls({
  shortMaPeriod,
  onShortMaPeriodChange,
  longMaPeriod,
  onLongMaPeriodChange,
  rsiPeriod,
  onRsiPeriodChange,
}: IndicatorControlsProps) {
  return (
    <div className="flex flex-wrap gap-4">
      <PeriodInput id="short-ma-period" label="단기 이동평균 기간" value={shortMaPeriod} onChange={onShortMaPeriodChange} />
      <PeriodInput id="long-ma-period" label="장기 이동평균 기간" value={longMaPeriod} onChange={onLongMaPeriodChange} />
      <PeriodInput id="rsi-period" label="RSI 기간" value={rsiPeriod} onChange={onRsiPeriodChange} />
    </div>
  );
}
