import { lessons, type LessonJobOptionsJson } from "@oku/db";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  isGenerationOptionsError,
  parseGenerationOptions,
} from "@/lib/generation-options";
import {
  bundleToWorkspace,
  enqueueLessonJob,
  writeMaterialSnapshot,
  hasActiveJob,
  loadLessonBundle,
  teacherCanMutate,
} from "@/lib/lesson-service";
import {
  clampDeliverableCount,
  DEFAULT_HOMEWORK_COUNT,
  DEFAULT_QUIZ_COUNT,
  DEFAULT_SLIDE_COUNT,
} from "@/lib/lesson-studio";
import { requireUser } from "@/lib/user-session";

interface RouteContext {
  params: Promise<{ id: string }>;
}

interface MaterialsBody {
  model?: unknown;
  instruction?: unknown;
  materialsOptions?: {
    rebuildSlides?: unknown;
    rebuildQuiz?: unknown;
    rebuildHomework?: unknown;
    slideCount?: unknown;
    quizCount?: unknown;
    homeworkCount?: unknown;
    replaceTeacherEdits?: unknown;
  };
}

const parseJobOptions = (
  raw: MaterialsBody["materialsOptions"],
): LessonJobOptionsJson | null => {
  if (!raw || typeof raw !== "object") return null;
  const asBool = (value: unknown, fallback: boolean): boolean =>
    typeof value === "boolean" ? value : fallback;
  const asCount = (value: unknown, fallback: number): number =>
    clampDeliverableCount(
      typeof value === "number" ? value : fallback,
      fallback,
    );
  return {
    rebuildSlides: asBool(raw.rebuildSlides, true),
    rebuildQuiz: asBool(raw.rebuildQuiz, true),
    rebuildHomework: asBool(raw.rebuildHomework, true),
    slideCount: asCount(raw.slideCount, DEFAULT_SLIDE_COUNT),
    quizCount: asCount(raw.quizCount, DEFAULT_QUIZ_COUNT),
    homeworkCount: asCount(raw.homeworkCount, DEFAULT_HOMEWORK_COUNT),
    replaceTeacherEdits: asBool(raw.replaceTeacherEdits, false),
  };
};

export const POST = async (
  request: Request,
  context: RouteContext,
): Promise<NextResponse> => {
  const auth = await requireUser(request, "teacher");
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const bundle = await loadLessonBundle(id);
  if (!bundle || !teacherCanMutate(bundle.lesson, auth.user.id)) {
    return NextResponse.json(
      {
        error: bundle?.lesson.isSample
          ? "Sample lesson is read-only"
          : "Lesson not found",
      },
      { status: bundle ? 403 : 404 },
    );
  }

  if ((bundle.lesson.planBlocks?.length ?? 0) === 0) {
    return NextResponse.json({ error: "Approve a plan first" }, { status: 400 });
  }

  if (await hasActiveJob(id)) {
    return NextResponse.json(
      { error: "Wait for the current generation job to finish" },
      { status: 409 },
    );
  }

  const raw = (await request.json().catch(() => ({}))) as MaterialsBody;
  const options = parseGenerationOptions(raw);
  if (isGenerationOptionsError(options)) {
    return NextResponse.json(
      { error: options.error },
      { status: options.status },
    );
  }

  const jobOptions = parseJobOptions(raw.materialsOptions);
  const db = getDb();

  if (jobOptions) {
    const deliverables = {
      ...bundle.lesson.deliverables,
      slideCount: jobOptions.slideCount,
      quizCount: jobOptions.quizCount,
      homeworkCount: jobOptions.homeworkCount,
    };
    await db
      .update(lessons)
      .set({
        deliverables,
        stage: "generating_materials",
        updatedAt: new Date(),
      })
      .where(eq(lessons.id, id));
  } else {
    await db
      .update(lessons)
      .set({ stage: "generating_materials", updatedAt: new Date() })
      .where(eq(lessons.id, id));
  }

  await writeMaterialSnapshot(id);
  await enqueueLessonJob(id, "materials", {
    model: options.model,
    instruction: options.instruction,
    jobOptions,
  });

  const updated = await loadLessonBundle(id);
  return NextResponse.json({
    lesson: updated ? bundleToWorkspace(updated) : null,
  });
};
