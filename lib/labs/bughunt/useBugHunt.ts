"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { StoredReport } from "@/lib/labs/bughunt/report";
import {
  addReport,
  BUG_HUNT_STORAGE_KEY,
  EMPTY_BUG_HUNT,
  foundBugs,
  parseBugHunt,
  serializeBugHunt,
  type BugHuntProgress,
} from "@/lib/labs/bughunt/storage";

export function useBugHunt() {
  const [progress, setProgress] = useState<BugHuntProgress>(EMPTY_BUG_HUNT);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      setProgress(parseBugHunt(localStorage.getItem(BUG_HUNT_STORAGE_KEY)));
    } catch {
      setProgress(EMPTY_BUG_HUNT);
    }
    setLoaded(true);
  }, []);

  /** Returns an error code when a storage limit prevents saving, otherwise null. */
  const save = useCallback(
    (report: StoredReport): "too-many-reports" | "too-large" | null => {
      const result = addReport(progress, report);
      if (!result.ok) return result.reason;
      setProgress(result.progress);
      try {
        localStorage.setItem(BUG_HUNT_STORAGE_KEY, serializeBugHunt(result.progress));
      } catch {
        // storage full or blocked: the report stays in memory for this visit
      }
      return null;
    },
    [progress]
  );

  const found = useMemo(() => foundBugs(progress), [progress]);
  return { reports: progress.reports, found, loaded, save };
}
