import { getAllTopics } from "@/lib/topics";
import { LabsSection } from "@/components/LabsSection";
import { AnimatedHero, AnimatedTopicGrid, TopicsSectionHeading } from "@/components/HomeAnimations";

export default async function HomePage() {
  const topics = await getAllTopics();

  // Show AI/LLM topic first (differentiator), then the rest
  const sorted = [
    ...topics.filter((t) => t.category === "ai-testing"),
    ...topics.filter((t) => t.category !== "ai-testing"),
  ];

  return (
    <>
      {/* Hero */}
      <section className="py-8 sm:py-12">
        <AnimatedHero />
      </section>

      {/* Labs first: visible in the first screen */}
      <LabsSection />

      {/* Topics grid */}
      <section id="topics" aria-labelledby="topics-heading" className="mt-12">
        <TopicsSectionHeading count={topics.length} />
        <AnimatedTopicGrid topics={sorted} />
      </section>
    </>
  );
}
