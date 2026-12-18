import { describe, expect, it } from "vitest";
import { getAllTopics } from "@/lib/topics";

// Repositories verified to exist with `gh repo view` (GitHub names are case and punctuation
// sensitive: llm_qa_playground and QA_automation_showcase use underscores). The old links with
// hyphens returned 404.
const VERIFIED = new Set([
  "https://github.com/Srotrekl/llm_qa_playground",
  "https://github.com/Srotrekl/QA_automation_showcase",
  "https://github.com/Srotrekl/k6-performance-showcase",
  "https://github.com/Srotrekl/Firefly-III-QA-Automation",
  "https://github.com/Srotrekl/Security-test-suite",
]);

describe("topic relatedRepoUrl", () => {
  it("only points to verified repositories", async () => {
    const topics = await getAllTopics();
    const urls = topics.flatMap((topic) => (topic.relatedRepoUrl ? [topic.relatedRepoUrl] : []));
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(VERIFIED, url).toContain(url);
  });
});
