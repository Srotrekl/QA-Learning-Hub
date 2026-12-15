"use client";

import { useCallback, useEffect, useState } from "react";
import { EXERCISES } from "@/lib/labs/sql/exercises";
import {
  EMPTY_PROGRESS,
  parseSqlLabProgress,
  serializeSqlLabProgress,
  SQL_LAB_STORAGE_KEY,
  type SqlLabProgress,
} from "@/lib/labs/sql/progress";

const KNOWN_IDS = EXERCISES.map((exercise) => exercise.id);

function load(): SqlLabProgress {
  try {
    return parseSqlLabProgress(localStorage.getItem(SQL_LAB_STORAGE_KEY), KNOWN_IDS);
  } catch {
    return EMPTY_PROGRESS;
  }
}

function save(progress: SqlLabProgress): void {
  try {
    localStorage.setItem(SQL_LAB_STORAGE_KEY, serializeSqlLabProgress(progress));
  } catch {
    // storage full or blocked: progress just stays in memory
  }
}

export function useSqlLabProgress() {
  const [progress, setProgress] = useState<SqlLabProgress>(EMPTY_PROGRESS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setProgress(load());
    setLoaded(true);
  }, []);

  const update = useCallback((change: (previous: SqlLabProgress) => SqlLabProgress) => {
    setProgress((previous) => {
      const next = change(previous);
      if (next !== previous) save(next);
      return next;
    });
  }, []);

  const markSolved = useCallback(
    (id: string) =>
      update((p) => (p.solved.includes(id) ? p : { ...p, solved: [...p.solved, id] })),
    [update]
  );

  const setHints = useCallback(
    (id: string, count: number) =>
      update((p) =>
        (p.hints[id] ?? 0) >= count ? p : { ...p, hints: { ...p.hints, [id]: count } }
      ),
    [update]
  );

  return { progress, loaded, markSolved, setHints };
}
