import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthUser } from "@/components/lessons/account-auth-form";
import type {
  LessonAccess,
  LessonDeliverableFlags,
  LessonListItem,
  LessonPlanBlock,
  LessonSetupDraft,
  LessonWorkspace,
  StudioBookOption,
} from "@/lib/lesson-studio";
import {
  clearStudioOpened,
  DEFAULT_HOMEWORK_COUNT,
  DEFAULT_QUIZ_COUNT,
  DEFAULT_SLIDE_COUNT,
  defaultAudienceForBook,
  SAMPLE_STUDIO_BOOKS,
} from "@/lib/lesson-studio";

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
  if (section === "slides") {
    return JSON.stringify({
      slides: lesson.slides ?? [],
      materialPins: lesson.materialPins ?? [],
    });
  }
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
    materialPins: [],
  };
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

export interface UseStudioWorkspaceOptions {
  lessonParam: string | null;
  bookIdParam: string | null;
  unitParam: string | null;
  stageParam: string | null;
  tabParam: string | null;
  slideParam: string | null;
  urlHydrated: React.MutableRefObject<boolean>;
  skipUrlLesson: React.MutableRefObject<boolean>;
}

export interface UseStudioWorkspaceReturn {
  teacher: AuthUser | null;
  setTeacher: (teacher: AuthUser | null) => void;
  authChecked: boolean;
  books: StudioBookOption[];
  setBooks: (books: StudioBookOption[]) => void;
  lessons: LessonWorkspace[];
  setLessons: (
    lessons: LessonWorkspace[] | ((prev: LessonWorkspace[]) => LessonWorkspace[]),
  ) => void;
  lessonList: LessonListItem[];
  activeLessonId: string | null;
  setActiveLessonId: (id: string | null) => void;
  setupDraft: LessonSetupDraft;
  setSetupDraft: (draft: LessonSetupDraft) => void;
  studioNotice: string | null;
  setStudioNotice: (notice: string | null) => void;
  lessonLoadFailed: boolean;
  setLessonLoadFailed: (failed: boolean) => void;
  savingSection: StudioSaveSection | null;
  savedFlashSection: StudioSaveSection | null;
  dirtyTick: number;
  activeWorkspace: LessonWorkspace | null;
  studioDirty: React.MutableRefObject<Map<string, StudioSectionDirty>>;
  lessonsRef: React.MutableRefObject<LessonWorkspace[]>;
  flushPendingSectionSavesRef: React.MutableRefObject<
    (lessonId: string) => Promise<void>
  >;
  refreshLessons: () => Promise<LessonListItem[]>;
  openLessonFromUrl: () => Promise<void>;
  upsertLesson: (lesson: LessonWorkspace) => void;
  normalizeWorkspace: (lesson: LessonWorkspace) => LessonWorkspace;
  markSectionDirty: (lessonId: string, section: StudioSaveSection) => void;
  clearSectionDirty: (lessonId: string, section: StudioSaveSection) => void;
  patchWorkspace: (
    lessonId: string,
    patch: Partial<LessonWorkspace>,
  ) => void;
  patchWorkspaceRemote: (
    lessonId: string,
    patch: Partial<LessonWorkspace>,
  ) => void;
  saveWorkspaceSection: (
    lessonId: string,
    section: StudioSaveSection,
  ) => Promise<void>;
  patchStudioSlides: (
    lessonId: string,
    slides: LessonWorkspace["slides"],
    materialPins?: LessonWorkspace["materialPins"],
  ) => void;
  patchStudioQuestions: (
    lessonId: string,
    questions: LessonWorkspace["questions"],
  ) => void;
  patchStudioHomework: (
    lessonId: string,
    homework: LessonWorkspace["homework"],
  ) => void;
  updatePlanBlock: (blockId: string, patch: Partial<LessonPlanBlock>) => void;
  replacePlanBlocks: (planBlocks: LessonPlanBlock[]) => void;
  updateLessonTitle: (title: string) => void;
  toggleWorkspaceDeliverable: (
    key: "slides" | "kahootTest" | "homework",
  ) => void;
  updateWorkspaceDeliverableCount: (
    key: "slideCount" | "quizCount" | "homeworkCount",
    value: number,
  ) => void;
  handleSignOut: () => Promise<void>;
  handleDeleteLesson: (lessonId: string) => void;
  handleAccessChange: (access: LessonAccess) => Promise<void>;
}

export const useStudioWorkspace = ({
  lessonParam,
  bookIdParam,
  unitParam,
  stageParam,
  tabParam,
  slideParam,
  urlHydrated,
  skipUrlLesson,
}: UseStudioWorkspaceOptions): UseStudioWorkspaceReturn => {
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
  const [studioNotice, setStudioNotice] = useState<string | null>(null);
  const [lessonLoadFailed, setLessonLoadFailed] = useState(false);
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
      materialPins: lesson.materialPins ?? [],
      materials: lesson.materials ?? [],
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
    } catch (error) {
      setLessonLoadFailed(true);
      setStudioNotice(
        error instanceof Error
          ? error.message
          : "Could not load your lessons. Check the connection and try again.",
      );
    }
  }, [lessonParam, normalizeWorkspace, refreshLessons, skipUrlLesson]);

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
        if (patch.materialPins === undefined) {
          next.materialPins = item.materialPins ?? [];
        }
        if (patch.materials === undefined) next.materials = item.materials ?? [];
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
        ? { slides: lesson.slides, materialPins: lesson.materialPins ?? [] }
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
    materialPins?: LessonWorkspace["materialPins"],
  ): void => {
    patchWorkspace(lessonId, {
      slides,
      ...(materialPins !== undefined ? { materialPins } : {}),
    });
    scheduleSectionAutosave(lessonId, "slides");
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
      `Delete "${target.title}"? This cannot be undone.`,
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

  useEffect(() => {
    return () => {
      if (savedFlashTimer.current) {
        window.clearTimeout(savedFlashTimer.current);
      }
    };
  }, []);

  return {
    teacher,
    setTeacher,
    authChecked,
    books,
    setBooks,
    lessons,
    setLessons,
    lessonList,
    activeLessonId,
    setActiveLessonId,
    setupDraft,
    setSetupDraft,
    studioNotice,
    setStudioNotice,
    lessonLoadFailed,
    setLessonLoadFailed,
    savingSection,
    savedFlashSection,
    dirtyTick,
    activeWorkspace,
    studioDirty,
    lessonsRef,
    flushPendingSectionSavesRef,
    refreshLessons,
    openLessonFromUrl,
    upsertLesson,
    normalizeWorkspace,
    markSectionDirty,
    clearSectionDirty,
    patchWorkspace,
    patchWorkspaceRemote,
    saveWorkspaceSection,
    patchStudioSlides,
    patchStudioQuestions,
    patchStudioHomework,
    updatePlanBlock,
    replacePlanBlocks,
    updateLessonTitle,
    toggleWorkspaceDeliverable,
    updateWorkspaceDeliverableCount,
    handleSignOut,
    handleDeleteLesson,
    handleAccessChange,
  };
};
