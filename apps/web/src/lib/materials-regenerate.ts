import {
  clampDeliverableCount,
  DEFAULT_HOMEWORK_COUNT,
  DEFAULT_QUIZ_COUNT,
  DEFAULT_SLIDE_COUNT,
  type LessonDeliverableFlags,
  type LessonWorkspace,
} from "@/lib/lesson-studio";

export interface MaterialsRegenerateOptions {
  rebuildSlides: boolean;
  rebuildQuiz: boolean;
  rebuildHomework: boolean;
  slideCount: number;
  quizCount: number;
  homeworkCount: number;
  replaceTeacherEdits: boolean;
}

export const defaultMaterialsRegenerateOptions = (
  workspace: Pick<
    LessonWorkspace,
    "deliverables" | "slides" | "questions" | "homework"
  >,
): MaterialsRegenerateOptions => {
  const deliverables = workspace.deliverables;
  return {
    rebuildSlides: Boolean(deliverables.slides) && workspace.slides.length > 0,
    rebuildQuiz:
      Boolean(deliverables.kahootTest) && workspace.questions.length > 0,
    rebuildHomework:
      Boolean(deliverables.homework) && workspace.homework.length > 0,
    slideCount: clampDeliverableCount(
      deliverables.slideCount,
      DEFAULT_SLIDE_COUNT,
    ),
    quizCount: clampDeliverableCount(deliverables.quizCount, DEFAULT_QUIZ_COUNT),
    homeworkCount: clampDeliverableCount(
      deliverables.homeworkCount,
      DEFAULT_HOMEWORK_COUNT,
    ),
    replaceTeacherEdits: false,
  };
};

export const deliverablesFromRegenerateOptions = (
  current: LessonDeliverableFlags,
  options: MaterialsRegenerateOptions,
): LessonDeliverableFlags => ({
  ...current,
  slideCount: options.slideCount,
  quizCount: options.quizCount,
  homeworkCount: options.homeworkCount,
});

export const countTeacherSlides = (
  slides: Array<{ source?: string; id?: string }>,
): number =>
  slides.filter((slide) => {
    if (slide.source === "teacher") return true;
    if (slide.source === "generated") return false;
    const id = slide.id ?? "";
    // Match isLegacyTeacherSlideId: short slide-N ids are generated, not teacher.
    return (
      id.startsWith("slide-up-") ||
      id.startsWith("slide-asset-") ||
      /^slide-\d{10,}$/.test(id)
    );
  }).length;

export const countTeacherQuestions = (
  questions: Array<{ source?: string }>,
): number => questions.filter((item) => item.source === "teacher").length;
