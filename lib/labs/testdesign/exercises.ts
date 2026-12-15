import "@/lib/zod-config";
import content from "@/content/labs/test-design/exercises.json";
import { EXERCISE_DEFS, type ExerciseDef } from "@/lib/labs/testdesign/analyze";
import { exercisesContentSchema, type ExerciseText } from "@/lib/labs/testdesign/schemas";

export type Exercise = ExerciseText & ExerciseDef;

// The texts are validated when the module loads, so a broken content file fails the build.
const parsed = exercisesContentSchema.parse(content);

export const EXERCISES: Exercise[] = [...parsed.exercises]
  .sort((a, b) => a.order - b.order)
  .map((text) => ({ ...text, ...EXERCISE_DEFS[text.id] }));
