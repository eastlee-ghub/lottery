"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface StockCodeFormProps {
  onSubmit: (code: string) => void;
  isLoading: boolean;
}

export function StockCodeForm({ onSubmit, isLoading }: StockCodeFormProps) {
  const [code, setCode] = useState("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = code.trim();
        if (trimmed) onSubmit(trimmed);
      }}
      className="flex items-end gap-2"
    >
      <Field>
        <FieldContent>
          <FieldLabel htmlFor="stock-code">종목코드</FieldLabel>
          <Input
            id="stock-code"
            name="stock-code"
            placeholder="예: 005930"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </FieldContent>
      </Field>
      <Button type="submit" disabled={isLoading || code.trim().length === 0}>
        조회
      </Button>
    </form>
  );
}
