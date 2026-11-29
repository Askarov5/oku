"use client";

import {
  Button,
  SegmentedTabs,
  ThemeShell,
  type SegmentedTabItem,
} from "@oku/ui";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { KeyboardEvent, ReactElement, ReactNode } from "react";
import { Activity, Suspense, useEffect, useRef, useState } from "react";
import { AccountAuthForm } from "@/components/lessons/account-auth-form";
import {
  LessonAccessControls,
} from "@/components/lessons/lesson-access-controls";
import { LessonGenerateDialog } from "@/components/lessons/lesson-generate-dialog";
import {
  BookOpenIcon,
  DocumentIcon,
  SlidesIcon,
  TrophyIcon,
} from "@/components/lessons/lesson-icons";
import { LessonStudioRail } from "@/components/lessons/lesson-studio-rail";
import { LessonStudioPlanPanel } from "@/components/lessons/lesson-studio-plan-panel";
import { StudioHeader } from "@/components/lessons/studio-header";
import type {
  LessonListItem,
  LessonWorkspace,
  StudioTab,
  StudioWorkflowStage,
} from "@/lib/lesson-studio";
import {
  SAMPLE_STUDIO_BOOKS,
  defaultAudienceForBook,
  defaultDeliverables,
  isStudioOpened,
  stageToUrlParam,
  tabToUrlParam,
} from "@/lib/lesson-studio";
import { useStudioGeneration } from "@/lib/use-studio-generation";
import { useStudioNavigation } from "@/lib/use-studio-navigation";
import { useStudioWorkspace } from "@/lib/use-studio-workspace";

const stageLoading = (): ReactElement => (
  <p className="text-sm text-[var(--text-secondary)]">Loading…</p>
);

/** Mounts children on the first visit, then hides them without unmounting. */
const VisitedActivity = ({
  active,
  name,
  children,
}: {
  active: boolean;
  name: string;
  children: ReactNode;
}): ReactElement | null => {
  const [visited, setVisited] = useState(false);
  if (active && !visited) {
    setVisited(true);
  }
  if (!visited) return null;
  return (
    <Activity mode={active ? "visible" : "hidden"} name={name}>
      {children}
    </Activity>
  );
};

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

const CLEAN_SECTIONS = {
  slides: false,
  questions: false,
  homework: false,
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

  const urlHydrated = useRef(false);
  const skipUrlLesson = useRef(false);
  const workflowOverrideRef = useRef<
    ((stage: StudioWorkflowStage | null) => void) | null
  >(null);
  const setStudioTabRef = useRef<((tab: StudioTab) => void) | null>(null);

  const workspace = useStudioWorkspace({
    lessonParam,
    bookIdParam,
    unitParam,
    stageParam,
    tabParam,
    slideParam,
    urlHydrated,
    skipUrlLesson,
  });

  const {
    teacher,
    setTeacher,
    authChecked,
    books,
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
    flushPendingSectionSavesRef,
    openLessonFromUrl,
    upsertLesson,
    patchWorkspace,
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
  } = workspace;

  const hasStudioMaterials = Boolean(
    activeWorkspace &&
      ((activeWorkspace.slides ?? []).length > 0 ||
        (activeWorkspace.questions ?? []).length > 0 ||
        (activeWorkspace.homework ?? []).length > 0),
  );

  const navigation = useStudioNavigation({
    activeWorkspace,
    hasStudioMaterials,
    tabParam,
    slideParam,
    stageParam,
    onSetActiveLessonId: setActiveLessonId,
    onSetSetupDraft: setSetupDraft,
  });

  const {
    studioTab,
    setStudioTab,
    slideIndex,
    setSlideIndex,
    presenterOpen,
    setPresenterOpen,
    presenterStart,
    workflowOverride,
    setWorkflowOverride,
    freshLesson,
    setFreshLesson,
    setupNonce,
    setSetupNonce,
    studioOpenedTick,
    handleJumpStage,
    openTeachingStudio,
    openPresenter,
  } = navigation;

  workflowOverrideRef.current = setWorkflowOverride;
  setStudioTabRef.current = setStudioTab;

  const openPreviewFromLesson = (_lesson: LessonWorkspace): void => {
    workflowOverrideRef.current?.("preview");
    setStudioNotice(null);
    setStudioTabRef.current?.("book");
  };

  const generation = useStudioGeneration({
    books,
    setupDraft,
    activeWorkspace,
    flushPendingSectionSaves: (lessonId) =>
      flushPendingSectionSavesRef.current(lessonId),
    onSetStudioNotice: setStudioNotice,
    onSetActiveLessonId: setActiveLessonId,
    onSetWorkflowOverride: (stage) => {
      workflowOverrideRef.current?.(stage);
    },
    onUpsertLesson: upsertLesson,
    onOpenPreviewFromLesson: openPreviewFromLesson,
  });

  const {
    generatingPlan,
    generatingMaterials,
    generateDialog,
    setGenerateDialog,
    confirmGenerate,
  } = generation;

  void dirtyTick;
  void studioOpenedTick;

  const activeDirty = activeWorkspace
    ? (studioDirty.current.get(activeWorkspace.id) ?? CLEAN_SECTIONS)
    : CLEAN_SECTIONS;
  const slidesDirty = activeDirty.slides;
  const questionsDirty = activeDirty.questions;
  const homeworkDirty = activeDirty.homework;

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

  const createFreshSetup = (): typeof setupDraft => {
    const book = books[0] ?? SAMPLE_STUDIO_BOOKS[0]!;
    return {
      bookId: book.id,
      unitIndex: 0,
      audience: defaultAudienceForBook(book),
      audienceTouched: false,
      amountOfLessons: 1,
      minutesPerLesson: 45,
      creativeAngle: "",
      deliverables: defaultDeliverables(),
      attachments: [],
      materialPins: [],
    };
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
        setFreshLesson(true);
        setWorkflowOverride(null);
        setActiveLessonId(null);
        setSetupDraft(createFreshSetup());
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

  const displayPlan = !showSetup && showPlanReview;
  const displayPreview = !showSetup && !showPlanReview && showPreview;
  const displayStudio =
    !showSetup && !showPlanReview && !showPreview && showStudio;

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
      ) : null}
      {activeWorkspace ? (
        <VisitedActivity
          key={`plan-${activeWorkspace.id}`}
          active={displayPlan}
          name="plan-review"
        >
        <div className="oku-stage-enter">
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
        </VisitedActivity>
      ) : null}
      {displayPreview && activeWorkspace ? (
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
      ) : null}
      {activeWorkspace ? (
        <VisitedActivity
          key={`studio-${activeWorkspace.id}`}
          active={displayStudio}
          name="studio"
        >
        <div className="oku-stage-enter">
          <StudioHeader
            workspace={activeWorkspace}
            generatingPlan={generatingPlan}
            generatingMaterials={generatingMaterials}
            onUpdateTitle={updateLessonTitle}
            onAccessChange={handleAccessChange}
            onRegenerateMaterials={() => setGenerateDialog("regenerate-materials")}
            onStartTeaching={openPresenter}
          />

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

            <VisitedActivity
              active={studioTab === "slides" && activeWorkspace.slides.length > 0}
              name="studio-slides"
            >
              <LessonSlidesPanel
                slides={activeWorkspace.slides}
                lessonId={activeWorkspace.id}
                lessonTitle={activeWorkspace.title}
                shareCode={activeWorkspace.shareCode}
                access={activeWorkspace.access}
                figures={activeWorkspace.figures}
                materials={activeWorkspace.materials}
                materialPins={activeWorkspace.materialPins}
                onChangePins={(materialPins) =>
                  patchStudioSlides(activeWorkspace.id, activeWorkspace.slides, materialPins)
                }
                hasQuiz={activeWorkspace.questions.length > 0}
                leaderboard={activeWorkspace.leaderboard}
                readOnly={activeWorkspace.isSample}
                dirty={slidesDirty}
                saving={savingSection === "slides"}
                justSaved={savedFlashSection === "slides"}
                selectedIndex={slideIndex}
                onSelectedIndexChange={setSlideIndex}
                onChangeSlides={(slides) =>
                  patchStudioSlides(
                    activeWorkspace.id,
                    slides,
                    activeWorkspace.materialPins,
                  )
                }
                onChangeDeck={(slides, materialPins) =>
                  patchStudioSlides(activeWorkspace.id, slides, materialPins)
                }
                onAccessChange={(access) =>
                  patchWorkspace(activeWorkspace.id, { access })
                }
                onSave={() =>
                  void saveWorkspaceSection(activeWorkspace.id, "slides")
                }
                onStartTeaching={openPresenter}
              />
            </VisitedActivity>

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
              materials={activeWorkspace.materials}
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
        </VisitedActivity>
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
