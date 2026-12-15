import exercisesJson from "@/content/labs/sql/exercises.json";
import schemaJson from "@/content/labs/sql/schema.json";
import {
  exerciseListSchema,
  schemaInfoSchema,
  type Exercise,
  type SchemaInfo,
} from "@/lib/labs/sql/schemas";

// Validated once at module load. A malformed content file fails the build/tests, not the user.
export const EXERCISES: Exercise[] = exerciseListSchema.parse(exercisesJson);
export const SCHEMA_INFO: SchemaInfo = schemaInfoSchema.parse(schemaJson);

export function getExercise(id: string): Exercise | undefined {
  return EXERCISES.find((exercise) => exercise.id === id);
}
