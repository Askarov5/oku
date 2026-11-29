"use client";

import { Button, ThemeShell, buttonClasses } from "@oku/ui";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { KeyboardEvent, ReactElement } from "react";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  AccountAuthForm,
  type AuthUser,
} from "@/components/lessons/account-auth-form";
import {
  HoverLabel,
  LessonAccessControls,
} from "@/components/lessons/lesson-access-controls";
import {
  LessonGenerateDialog,
  type LessonGenerateChoice,
  type LessonGenerateMode,
} from "@/components/lessons/lesson-generate-dialog";
import {
  BookOpenIcon,
  DocumentIcon,
  ExternalLinkIcon,
  PlayIcon,
  SlidesIcon,
  TrophyIcon,
} from "@/components/lessons/lesson-icons";
import { LessonStudioRail } from "@/components/lessons/lesson-studio-rail";
import { LessonStudioPlanPanel } from "@/components/lessons/lesson-studio-plan-panel";
import {
  SegmentedTabs,
  type SegmentedTabItem,
} from "@/components/segmented-tabs";
import type {
  LessonAccess,
  LessonDeliverableFlags,
  LessonListItem,
  LessonPlanBlock,
  LessonSetupDraft,
  LessonWorkspace,
  StudioBookOption,
  StudioTab,
  StudioWorkflowStage,
} from "@/lib/lesson-studio";
import {
  DEFAULT_HOMEWORK_COUNT,
  DEFAULT_QUIZ_COUNT,
  DEFAULT_SLIDE_COUNT,
  SAMPLE_STUDIO_BOOKS,
  clearStudioOpened,
  defaultAudienceForBook,
  isStudioOpened,
  markStudioOpened,
  stageToUrlParam,
  tabToUrlParam,
  urlParamToStage,
  urlParamToTab,
} from "@/lib/lesson-studio";

const stageLoading = (): ReactElement => (
  <p className="text-sm text-[var(--text-secondary)]">Loading…</p>
);

const LessonSetupView = dynamic(
  () =>
    import("@/components/lessons/lesson-setup-view").then(
      (mod) => mod.LessonSetupView,
    ),
  { loading: stageLoading },
);

const LessonPlanReview = dynamic(
  () =>
    import("@/components/lessons/lesson-plan-review").then(
      (mod) => mod.LessonPlanReview,
    ),
  { loading: stageLoading },
);

const LessonPreviewView = dynamic(
  () =>
    import("@/components/lessons/lesson-preview-view").then(
      (mod) => mod.LessonPreviewView,
    ),
  { loading: stageLoading },
);

const LessonBookPanel = dynamic(
  () =>
    import("@/components/lessons/lesson-book-panel").then(
      (mod) => mod.LessonBookPanel,
    ),
  { loading: stageLoading },
);

const LessonSlidesPanel = dynamic(
  () =>
    import("@/components/lessons/lesson-slides-panel").then(
      (mod) => mod.LessonSlidesPanel,
    ),
  { loading: stageLoading },
);

const LessonKahootPanel = dynamic(
  () =>
    import("@/components/lessons/lesson-kahoot-panel").then(
      (mod) => mod.LessonKahootPanel,
    ),
  { loading: stageLoading },
);

const LessonHomeworkPanel = dynamic(
  () =>
    import("@/components/lessons/lesson-homework-panel").then(
      (mod) => mod.LessonHomeworkPanel,
    ),
  { loading: stageLoading },
);

const TeachPresenterModal = dynamic(
  () =>
    import("@/components/lessons/teach-presenter-modal").then(
      (mod) => mod.TeachPresenterModal,
    ),
);

type StudioSaveSection = "slides" | "questions" | "homework";

interface StudioSectionDirty {
  slides: boolean;
  questions: boolean;
  homework: boolean;
}

const CLEAN_SECTIONS: StudioSectionDirty = {
  slides: false,
  questions: false,
  homework: false,
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });

const toListItem = (lesson: LessonWorkspace): LessonListItem => ({
  id: lesson.id,
  title: lesson.title,
  access: lesson.access,
  isSample: Boolean(lesson.isSample),
  bookTitle: lesson.bookTitle,
  amountOfLessons: lesson.amountOfLessons,
  minutesPerLesson: lesson.minutesPerLesson,
  stage: lesson.stage,
  slideCount: lesson.slides.length,
  questionCount: lesson.questions.length,
  homeworkCount: lesson.homework.length,
  updatedAt: lesson.updatedAt,
});

/** Fingerprint used only when a save starts, to detect edits mid-request. */
const sectionFingerprint = (
  lesson: LessonWorkspace,
  section: StudioSaveSection,
): string => {
  if (section === "slides") return JSON.stringify(lesson.slides ?? []);
  if (section === "questions") return JSON.stringify(lesson.questions ?? []);
  return JSON.stringify(lesson.homework ?? []);
};

const initialSetupForBooks = (
  books: StudioBookOption[],
  bookIdParam: string | null,
  unitParam: string | null,
): LessonSetupDraft => {
  const matchedBook =
    (bookIdParam ? books.find((b) => b.id === bookIdParam) : null) ?? books[0]!;
  const parsedUnit = unitParam ? Math.max(0, Number(unitParam) - 1) : 0;
  const safeUnit = parsedUnit < matchedBook.units.length ? parsedUnit : 0;

  return {
    bookId: matchedBook.id,
    unitIndex: safeUnit,
    audience: defaultAudienceForBook(matchedBook),
    audienceTouched: false,
    amountOfLessons: 1,
    minutesPerLesson: 45,
    creativeAngle: "",
    deliverables: {
      slides: true,
      kahootTest: true,
      homework: true,
      slideCount: DEFAULT_SLIDE_COUNT,
      quizCount: DEFAULT_QUIZ_COUNT,
      homeworkCount: DEFAULT_HOMEWORK_COUNT,
    },
    attachments: [],
  };
};

const LessonStudioContent = (): ReactElement => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const bookIdParam = searchParams.get("bookId");
  const unitParam = searchParams.get("unit");
  const lessonParam = searchParams.get("lesson");
  const stageParam = searchParams.get("stage");
  const tabParam = searchParams.get("tab");
  const slideParam = searchParams.get("slide");

  const [teacher, setTeacher] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [books, setBooks] = useState<StudioBookOption[]>(SAMPLE_STUDIO_BOOKS);
  const [lessons, setLessons] = useState<LessonWorkspace[]>([]);
  const [lessonList, setLessonList] = useState<LessonListItem[]>([]);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(
    lessonParam,
  );
  const [setupDraft, setSetupDraft] = useState<LessonSetupDraft>(() =>
    initialSetupForBooks(SAMPLE_STUDIO_BOOKS, bookIdParam, unitParam),
  );
  const [studioTab, setStudioTab] = useState<StudioTab>(
    () => urlParamToTab(tabParam) ?? "book",
  );
  const [slideIndex, setSlideIndex] = useState(() => {
    const parsed = slideParam ? Number(slideParam) - 1 : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [generatingMaterials, setGeneratingMaterials] = useState(false);
  const [generateDialog, setGenerateDialog] =
    useState<LessonGenerateMode | null>(null);
  const [presenterOpen, setPresenterOpen] = useState(false);
  const [presenterStart, setPresenterStart] = useState(0);
  const [studioNotice, setStudioNotice] = useState<string | null>(null);
  const [lessonLoadFailed, setLessonLoadFailed] = useState(false);
  const [workflowOverride, setWorkflowOverride] =
    useState<StudioWorkflowStage | null>(() => urlParamToStage(stageParam));
  const [freshLesson, setFreshLesson] = useState(false);
  const [setupNonce, setSetupNonce] = useState(0);
  const [studioOpenedTick, setStudioOpenedTick] = useState(0);
  const urlHydrated = useRef(false);
  const skipUrlLesson = useRef(false);
  const [savingSection, setSavingSection] = useState<StudioSaveSection | null>(
    null,
  );
  const [savedFlashSection, setSavedFlashSection] =
    useState<StudioSaveSection | null>(null);
  const [dirtyTick, setDirtyTick] = useState(0);
  const patchTimers = useRef<Map<string, number>>(new Map());
  /** Pending plan-review fields merged across rapid edits before the debounce fires. */
  const pendingPlanPatches = useRef<
    Map<string, Partial<LessonWorkspace>>
  >(new Map());
  const sectionAutosaveTimers = useRef<Map<string, number>>(new Map());
  const studioDirty = useRef<Map<string, StudioSectionDirty>>(new Map());
  const lessonsRef = useRef<LessonWorkspace[]>([]);
  const savedFlashTimer = useRef<number | null>(null);
  const flushPendingSectionSavesRef = useRef<
    (lessonId: string) => Promise<void>
  >(async () => undefined);

  const markSectionDirty = (
    lessonId: string,
    section: StudioSaveSection,
  ): void => {
    const previous = studioDirty.current.get(lessonId) ?? CLEAN_SECTIONS;
    if (previous[section]) return;
    studioDirty.current.set(lessonId, { ...previous, [section]: true });
    setDirtyTick((value) => value + 1);
  };

  const clearSectionDirty = (
    lessonId: string,
    section: StudioSaveSection,
  ): void => {
    const previous = studioDirty.current.get(lessonId) ?? CLEAN_SECTIONS;
    if (!previous[section]) return;
    studioDirty.current.set(lessonId, { ...previous, [section]: false });
    setDirtyTick((value) => value + 1);
  };

  const normalizeWorkspace = useCallback(
    (lesson: LessonWorkspace): LessonWorkspace => ({
      ...lesson,
      access: lesson.access ?? (lesson.isSample ? "public" : "draft"),
      slides: lesson.slides ?? [],
      questions: lesson.questions ?? [],
      homework: lesson.homework ?? [],
      planBlocks: lesson.planBlocks ?? [],
      leaderboard: lesson.leaderboard ?? [],
      homeworkLeaderboard: lesson.homeworkLeaderboard ?? [],
      attachments: lesson.attachments ?? [],
    }),
    [],
  );

  const refreshLessons = useCallback(async (): Promise<LessonListItem[]> => {
    let res: Response;
    try {
      res = await fetch("/api/lessons");
    } catch {
      throw new Error(
        "Could not load your lessons. Check the connection and try again.",
      );
    }
    if (res.status === 401) {
      setTeacher(null);
      throw new Error("Sign in again to open this lesson.");
    }
    if (!res.ok) {
      throw new Error("Could not load your lessons. Try again.");
    }
    const data = (await res.json()) as { lessons?: LessonListItem[] };
    const items = Array.isArray(data.lessons) ? data.lessons : [];
    setLessonList(items);
    return items;
  }, [setTeacher]);

  useEffect(() => {
    let alive = true;
    const boot = async (): Promise<void> => {
      try {
        const res = await fetch("/api/auth/me");
        if (!alive) return;
        if (!res.ok) {
          setTeacher(null);
          return;
        }
        const data = (await res.json()) as { user?: AuthUser };
        if (data.user?.role === "teacher") {
          setTeacher(data.user);
        } else {
          setTeacher(null);
        }
      } catch {
        if (alive) setTeacher(null);
      } finally {
        if (alive) setAuthChecked(true);
      }
    };
    void boot();
    return () => {
      alive = false;
    };
  }, []);

  const openLessonFromUrl = useCallback(async (): Promise<void> => {
    try {
      const items = await refreshLessons();
      if (skipUrlLesson.current) return;
      setLessonLoadFailed(false);
      if (!lessonParam) {
        setStudioNotice(null);
        return;
      }
      const match = items.find((item) => item.id === lessonParam);
      if (!match) {
        setActiveLessonId(null);
        setWorkflowOverride(null);
        setStudioNotice(
          "This lesson is no longer available. Start a new one below, or open a saved lesson.",
        );
        return;
      }
      setStudioNotice(null);
      setActiveLessonId(match.id);
      const detail = await fetch(`/api/lessons/${match.id}`);
      if (skipUrlLesson.current) return;
      const payload = detail.ok
        ? ((await detail.json()) as { lesson?: LessonWorkspace })
        : null;
      if (!payload?.lesson) {
        setLessonLoadFailed(true);
        setStudioNotice("Could not load this lesson. Try again.");
      } else {
        const normalized = normalizeWorkspace(payload.lesson);
        setLessons((prev) => [
          normalized,
          ...prev.filter((item) => item.id !== normalized.id),
        ]);
      }
      const stageFromUrl = urlParamToStage(stageParam);
      if (stageFromUrl === "studio") {
        markStudioOpened(match.id);
        setStudioOpenedTick((value) => value + 1);
      }
      if (stageFromUrl) {
        setWorkflowOverride(stageFromUrl);
      }
      const tabFromUrl = urlParamToTab(tabParam);
      if (tabFromUrl) setStudioTab(tabFromUrl);
      if (slideParam) {
        const parsed = Number(slideParam) - 1;
        if (Number.isFinite(parsed) && parsed >= 0) {
          setSlideIndex(parsed);
        }
      }
    } catch (error) {
      setLessonLoadFailed(true);
      setStudioNotice(
        error instanceof Error
          ? error.message
          : "Could not load your lessons. Check the connection and try again.",
      );
    }
  }, [lessonParam, normalizeWorkspace, refreshLessons, slideParam, stageParam, tabParam]);

  useEffect(() => {
    if (!teacher || urlHydrated.current) return;
    let alive = true;
    const load = async (): Promise<void> => {
      await openLessonFromUrl();
      if (alive) urlHydrated.current = true;
    };
    void load();
    return () => {
      alive = false;
    };
  }, [teacher, openLessonFromUrl]);

  useEffect(() => {
    let active = true;
    const loadCatalog = async (): Promise<void> => {
      try {
        const res = await fetch("/api/lessons/catalog");
        if (!res.ok || !active) return;
        const data = (await res.json()) as { books?: StudioBookOption[] };
        if (!active || !Array.isArray(data.books) || data.books.length === 0) {
          return;
        }
        setBooks(data.books);
        if (bookIdParam) {
          setSetupDraft(initialSetupForBooks(data.books, bookIdParam, unitParam));
        }
      } catch {
        // Keep sample catalog when offline.
      }
    };
    void loadCatalog();
    return () => {
      active = false;
    };
  }, [bookIdParam, unitParam]);

  const activeWorkspace =
    lessons.find((item) => item.id === activeLessonId) ?? null;

  lessonsRef.current = lessons;

  const upsertLesson = (lesson: LessonWorkspace): void => {
    const normalized = normalizeWorkspace(lesson);
    setLessons((prev) => {
      const without = prev.filter((item) => item.id !== normalized.id);
      return [normalized, ...without];
    });
    const item = toListItem(normalized);
    setLessonList((prev) => [
      item,
      ...prev.filter((row) => row.id !== item.id),
    ]);
  };

  const pollLessonUntil = async (
    lessonId: string,
    done: (lesson: LessonWorkspace) => boolean,
    /** Materials fan out many LLM calls; allow ~10 minutes before soft-timeout. */
    maxAttempts = 90,
  ): Promise<LessonWorkspace | null> => {
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      await sleep(attempt === 0 ? 600 : 1500);
      const res = await fetch(`/api/lessons/${lessonId}`);
      if (!res.ok) continue;
      const data = (await res.json()) as { lesson?: LessonWorkspace };
      if (!data.lesson) continue;
      upsertLesson(data.lesson);
      if (done(data.lesson)) return data.lesson;
      if (data.lesson.dbStage === "failed" || data.lesson.stage === "failed") {
        setStudioNotice(data.lesson.jobError ?? "Generation failed");
        return data.lesson;
      }
    }
    setStudioNotice(
      "Still generating in the background. Preview will unlock when materials are ready — you can stay on this page.",
    );
    return null;
  };

  const openPreviewFromLesson = useCallback((_lesson: LessonWorkspace): void => {
    setWorkflowOverride("preview");
    setStudioNotice(null);
    setStudioTab("book");
  }, []);

  const handleGeneratePlan = (choice: LessonGenerateChoice): void => {
    const book = books.find((item) => item.id === setupDraft.bookId) ?? books[0];
    const unit = book?.units[setupDraft.unitIndex] ?? book?.units[0];
    if (!book || !unit) {
      setStudioNotice("Choose a book and a unit before generating a lesson plan.");
      setGenerateDialog(null);
      return;
    }

    setStudioNotice(null);
    setGeneratingPlan(true);
    void (async () => {
      try {
        const res = await fetch("/api/lessons", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookId: book.id,
            unitId: unit.id,
            unitIndex: setupDraft.unitIndex,
            audience: setupDraft.audience.trim() || defaultAudienceForBook(book),
            amountOfLessons: setupDraft.amountOfLessons,
            minutesPerLesson: setupDraft.minutesPerLesson,
            creativeAngle: setupDraft.creativeAngle,
            deliverables: setupDraft.deliverables,
            attachments: setupDraft.attachments,
            model: choice.model,
            ...(choice.instruction ? { instruction: choice.instruction } : {}),
          }),
        });
        const data = (await res.json()) as {
          lesson?: LessonWorkspace;
          error?: string;
        };
        if (!res.ok || !data.lesson) {
          setStudioNotice(data.error ?? "Could not start plan generation");
          return;
        }
        setGenerateDialog(null);
        upsertLesson(data.lesson);
        setActiveLessonId(data.lesson.id);
        const finished = await pollLessonUntil(
          data.lesson.id,
          (lesson) =>
            lesson.stage === "review_plan" || lesson.dbStage === "review_plan",
        );
        if (finished?.jobError) {
          setStudioNotice(finished.jobError);
        }
      } catch {
        setStudioNotice("Network error while generating the plan");
      } finally {
        setGeneratingPlan(false);
      }
    })();
  };

  const handleRegeneratePlan = (choice: LessonGenerateChoice): void => {
    if (!activeWorkspace || activeWorkspace.isSample) return;
    setGeneratingPlan(true);
    setStudioNotice(null);
    void (async () => {
      try {
        const res = await fetch(`/api/lessons/${activeWorkspace.id}/plan`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: choice.model,
            ...(choice.instruction ? { instruction: choice.instruction } : {}),
          }),
        });
        const data = (await res.json()) as {
          lesson?: LessonWorkspace;
          error?: string;
        };
        if (!res.ok || !data.lesson) {
          setStudioNotice(data.error ?? "Could not regenerate the plan");
          return;
        }
        setGenerateDialog(null);
        upsertLesson(data.lesson);
        const finished = await pollLessonUntil(
          activeWorkspace.id,
          (lesson) =>
            lesson.stage === "review_plan" || lesson.dbStage === "review_plan",
        );
        if (finished?.jobError) {
          setStudioNotice(finished.jobError);
        }
      } catch {
        setStudioNotice("Network error while regenerating the plan");
      } finally {
        setGeneratingPlan(false);
      }
    })();
  };

  const handleGenerateMaterials = (
    choice: LessonGenerateChoice,
    options: { openPreview: boolean },
  ): void => {
    if (!activeWorkspace || activeWorkspace.isSample) return;
    setGeneratingMaterials(true);
    setStudioNotice(null);
    void (async () => {
      try {
        await flushPendingSectionSavesRef.current(activeWorkspace.id);
        const deliverables = choice.materialsOptions
          ? {
              ...activeWorkspace.deliverables,
              slideCount: choice.materialsOptions.slideCount,
              quizCount: choice.materialsOptions.quizCount,
              homeworkCount: choice.materialsOptions.homeworkCount,
            }
          : activeWorkspace.deliverables;
        // Persist plan edits before enqueueing materials.
        await fetch(`/api/lessons/${activeWorkspace.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            planBlocks: activeWorkspace.planBlocks,
            deliverables,
          }),
        });
        const res = await fetch(`/api/lessons/${activeWorkspace.id}/materials`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: choice.model,
            ...(choice.instruction ? { instruction: choice.instruction } : {}),
            ...(choice.materialsOptions
              ? { materialsOptions: choice.materialsOptions }
              : {}),
          }),
        });
        const data = (await res.json()) as {
          lesson?: LessonWorkspace;
          error?: string;
        };
        if (!res.ok || !data.lesson) {
          setStudioNotice(data.error ?? "Could not start materials generation");
          return;
        }
        setGenerateDialog(null);
        upsertLesson(data.lesson);
        const finished = await pollLessonUntil(
          activeWorkspace.id,
          (lesson) => lesson.stage === "studio" || lesson.dbStage === "studio",
          400,
        );
        if (finished) {
          if (options.openPreview) {
            openPreviewFromLesson(finished);
          } else {
            setWorkflowOverride("studio");
          }
          if (finished.jobError) setStudioNotice(finished.jobError);
        }
      } catch {
        setStudioNotice("Network error while building materials");
      } finally {
        setGeneratingMaterials(false);
      }
    })();
  };

  const confirmGenerate = (choice: LessonGenerateChoice): void => {
    if (!generateDialog) return;
    if (generateDialog === "plan") {
      handleGeneratePlan(choice);
      return;
    }
    if (generateDialog === "regenerate-plan") {
      handleRegeneratePlan(choice);
      return;
    }
    handleGenerateMaterials(choice, {
      openPreview: generateDialog === "materials",
    });
  };

  /** If the active poll gave up early, keep soft-polling until materials land. */
  useEffect(() => {
    if (!activeWorkspace) return;
    const waiting =
      activeWorkspace.stage === "generating_materials" ||
      activeWorkspace.stage === "generating_plan";
    if (!waiting || generatingMaterials || generatingPlan) return;

    let alive = true;
    const sync = async (): Promise<void> => {
      try {
        const res = await fetch(`/api/lessons/${activeWorkspace.id}`);
        if (!res.ok || !alive) return;
        const data = (await res.json()) as { lesson?: LessonWorkspace };
        if (!alive || !data.lesson) return;
        upsertLesson(data.lesson);
        if (
          data.lesson.stage === "studio" ||
          data.lesson.dbStage === "studio"
        ) {
          openPreviewFromLesson(data.lesson);
          return;
        }
        if (
          data.lesson.stage === "review_plan" ||
          data.lesson.dbStage === "review_plan"
        ) {
          setStudioNotice(null);
          setWorkflowOverride("review_plan");
        }
        if (data.lesson.stage === "failed" || data.lesson.dbStage === "failed") {
          setStudioNotice(data.lesson.jobError ?? "Generation failed");
        }
      } catch {
        // Ignore offline blips; interval retries.
      }
    };

    void sync();
    const timer = window.setInterval(() => {
      void sync();
    }, 3000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [
    activeWorkspace?.id,
    activeWorkspace?.stage,
    generatingMaterials,
    generatingPlan,
    openPreviewFromLesson,
  ]);

  const patchWorkspace = (
    lessonId: string,
    patch: Partial<LessonWorkspace>,
  ): void => {
    if (patch.slides !== undefined) markSectionDirty(lessonId, "slides");
    if (patch.questions !== undefined) markSectionDirty(lessonId, "questions");
    if (patch.homework !== undefined) markSectionDirty(lessonId, "homework");
    setLessons((prev) =>
      prev.map((item) => {
        if (item.id !== lessonId) return item;
        const next = normalizeWorkspace({
          ...item,
          ...patch,
          updatedAt: new Date().toISOString(),
        });
        // Partial patches must not clobber arrays with undefined.
        if (patch.slides === undefined) next.slides = item.slides ?? [];
        if (patch.questions === undefined) next.questions = item.questions ?? [];
        if (patch.homework === undefined) next.homework = item.homework ?? [];
        if (patch.planBlocks === undefined) {
          next.planBlocks = item.planBlocks ?? [];
        }
        return next;
      }),
    );
  };

  /** Debounced remote save for plan-review edits (title, plan blocks, deliverables). */
  const patchWorkspaceRemote = (
    lessonId: string,
    patch: Partial<LessonWorkspace>,
  ): void => {
    patchWorkspace(lessonId, patch);
    const merged = {
      ...(pendingPlanPatches.current.get(lessonId) ?? {}),
      ...patch,
    };
    pendingPlanPatches.current.set(lessonId, merged);
    const existing = patchTimers.current.get(lessonId);
    if (existing) window.clearTimeout(existing);
    const handle = window.setTimeout(() => {
      patchTimers.current.delete(lessonId);
      const body = pendingPlanPatches.current.get(lessonId) ?? {};
      pendingPlanPatches.current.delete(lessonId);
      void fetch(`/api/lessons/${lessonId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: body.title,
          planBlocks: body.planBlocks,
          deliverables: body.deliverables,
          creativeAngle: body.creativeAngle,
          audience: body.audience,
        }),
      }).then(async (res) => {
        if (!res.ok) {
          const data = (await res.json()) as { error?: string };
          setStudioNotice(data.error ?? "Could not save edits");
          return;
        }
        const data = (await res.json()) as { lesson?: LessonWorkspace };
        if (data.lesson) upsertLesson(data.lesson);
      });
    }, 500);
    patchTimers.current.set(lessonId, handle);
  };

  const sectionAutosaveKey = (
    lessonId: string,
    section: StudioSaveSection,
  ): string => `${lessonId}:${section}`;

  const scheduleSectionAutosave = (
    lessonId: string,
    section: StudioSaveSection,
  ): void => {
    const key = sectionAutosaveKey(lessonId, section);
    const existing = sectionAutosaveTimers.current.get(key);
    if (existing) window.clearTimeout(existing);
    const handle = window.setTimeout(() => {
      sectionAutosaveTimers.current.delete(key);
      void saveWorkspaceSection(lessonId, section);
    }, 500);
    sectionAutosaveTimers.current.set(key, handle);
  };

  const flushPendingSectionSaves = async (
    lessonId: string,
  ): Promise<void> => {
    const sections: StudioSaveSection[] = ["slides", "questions", "homework"];
    for (const section of sections) {
      const key = sectionAutosaveKey(lessonId, section);
      const timer = sectionAutosaveTimers.current.get(key);
      if (timer) {
        window.clearTimeout(timer);
        sectionAutosaveTimers.current.delete(key);
      }
    }
    const dirty = studioDirty.current.get(lessonId) ?? CLEAN_SECTIONS;
    for (const section of sections) {
      if (dirty[section]) {
        await saveWorkspaceSection(lessonId, section);
      }
    }
  };
  flushPendingSectionSavesRef.current = flushPendingSectionSaves;

  const saveWorkspaceSection = async (
    lessonId: string,
    section: StudioSaveSection,
  ): Promise<void> => {
    const lesson = lessonsRef.current.find((item) => item.id === lessonId);
    if (!lesson || lesson.isSample) return;

    const key = sectionAutosaveKey(lessonId, section);
    const pending = sectionAutosaveTimers.current.get(key);
    if (pending) {
      window.clearTimeout(pending);
      sectionAutosaveTimers.current.delete(key);
    }

    const fingerprint = sectionFingerprint(lesson, section);
    const body =
      section === "slides"
        ? { slides: lesson.slides }
        : section === "questions"
          ? { questions: lesson.questions }
          : { homework: lesson.homework };

    setSavingSection(section);
    setStudioNotice(null);
    if (savedFlashTimer.current) {
      window.clearTimeout(savedFlashTimer.current);
      savedFlashTimer.current = null;
    }
    setSavedFlashSection(null);

    try {
      const res = await fetch(`/api/lessons/${lessonId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setStudioNotice(data.error ?? "Could not save edits");
        return;
      }
      const data = (await res.json()) as { lesson?: LessonWorkspace };
      const current = lessonsRef.current.find((item) => item.id === lessonId);
      if (
        current &&
        sectionFingerprint(current, section) !== fingerprint
      ) {
        // Teacher kept editing while the request was in flight; leave dirty.
        return;
      }

      if (data.lesson) {
        upsertLesson(data.lesson);
      }
      clearSectionDirty(lessonId, section);
      setSavedFlashSection(section);
      savedFlashTimer.current = window.setTimeout(() => {
        setSavedFlashSection((currentSection) =>
          currentSection === section ? null : currentSection,
        );
        savedFlashTimer.current = null;
      }, 1800);
    } catch {
      setStudioNotice("Network error while saving edits");
    } finally {
      setSavingSection(null);
    }
  };

  const patchStudioSlides = (
    lessonId: string,
    slides: LessonWorkspace["slides"],
  ): void => {
    patchWorkspace(lessonId, { slides });
    scheduleSectionAutosave(lessonId, "slides");
  };

  const markChangedQuizItems = <T extends { id: string; source?: string }>(
    previous: T[],
    next: T[],
  ): T[] => {
    const prevById = new Map(previous.map((item) => [item.id, item]));
    return next.map((item) => {
      if (item.source === "teacher") return item;
      const prior = prevById.get(item.id);
      if (!prior) return { ...item, source: "teacher" as const };
      if (JSON.stringify(prior) !== JSON.stringify(item)) {
        return { ...item, source: "teacher" as const };
      }
      return item;
    });
  };

  const patchStudioQuestions = (
    lessonId: string,
    questions: LessonWorkspace["questions"],
  ): void => {
    const previous =
      lessonsRef.current.find((item) => item.id === lessonId)?.questions ?? [];
    patchWorkspace(lessonId, {
      questions: markChangedQuizItems(previous, questions),
    });
    scheduleSectionAutosave(lessonId, "questions");
  };

  const patchStudioHomework = (
    lessonId: string,
    homework: LessonWorkspace["homework"],
  ): void => {
    const previous =
      lessonsRef.current.find((item) => item.id === lessonId)?.homework ?? [];
    patchWorkspace(lessonId, {
      homework: markChangedQuizItems(previous, homework),
    });
    scheduleSectionAutosave(lessonId, "homework");
  };

  const updatePlanBlock = (
    blockId: string,
    patch: Partial<LessonPlanBlock>,
  ): void => {
    if (!activeWorkspace || activeWorkspace.isSample) return;
    const planBlocks = activeWorkspace.planBlocks.map((block) =>
      block.id === blockId ? { ...block, ...patch } : block,
    );
    patchWorkspaceRemote(activeWorkspace.id, { planBlocks });
  };

  const replacePlanBlocks = (planBlocks: LessonPlanBlock[]): void => {
    if (!activeWorkspace || activeWorkspace.isSample) return;
    patchWorkspaceRemote(activeWorkspace.id, { planBlocks });
  };

  const updateLessonTitle = (title: string): void => {
    if (!activeWorkspace || activeWorkspace.isSample) return;
    patchWorkspaceRemote(activeWorkspace.id, { title });
  };

  useEffect(() => {
    setWorkflowOverride(null);
  }, [activeLessonId]);

  void dirtyTick;
  const activeDirty = activeWorkspace
    ? (studioDirty.current.get(activeWorkspace.id) ?? CLEAN_SECTIONS)
    : CLEAN_SECTIONS;
  const slidesDirty = activeDirty.slides;
  const questionsDirty = activeDirty.questions;
  const homeworkDirty = activeDirty.homework;
  const studioHasUnsavedEdits =
    slidesDirty || questionsDirty || homeworkDirty;

  useEffect(() => {
    if (!studioHasUnsavedEdits) return undefined;
    const warn = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [studioHasUnsavedEdits]);

  useEffect(() => {
    return () => {
      if (savedFlashTimer.current) {
        window.clearTimeout(savedFlashTimer.current);
      }
    };
  }, []);

  const toggleWorkspaceDeliverable = (
    key: "slides" | "kahootTest" | "homework",
  ): void => {
    if (!activeWorkspace || activeWorkspace.isSample) return;
    const deliverables: LessonDeliverableFlags = {
      ...activeWorkspace.deliverables,
      [key]: !activeWorkspace.deliverables[key],
    };
    patchWorkspaceRemote(activeWorkspace.id, { deliverables });
  };

  const updateWorkspaceDeliverableCount = (
    key: "slideCount" | "quizCount" | "homeworkCount",
    value: number,
  ): void => {
    if (!activeWorkspace || activeWorkspace.isSample) return;
    const deliverables: LessonDeliverableFlags = {
      ...activeWorkspace.deliverables,
      [key]: value,
    };
    patchWorkspaceRemote(activeWorkspace.id, { deliverables });
  };

  const openPresenter = (startAt = 0): void => {
    setPresenterStart(startAt);
    setPresenterOpen(true);
  };

  useEffect(() => {
    if (!activeWorkspace || activeWorkspace.questions.length === 0) {
      return undefined;
    }
    let alive = true;
    const syncRemoteQuiz = async (): Promise<void> => {
      try {
        const res = await fetch(
          `/api/lessons/share/${encodeURIComponent(activeWorkspace.shareCode)}`,
        );
        if (!res.ok || !alive) return;
        const data = (await res.json()) as { lesson?: LessonWorkspace };
        if (!alive || !data.lesson) return;
        setLessons((prev) =>
          prev.map((item) =>
            item.id === activeWorkspace.id
              ? { ...item, leaderboard: data.lesson!.leaderboard }
              : item,
          ),
        );
      } catch {
        // Ignore offline errors.
      }
    };
    void syncRemoteQuiz();
    const timer = window.setInterval(() => {
      void syncRemoteQuiz();
    }, 4000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [
    activeWorkspace?.id,
    activeWorkspace?.shareCode,
    activeWorkspace?.questions.length,
  ]);

  const hasStudioMaterials = Boolean(
    activeWorkspace &&
      ((activeWorkspace.slides ?? []).length > 0 ||
        (activeWorkspace.questions ?? []).length > 0 ||
        (activeWorkspace.homework ?? []).length > 0),
  );

  void studioOpenedTick;

  const derivedStage: StudioWorkflowStage = !activeWorkspace
    ? "setup"
    : activeWorkspace.stage === "generating_plan"
      ? "setup"
      : activeWorkspace.stage === "generating_materials"
        ? hasStudioMaterials
          ? isStudioOpened(activeWorkspace.id)
            ? "studio"
            : "preview"
          : "review_plan"
        : activeWorkspace.stage === "failed"
          ? activeWorkspace.planBlocks.length > 0
            ? hasStudioMaterials
              ? isStudioOpened(activeWorkspace.id)
                ? "studio"
                : "preview"
              : "review_plan"
            : "setup"
          : activeWorkspace.stage === "review_plan"
            ? "review_plan"
            : hasStudioMaterials
              ? isStudioOpened(activeWorkspace.id)
                ? "studio"
                : "preview"
              : "review_plan";

  const currentStage: StudioWorkflowStage = workflowOverride ?? derivedStage;

  useEffect(() => {
    if (!teacher || !urlHydrated.current) return;

    const params = new URLSearchParams();
    if (currentStage === "setup" || !activeLessonId) {
      if (!freshLesson && setupDraft.bookId) {
        params.set("bookId", setupDraft.bookId);
        params.set("unit", String(setupDraft.unitIndex + 1));
      }
    } else {
      params.set("lesson", activeLessonId);
      const stage = stageToUrlParam(currentStage);
      if (stage) params.set("stage", stage);
      if (currentStage === "studio") {
        if (studioTab !== "book") {
          params.set("tab", tabToUrlParam(studioTab));
        }
        if (studioTab === "slides" && slideIndex > 0) {
          params.set("slide", String(slideIndex + 1));
        }
      }
    }

    const next = params.toString();
    const current = searchParams.toString();
    if (next === current) return;
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [
    teacher,
    currentStage,
    activeLessonId,
    setupDraft.bookId,
    setupDraft.unitIndex,
    freshLesson,
    studioTab,
    slideIndex,
    pathname,
    router,
    searchParams,
  ]);

  const handleJumpStage = (target: StudioWorkflowStage): void => {
    if (target === "setup") {
      if (activeWorkspace) {
        setFreshLesson(false);
        setSetupDraft({
          bookId: activeWorkspace.bookId,
          unitIndex: activeWorkspace.unitIndex,
          audience: activeWorkspace.audience,
          audienceTouched: true,
          amountOfLessons: activeWorkspace.amountOfLessons,
          minutesPerLesson: activeWorkspace.minutesPerLesson,
          creativeAngle: activeWorkspace.creativeAngle,
          deliverables: activeWorkspace.deliverables,
          attachments: activeWorkspace.attachments,
        });
      }
      setWorkflowOverride(null);
      setActiveLessonId(null);
      return;
    }
    if (!activeWorkspace) return;
    if (target === "preview" && !hasStudioMaterials) return;
    if (target === "studio") {
      if (!hasStudioMaterials) return;
      markStudioOpened(activeWorkspace.id);
      setStudioOpenedTick((value) => value + 1);
    }
    setWorkflowOverride(target);
    setActiveLessonId(activeWorkspace.id);
  };

  const openTeachingStudio = (): void => {
    if (!activeWorkspace) return;
    markStudioOpened(activeWorkspace.id);
    setStudioOpenedTick((value) => value + 1);
    setWorkflowOverride("studio");
  };

  const handleSignOut = async (): Promise<void> => {
    await fetch("/api/auth/logout", { method: "POST" });
    setTeacher(null);
    setLessons([]);
    setLessonList([]);
    studioDirty.current.clear();
    setActiveLessonId(null);
  };

  const handleDeleteLesson = (lessonId: string): void => {
    const target = lessonList.find((item) => item.id === lessonId);
    if (!target || target.isSample) return;
    const confirmed = window.confirm(
      `Delete “${target.title}”? This cannot be undone.`,
    );
    if (!confirmed) return;
    void (async () => {
      const res = await fetch(`/api/lessons/${lessonId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setStudioNotice(data.error ?? "Could not delete lesson");
        return;
      }
      clearStudioOpened(lessonId);
      studioDirty.current.delete(lessonId);
      setLessons((prev) => prev.filter((item) => item.id !== lessonId));
      setLessonList((prev) => prev.filter((item) => item.id !== lessonId));
      if (activeLessonId === lessonId) {
        setActiveLessonId(null);
        setWorkflowOverride(null);
      }
    })();
  };

  const handleAccessChange = async (access: LessonAccess): Promise<void> => {
    if (!activeWorkspace || activeWorkspace.isSample) return;
    let res: Response;
    try {
      res = await fetch(`/api/lessons/${activeWorkspace.id}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access }),
      });
    } catch {
      throw new Error(
        "Could not change the status. Check the connection and try again.",
      );
    }
    const data = (await res.json().catch(() => ({}))) as {
      lesson?: LessonWorkspace;
      error?: string;
    };
    if (res.status === 401) {
      setTeacher(null);
      throw new Error("Sign in again to change who can open this lesson.");
    }
    if (res.status === 404) {
      throw new Error("This lesson is no longer available.");
    }
    if (!res.ok || !data.lesson) {
      throw new Error(
        data.error ?? "Could not change the status. Try again.",
      );
    }
    upsertLesson(data.lesson);
  };

  const rail = (
    <LessonStudioRail
      lessons={lessonList.map((item) =>
        activeWorkspace?.id === item.id ? toListItem(activeWorkspace) : item,
      )}
      activeLessonId={activeLessonId}
      currentStage={currentStage}
      canJumpToPlan={Boolean(activeWorkspace)}
      canJumpToPreview={hasStudioMaterials}
      canJumpToStudio={Boolean(
        hasStudioMaterials &&
          (currentStage === "preview" ||
            currentStage === "studio" ||
            (activeWorkspace !== null && isStudioOpened(activeWorkspace.id))),
      )}
      teacherName={teacher?.displayName ?? null}
      onSignOut={() => {
        void handleSignOut();
      }}
      onStartNew={() => {
        skipUrlLesson.current = true;
        const catalog = books.length > 0 ? books : SAMPLE_STUDIO_BOOKS;
        setFreshLesson(true);
        setWorkflowOverride(null);
        setActiveLessonId(null);
        setSetupDraft(initialSetupForBooks(catalog, null, null));
        setStudioNotice(null);
        setLessonLoadFailed(false);
        setStudioTab("book");
        setSlideIndex(0);
        setSetupNonce((value) => value + 1);
      }}
      onJumpStage={handleJumpStage}
      onSelectLesson={(id) => {
        skipUrlLesson.current = false;
        setFreshLesson(false);
        setWorkflowOverride(null);
        const previousId = activeLessonId;
        void (async () => {
          if (previousId && previousId !== id) {
            await flushPendingSectionSavesRef.current(previousId);
          }
          setActiveLessonId(id);
          setStudioTab("book");
          setSlideIndex(0);
          const res = await fetch(`/api/lessons/${id}`);
          if (!res.ok) return;
          const data = (await res.json()) as { lesson?: LessonWorkspace };
          if (data.lesson) upsertLesson(data.lesson);
        })();
      }}
      onDeleteLesson={handleDeleteLesson}
    />
  );

  if (!authChecked) {
    return (
      <ThemeShell title="Lesson Studio" rail={rail}>
        <p className="text-sm text-[var(--text-secondary)]">Checking account…</p>
      </ThemeShell>
    );
  }

  if (!teacher) {
    return (
      <ThemeShell title="Lesson Studio" rail={rail}>
        <AccountAuthForm
          role="teacher"
          title="Teacher sign-in"
          subtitle="Sign in to generate and keep lessons."
          hint="Students use a separate account on the quiz page."
          onAuthenticated={setTeacher}
        />
      </ThemeShell>
    );
  }

  const lessonPending = Boolean(activeLessonId) && !activeWorkspace;

  const showSetup =
    !lessonPending &&
    (currentStage === "setup" ||
      !activeWorkspace ||
      activeWorkspace.stage === "generating_plan");

  const showPlanReview =
    Boolean(activeWorkspace) &&
    currentStage === "review_plan" &&
    (activeWorkspace?.stage === "generating_materials"
      ? !hasStudioMaterials
      : true);

  const showPreview =
    Boolean(activeWorkspace) &&
    currentStage === "preview" &&
    hasStudioMaterials;

  const showStudio =
    Boolean(activeWorkspace) &&
    currentStage === "studio" &&
    hasStudioMaterials;

  const studioTabItems: SegmentedTabItem[] = activeWorkspace
    ? [
        {
          id: "book",
          icon: <BookOpenIcon />,
          label: "Book",
        },
        ...(activeWorkspace.slides.length > 0
          ? [
              {
                id: "slides",
                icon: <SlidesIcon />,
                label: (
                  <>
                    Slides
                    <span className="font-[family-name:var(--font-mono)] tabular-nums">
                      {activeWorkspace.slides.length}
                    </span>
                  </>
                ),
              },
            ]
          : []),
        {
          id: "plan",
          icon: <DocumentIcon />,
          label: (
            <>
              Plan
              <span className="font-[family-name:var(--font-mono)] tabular-nums">
                {activeWorkspace.planBlocks.length}
              </span>
            </>
          ),
        },
        ...(activeWorkspace.questions.length > 0
          ? [
              {
                id: "kahoot",
                icon: <TrophyIcon />,
                label: (
                  <>
                    Quiz
                    <span className="font-[family-name:var(--font-mono)] tabular-nums">
                      {activeWorkspace.questions.length}
                    </span>
                  </>
                ),
              },
            ]
          : []),
        ...(activeWorkspace.homework.length > 0
          ? [
              {
                id: "homework",
                label: (
                  <>
                    Homework
                    <span className="font-[family-name:var(--font-mono)] tabular-nums">
                      {activeWorkspace.homework.length}
                    </span>
                  </>
                ),
              },
            ]
          : []),
      ]
    : [];

  return (
    <ThemeShell title="Lesson Studio" rail={rail}>
      <p role="status" className="sr-only">
        {generatingPlan
          ? "Generating the lesson plan."
          : generatingMaterials
            ? "Building slides, quiz, and homework."
            : studioNotice ?? ""}
      </p>
      {studioNotice ? (
        <div className="mb-6 flex max-w-lg flex-col items-start gap-2">
          <p className="text-sm font-medium leading-5 text-[var(--status-failed)]">
            {studioNotice}
          </p>
          {lessonLoadFailed ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void openLessonFromUrl();
              }}
            >
              Try again
            </Button>
          ) : null}
        </div>
      ) : null}
      {lessonPending ? (
        <p className="text-sm text-[var(--text-secondary)]">Loading lesson…</p>
      ) : null}
      {showSetup ? (
        <div key={`stage-setup-${setupNonce}`} className="oku-stage-enter">
          <LessonSetupView
            books={books}
            draft={setupDraft}
            generating={generatingPlan || activeWorkspace?.stage === "generating_plan"}
            unitConfirmed={!freshLesson && Boolean(bookIdParam)}
            onChangeDraft={setSetupDraft}
            onUnitSelected={() => setFreshLesson(false)}
            onGeneratePlan={() => setGenerateDialog("plan")}
          />
        </div>
      ) : showPlanReview && activeWorkspace ? (
        <div key={`stage-plan-${activeWorkspace.id}`} className="oku-stage-enter">
          <LessonPlanReview
            workspace={activeWorkspace}
            generatingPlan={
              generatingPlan || activeWorkspace.stage === "generating_plan"
            }
            generatingMaterials={
              generatingMaterials ||
              activeWorkspace.stage === "generating_materials"
            }
            onBackToSetup={() => handleJumpStage("setup")}
            onUpdateTitle={updateLessonTitle}
            onUpdatePlanBlock={updatePlanBlock}
            onReplacePlanBlocks={replacePlanBlocks}
            onToggleDeliverable={toggleWorkspaceDeliverable}
            onUpdateDeliverableCount={updateWorkspaceDeliverableCount}
            onRegeneratePlan={() => setGenerateDialog("regenerate-plan")}
            onGenerateMaterials={() => setGenerateDialog("materials")}
          />
        </div>
      ) : showPreview && activeWorkspace ? (
        <div key={`stage-preview-${activeWorkspace.id}`} className="oku-stage-enter">
          <LessonPreviewView
            workspace={activeWorkspace}
            onBackToPlan={() => handleJumpStage("review_plan")}
            onOpenStudio={openTeachingStudio}
            toolbar={
              <LessonAccessControls
                workspace={activeWorkspace}
                onAccessChange={handleAccessChange}
              />
            }
          />
        </div>
      ) : showStudio && activeWorkspace ? (
        <div key={`stage-studio-${activeWorkspace.id}`} className="oku-stage-enter">
          <header className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 lg:flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {activeWorkspace.isSample ? (
                  <h2 className="text-balance break-words text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
                    {activeWorkspace.title}
                  </h2>
                ) : (
                  <input
                    type="text"
                    aria-label="Lesson title"
                    value={activeWorkspace.title}
                    onChange={(event) => updateLessonTitle(event.target.value)}
                    className="min-w-0 flex-1 border-0 bg-transparent text-balance text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)] outline-none ring-0 focus:ring-0 sm:text-3xl"
                  />
                )}
                {activeWorkspace.isSample ? (
                  <span className="rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-surface)] px-2 py-0.5 font-[family-name:var(--font-mono)] text-xs text-[var(--text-secondary)]">
                    Sample lesson
                  </span>
                ) : null}
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)]">
                <span>{activeWorkspace.bookTitle}</span>
                <span aria-hidden>·</span>
                <span>{activeWorkspace.audience}</span>
                <span aria-hidden>·</span>
                <span>
                  {activeWorkspace.amountOfLessons === 1
                    ? `${activeWorkspace.minutesPerLesson} min`
                    : `${activeWorkspace.amountOfLessons} lessons × ${activeWorkspace.minutesPerLesson} min`}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <LessonAccessControls
                workspace={activeWorkspace}
                onAccessChange={handleAccessChange}
              />
              {!activeWorkspace.isSample ? (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={
                    generatingMaterials ||
                    generatingPlan ||
                    activeWorkspace.stage === "generating_materials" ||
                    activeWorkspace.stage === "generating_plan"
                  }
                  aria-busy={generatingMaterials}
                  onClick={() => setGenerateDialog("regenerate-materials")}
                >
                  {generatingMaterials ||
                  activeWorkspace.stage === "generating_materials"
                    ? "Regenerating…"
                    : "Regenerate materials"}
                </Button>
              ) : null}
              {activeWorkspace.questions.length > 0 &&
              (activeWorkspace.access === "private" ||
                activeWorkspace.access === "public" ||
                activeWorkspace.isSample) ? (
                <HoverLabel panel="Student quiz, opens in a new tab" align="end">
                  <Link
                    href={`/play/${activeWorkspace.shareCode}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Student quiz, opens in a new tab"
                    className={buttonClasses({
                      variant: "ghost",
                      size: "sm",
                      className: "px-2 coarse:min-h-11 coarse:min-w-11",
                    })}
                  >
                    <ExternalLinkIcon />
                  </Link>
                </HoverLabel>
              ) : null}
              {activeWorkspace.slides.length > 0 ? (
                <HoverLabel panel="Start teaching" align="end">
                  <Button
                    size="sm"
                    aria-label="Start teaching"
                    onClick={() => openPresenter(0)}
                  >
                    <PlayIcon />
                    <span className="hidden sm:inline">Teach</span>
                  </Button>
                </HoverLabel>
              ) : null}
            </div>
          </header>

          <SegmentedTabs
            ariaLabel="Lesson materials"
            idPrefix="studio-tab-"
            controls="studio-panel"
            className="-mx-4 mt-4 overflow-x-auto border-b border-[var(--border-hairline)] px-4 pb-3 sm:mx-0 sm:px-0"
            items={studioTabItems}
            value={studioTab}
            onChange={(id) => setStudioTab(id as StudioTab)}
            onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
              const order = studioTabItems.map((item) => item.id as StudioTab);
              const current = Math.max(0, order.indexOf(studioTab));
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
                return;
              }
              event.preventDefault();
              const delta = event.key === "ArrowRight" ? 1 : -1;
              const next =
                order[(current + delta + order.length) % order.length] ?? "book";
              setStudioTab(next);
              window.requestAnimationFrame(() => {
                document.getElementById(`studio-tab-${next}`)?.focus();
              });
            }}
          />

          <div
            id="studio-panel"
            role="tabpanel"
            aria-labelledby={`studio-tab-${studioTab}`}
            className="mt-6"
          >
            {studioTab === "book" ? (
              <LessonBookPanel lessonId={activeWorkspace.id} />
            ) : null}

            {studioTab === "slides" && activeWorkspace.slides.length > 0 ? (
              <LessonSlidesPanel
                slides={activeWorkspace.slides}
                lessonId={activeWorkspace.id}
                lessonTitle={activeWorkspace.title}
                shareCode={activeWorkspace.shareCode}
                access={activeWorkspace.access}
                figures={activeWorkspace.figures}
                hasQuiz={activeWorkspace.questions.length > 0}
                leaderboard={activeWorkspace.leaderboard}
                readOnly={activeWorkspace.isSample}
                dirty={slidesDirty}
                saving={savingSection === "slides"}
                justSaved={savedFlashSection === "slides"}
                selectedIndex={slideIndex}
                onSelectedIndexChange={setSlideIndex}
                onChangeSlides={(slides) =>
                  patchStudioSlides(activeWorkspace.id, slides)
                }
                onAccessChange={(access) =>
                  patchWorkspace(activeWorkspace.id, { access })
                }
                onSave={() =>
                  void saveWorkspaceSection(activeWorkspace.id, "slides")
                }
                onStartTeaching={openPresenter}
              />
            ) : null}

            {studioTab === "plan" ? (
              <LessonStudioPlanPanel
                workspace={activeWorkspace}
                readOnly={activeWorkspace.isSample}
                onUpdatePlanBlock={updatePlanBlock}
                onReplacePlanBlocks={replacePlanBlocks}
              />
            ) : null}

            {studioTab === "kahoot" && activeWorkspace.questions.length > 0 ? (
              <LessonKahootPanel
                shareCode={activeWorkspace.shareCode}
                questions={activeWorkspace.questions}
                leaderboard={activeWorkspace.leaderboard}
                readOnly={activeWorkspace.isSample}
                dirty={questionsDirty}
                saving={savingSection === "questions"}
                justSaved={savedFlashSection === "questions"}
                onChangeQuestions={(questions) =>
                  patchStudioQuestions(activeWorkspace.id, questions)
                }
                onSave={() =>
                  void saveWorkspaceSection(activeWorkspace.id, "questions")
                }
              />
            ) : null}

            {studioTab === "homework" && activeWorkspace.homework.length > 0 ? (
              <LessonHomeworkPanel
                shareCode={activeWorkspace.shareCode}
                lessonTitle={activeWorkspace.title}
                homework={activeWorkspace.homework}
                attempts={activeWorkspace.homeworkLeaderboard}
                readOnly={activeWorkspace.isSample}
                dirty={homeworkDirty}
                saving={savingSection === "homework"}
                justSaved={savedFlashSection === "homework"}
                onChangeHomework={(homework) =>
                  patchStudioHomework(activeWorkspace.id, homework)
                }
                onSave={() =>
                  void saveWorkspaceSection(activeWorkspace.id, "homework")
                }
              />
            ) : null}
          </div>

          {presenterOpen ? (
            <TeachPresenterModal
              open
              lessonId={activeWorkspace.id}
              lessonTitle={activeWorkspace.title}
              minutesPerLesson={activeWorkspace.minutesPerLesson}
              slides={activeWorkspace.slides}
              initialIndex={presenterStart}
              shareCode={activeWorkspace.shareCode}
              access={activeWorkspace.access}
              hasQuiz={activeWorkspace.questions.length > 0}
              leaderboard={activeWorkspace.leaderboard}
              onAccessChange={(access) =>
                patchWorkspace(activeWorkspace.id, { access })
              }
              onClose={() => setPresenterOpen(false)}
            />
          ) : null}
        </div>
      ) : null}
      {generateDialog ? (
        <LessonGenerateDialog
          mode={generateDialog}
          busy={generatingPlan || generatingMaterials}
          initialModel={activeWorkspace?.generationModel ?? null}
          workspace={activeWorkspace}
          onClose={() => {
            if (!generatingPlan && !generatingMaterials) {
              setGenerateDialog(null);
            }
          }}
          onConfirm={confirmGenerate}
        />
      ) : null}
    </ThemeShell>
  );
};

const LessonsPage = (): ReactElement => (
  <Suspense
    fallback={
      <div className="p-8 text-sm text-[var(--text-secondary)]">
        Loading Lesson Studio…
      </div>
    }
  >
    <LessonStudioContent />
  </Suspense>
);

export default LessonsPage;
