"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useStockSearch } from "@/hooks/useStockSearch";

interface StockCodeFormProps {
  onSubmit: (code: string) => void;
  isLoading: boolean;
}

export function StockCodeForm({ onSubmit, isLoading }: StockCodeFormProps) {
  const [inputValue, setInputValue] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const { results, search } = useStockSearch();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function selectSuggestion(code: string) {
    setInputValue(code);
    setShowSuggestions(false);
    onSubmit(code);
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = inputValue.trim();
        if (trimmed) {
          setShowSuggestions(false);
          onSubmit(trimmed);
        }
      }}
      className="flex items-end gap-2"
    >
      <Field>
        <FieldContent>
          <FieldLabel htmlFor="stock-code">종목코드</FieldLabel>
          <div ref={containerRef} className="relative">
            <Input
              id="stock-code"
              name="stock-code"
              autoComplete="off"
              placeholder="예: 005930 또는 삼성전자"
              value={inputValue}
              onChange={(event) => {
                const value = event.target.value;
                setInputValue(value);
                setShowSuggestions(true);
                search(value);
              }}
              onFocus={() => setShowSuggestions(true)}
            />
            {showSuggestions && results.length > 0 && (
              <ul
                data-testid="stock-suggestions"
                className="absolute z-10 mt-1 max-h-60 w-full min-w-56 overflow-auto rounded-lg border border-border bg-popover p-1 shadow-md"
              >
                {results.map((r) => (
                  <li key={r.code}>
                    <button
                      type="button"
                      className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                      onClick={() => selectSuggestion(r.code)}
                    >
                      {r.name} ({r.code})
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {showSuggestions && results.length === 0 && inputValue.trim().length > 0 && (
              <div
                data-testid="stock-suggestions-empty"
                className="absolute z-10 mt-1 w-full min-w-56 rounded-lg border border-border bg-popover p-2 text-center text-sm text-muted-foreground shadow-md"
              >
                일치하는 종목이 없습니다
              </div>
            )}
          </div>
        </FieldContent>
      </Field>
      <Button type="submit" disabled={isLoading || inputValue.trim().length === 0}>
        조회
      </Button>
    </form>
  );
}
