import { useState } from "react";
import type {
  LessonSetupDraft,
  LessonWorkspace,
  StudioTab,
  StudioWorkflowStage,
} from "@/lib/lesson-studio";
import {
  markStudioOpened,
  urlParamToStage,
  urlParamToTab,
} from "@/lib/lesson-studio";

export interface UseStudioNavigationOptions {
  activeWorkspace: LessonWorkspace | null;
  hasStudioMaterials: boolean;
  tabParam: string | null;
  slideParam: string | null;
  stageParam: string | null;
  onSetActiveLessonId: (id: string | null) => void;
  onSetSetupDraft: (draft: LessonSetupDraft) => void;
}

export interface UseStudioNavigationReturn {
  studioTab: StudioTab;
  setStudioTab: (tab: StudioTab) => void;
  slideIndex: number;
  setSlideIndex: (index: number) => void;
  presenterOpen: boolean;
  setPresenterOpen: (open: boolean) => void;
  presenterStart: number;
  setPresenterStart: (index: number) => void;
  workflowOverride: StudioWorkflowStage | null;
  setWorkflowOverride: (stage: StudioWorkflowStage | null) => void;
  freshLesson: boolean;
  setFreshLesson: (fresh: boolean) => void;
  setupNonce: number;
  setSetupNonce: (nonce: number | ((prev: number) => number)) => void;
  studioOpenedTick: number;
  setStudioOpenedTick: (tick: number | ((prev: number) => number)) => void;
  handleJumpStage: (target: StudioWorkflowStage) => void;
  openTeachingStudio: () => void;
  openPresenter: (startAt?: number) => void;
}

export const useStudioNavigation = ({
  activeWorkspace,
  hasStudioMaterials,
  tabParam,
  slideParam,
  stageParam,
  onSetActiveLessonId,
  onSetSetupDraft,
}: UseStudioNavigationOptions): UseStudioNavigationReturn => {
  const [studioTab, setStudioTab] = useState<StudioTab>(
    () => urlParamToTab(tabParam) ?? "book",
  );
  const [slideIndex, setSlideIndex] = useState(() => {
    const parsed = slideParam ? Number(slideParam) - 1 : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });
  const [presenterOpen, setPresenterOpen] = useState(false);
  const [presenterStart, setPresenterStart] = useState(0);
  const [workflowOverride, setWorkflowOverride] =
    useState<StudioWorkflowStage | null>(() => urlParamToStage(stageParam));
  const [freshLesson, setFreshLesson] = useState(false);
  const [setupNonce, setSetupNonce] = useState(0);
  const [studioOpenedTick, setStudioOpenedTick] = useState(0);

  const handleJumpStage = (target: StudioWorkflowStage): void => {
    if (target === "setup") {
      if (activeWorkspace) {
        setFreshLesson(false);
        onSetSetupDraft({
          bookId: activeWorkspace.bookId,
          unitIndex: activeWorkspace.unitIndex,
          audience: activeWorkspace.audience,
          audienceTouched: true,
          amountOfLessons: activeWorkspace.amountOfLessons,
          minutesPerLesson: activeWorkspace.minutesPerLesson,
          creativeAngle: activeWorkspace.creativeAngle,
          deliverables: activeWorkspace.deliverables,
          attachments: activeWorkspace.attachments,
          materialPins: activeWorkspace.materialPins ?? [],
        });
      }
      setWorkflowOverride(null);
      onSetActiveLessonId(null);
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
    onSetActiveLessonId(activeWorkspace.id);
  };

  const openTeachingStudio = (): void => {
    if (!activeWorkspace) return;
    markStudioOpened(activeWorkspace.id);
    setStudioOpenedTick((value) => value + 1);
    setWorkflowOverride("studio");
  };

  const openPresenter = (startAt = 0): void => {
    setPresenterStart(startAt);
    setPresenterOpen(true);
  };

  return {
    studioTab,
    setStudioTab,
    slideIndex,
    setSlideIndex,
    presenterOpen,
    setPresenterOpen,
    presenterStart,
    setPresenterStart,
    workflowOverride,
    setWorkflowOverride,
    freshLesson,
    setFreshLesson,
    setupNonce,
    setSetupNonce,
    studioOpenedTick,
    setStudioOpenedTick,
    handleJumpStage,
    openTeachingStudio,
    openPresenter,
  };
};
