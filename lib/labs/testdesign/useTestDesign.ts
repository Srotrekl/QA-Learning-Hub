"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ExerciseId, TestCase } from "@/lib/labs/testdesign/schemas";
import {
  casesOf,
  EMPTY_TEST_DESIGN,
  parseTestDesign,
  serializeTestDesign,
  solvedSet,
  TEST_DESIGN_STORAGE_KEY,
  withCases,
  withPassed,
  type TestDesignProgress,
} from "@/lib/labs/testdesign/storage";

export function useTestDesign() {
  const [progress, setProgress] = useState<TestDesignProgress>(EMPTY_TEST_DESIGN);
  const [loaded, setLoaded] = useState(false);
  const dirty = useRef(false);

  useEffect(() => {
    try {
      setProgress(parseTestDesign(localStorage.getItem(TEST_DESIGN_STORAGE_KEY)));
    } catch {
      setProgress(EMPTY_TEST_DESIGN);
    }
    setLoaded(true);
  }, []);

  // Write only after a change made by the learner, never right after loading.
  useEffect(() => {
    if (!dirty.current) return;
    try {
      localStorage.setItem(TEST_DESIGN_STORAGE_KEY, serializeTestDesign(progress));
    } catch {
      // storage full or blocked: progress stays in memory for this visit
    }
  }, [progress]);

  const setCases = useCallback((id: ExerciseId, cases: TestCase[]) => {
    dirty.current = true;
    setProgress((current) => withCases(current, id, cases));
  }, []);

  const markPassed = useCallback((id: ExerciseId) => {
    dirty.current = true;
    setProgress((current) => withPassed(current, id));
  }, []);

  const solved = useMemo(() => solvedSet(progress), [progress]);
  const getCases = useCallback((id: ExerciseId) => casesOf(progress, id), [progress]);
  return { loaded, solved, getCases, setCases, markPassed };
}
