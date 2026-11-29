"use client";

import { Button } from "@oku/ui";
import { Dialog } from "@oku/ui/dialog";
import type { ChangeEvent, ReactElement } from "react";
import { useId, useRef, useState } from "react";
import { QuizLaunchSurface } from "@/components/lessons/quiz-launch-surface";
import { SlideFilmstrip } from "@/components/lessons/slide-filmstrip";
import { SlideInspector } from "@/components/lessons/slide-inspector";
import { MaterialPicker } from "@/components/materials/material-picker";
import { SlidePrintPages } from "@/components/slides";
import { interactiveSlideId, type MaterialPlayback, type MaterialRef, type MaterialSearchHit } from "@/lib/materials";
import type {
  LessonAccess,
  LessonSlide,
  QuizLeaderboardEntry,
  StudioFigure,
} from "@/lib/lesson-studio";
import {
  convertSlideLayout,
  createBlankSlide,
  type SlideLayout,
  type TeachingSlide,
} from "@/lib/slides";

interface LessonSlidesPanelProps {
  slides: LessonSlide[];
  lessonId: string;
  lessonTitle: string;
  shareCode: string;
  access: LessonAccess;
  figures?: StudioFigure[];
  materials?: MaterialPlayback[];
  materialPins?: MaterialRef[];
  onChangePins?: (pins: MaterialRef[]) => void;
  hasQuiz?: boolean;
  leaderboard?: QuizLeaderboardEntry[];
  readOnly?: boolean;
  dirty?: boolean;
  saving?: boolean;
  justSaved?: boolean;
  selectedIndex?: number;
  onSelectedIndexChange?: (index: number) => void;
  onChangeSlides: (slides: LessonSlide[]) => void;
  /** Slides and pins together, so one save does not drop the other. */
  onChangeDeck?: (slides: LessonSlide[], pins: MaterialRef[]) => void;
  onAccessChange?: (access: LessonAccess) => void;
  onSave?: () => void;
  onStartTeaching: (startIndex: number) => void;
}

const readImageDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Read failed"));
    reader.readAsDataURL(file);
  });

export const LessonSlidesPanel = ({
  slides,
  lessonId,
  lessonTitle,
  shareCode,
  access,
  figures = [],
  materials = [],
  materialPins = [],
  onChangePins,
  hasQuiz = false,
  leaderboard = [],
  readOnly = false,
  dirty = false,
  saving = false,
  justSaved = false,
  selectedIndex: controlledIndex,
  onSelectedIndexChange,
  onChangeSlides,
  onChangeDeck,
  onAccessChange,
  onSave,
  onStartTeaching,
}: LessonSlidesPanelProps): ReactElement => {
  const notesHintId = useId();
  const quizDialogTitleId = useId();
  const materialDialogTitleId = useId();
  const [uncontrolledIndex, setUncontrolledIndex] = useState(0);
  const [quizOpen, setQuizOpen] = useState(false);
  const selectedIndex =
    controlledIndex !== undefined ? controlledIndex : uncontrolledIndex;
  const setSelectedIndex = (index: number): void => {
    if (onSelectedIndexChange) onSelectedIndexChange(index);
    if (controlledIndex === undefined) setUncontrolledIndex(index);
  };
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const [materialPickerOpen, setMaterialPickerOpen] = useState(false);

  const safeIndex = Math.min(
    Math.max(0, selectedIndex),
    Math.max(0, slides.length - 1),
  );
  const activeSlide = slides[safeIndex] ?? null;

  const updateSlide = (next: TeachingSlide): void => {
    const copy = [...slides];
    copy[safeIndex] = next;
    onChangeSlides(copy);
  };

  const patchActive = (patch: Partial<TeachingSlide>): void => {
    if (!activeSlide) return;
    updateSlide({ ...activeSlide, ...patch } as TeachingSlide);
  };

  const moveSlide = (direction: -1 | 1): void => {
    const target = safeIndex + direction;
    if (target < 0 || target >= slides.length) return;
    const copy = [...slides];
    const [removed] = copy.splice(safeIndex, 1);
    if (!removed) return;
    copy.splice(target, 0, removed);
    onChangeSlides(copy);
    setSelectedIndex(target);
  };

  const deleteSlide = (index: number): void => {
    if (slides.length <= 1) return;
    const removed = slides[index];
    const copy = slides.filter((_, i) => i !== index);
    const nextPins =
      removed?.layout === "interactive"
        ? materialPins.filter(
            (pin) =>
              !(
                pin.materialId === removed.materialId &&
                pin.version === removed.version
              ),
          )
        : materialPins;
    if (onChangeDeck) onChangeDeck(copy, nextPins);
    else {
      onChangeSlides(copy);
      if (removed?.layout === "interactive") onChangePins?.(nextPins);
    }
    setSelectedIndex(Math.min(index, copy.length - 1));
  };

  const pinMaterial = (hit: MaterialSearchHit): void => {
    const existingIndex = slides.findIndex(
      (slide) =>
        slide.layout === "interactive" && slide.materialId === hit.id,
    );
    if (existingIndex >= 0) {
      setSelectedIndex(existingIndex);
      setMaterialPickerOpen(false);
      return;
    }
    const slide: TeachingSlide = {
      id: interactiveSlideId(hit.id, hit.latestVersion),
      layout: "interactive",
      source: "teacher",
      lessonNumber: 1,
      pageRef: null,
      speakerNotes: "Show this material, then ask what students notice.",
      materialId: hit.id,
      version: hit.latestVersion,
      placement: "full",
      title: hit.name,
      caption: null,
    };
    const next = [...slides, slide];
    const nextPins = [
      ...materialPins.filter((pin) => pin.materialId !== hit.id),
      { materialId: hit.id, version: hit.latestVersion },
    ];
    if (onChangeDeck) onChangeDeck(next, nextPins);
    else {
      onChangeSlides(next);
      onChangePins?.(nextPins);
    }
    setSelectedIndex(next.length - 1);
    setMaterialPickerOpen(false);
  };

  const addBlankSlide = (): void => {
    const next = [...slides, createBlankSlide()];
    onChangeSlides(next);
    setSelectedIndex(next.length - 1);
  };

  const uploadSlideFiles = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    const uploaded: TeachingSlide[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      const form = new FormData();
      form.set("kind", "image");
      form.set("name", file.name);
      form.set("includeAsSlide", "false");
      form.set("useInAi", "false");
      form.set("file", file);
      try {
        const res = await fetch(`/api/lessons/${lessonId}/assets`, {
          method: "POST",
          body: form,
        });
        if (!res.ok) continue;
        const data = (await res.json()) as {
          lesson?: {
            attachments?: Array<{ url?: string | null; name: string }>;
          };
          asset?: { url?: string | null; name?: string };
        };
        const asset =
          data.asset ??
          data.lesson?.attachments?.[data.lesson.attachments.length - 1];
        const imageUrl = asset?.url;
        if (!imageUrl) {
          const dataUrl = await readImageDataUrl(file);
          uploaded.push({
            id: `slide-up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            layout: "figure",
            lessonNumber: 1,
            title: file.name.replace(/\.[^.]+$/, ""),
            imageUrl: dataUrl,
            caption: file.name,
            pageRef: null,
            speakerNotes: "Explain this uploaded visual before advancing.",
            source: "teacher",
          });
          continue;
        }
        uploaded.push({
          id: `slide-up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          layout: "figure",
          lessonNumber: 1,
          title: file.name.replace(/\.[^.]+$/, ""),
          imageUrl,
          caption: file.name,
          pageRef: null,
          speakerNotes: "Explain this uploaded visual before advancing.",
          source: "teacher",
        });
      } catch {
        const dataUrl = await readImageDataUrl(file);
        uploaded.push({
          id: `slide-up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          layout: "figure",
          lessonNumber: 1,
          title: file.name.replace(/\.[^.]+$/, ""),
          imageUrl: dataUrl,
          caption: file.name,
          pageRef: null,
          speakerNotes: "Explain this uploaded visual before advancing.",
          source: "teacher",
        });
      }
    }

    if (uploaded.length === 0) {
      event.target.value = "";
      return;
    }

    const next = [...slides, ...uploaded];
    onChangeSlides(next);
    setSelectedIndex(next.length - uploaded.length);
    event.target.value = "";
  };

  const changeLayout = (layout: SlideLayout): void => {
    if (!activeSlide || activeSlide.layout === layout) return;
    updateSlide(convertSlideLayout(activeSlide, layout));
  };

  const availableFigures = figures.filter(
    (fig): fig is StudioFigure & { url: string } => Boolean(fig.url),
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <SlidePrintPages
        slides={slides}
        lessonTitle={lessonTitle}
        materials={materials}
      />

      <SlideFilmstrip
        slides={slides}
        selectedIndex={safeIndex}
        readOnly={readOnly}
        uploadRef={uploadRef}
        materials={materials}
        onSelect={setSelectedIndex}
        onUpload={(event) => void uploadSlideFiles(event)}
        onAddBlank={addBlankSlide}
        onAddMaterial={readOnly ? undefined : () => setMaterialPickerOpen(true)}
      />

      {activeSlide ? (
        <SlideInspector
          activeSlide={activeSlide}
          safeIndex={safeIndex}
          slideCount={slides.length}
          readOnly={readOnly}
          dirty={dirty}
          saving={saving}
          justSaved={justSaved}
          hasQuiz={hasQuiz}
          notesHintId={notesHintId}
          availableFigures={availableFigures}
          materials={materials}
          onUseLatest={
            onChangePins
              ? (materialId, version) => {
                  if (!activeSlide || activeSlide.layout !== "interactive") return;
                  const nextSlide: TeachingSlide = {
                    ...activeSlide,
                    id: interactiveSlideId(materialId, version),
                    version,
                  };
                  const nextSlides = slides.map((item, index) =>
                    index === safeIndex ? nextSlide : item,
                  );
                  const nextPins = materialPins.map((pin) =>
                    pin.materialId === materialId ? { ...pin, version } : pin,
                  );
                  if (onChangeDeck) onChangeDeck(nextSlides, nextPins);
                  else {
                    updateSlide(nextSlide);
                    onChangePins?.(nextPins);
                  }
                }
              : undefined
          }
          onMove={moveSlide}
          onDelete={() => deleteSlide(safeIndex)}
          onStartQuiz={() => setQuizOpen(true)}
          onStartTeaching={() => onStartTeaching(safeIndex)}
          onSave={onSave}
          onChangeLayout={changeLayout}
          updateSlide={updateSlide}
          patchActive={patchActive}
        />
      ) : null}

      {materialPickerOpen && !readOnly ? (
        <Dialog
          titleId={materialDialogTitleId}
          title="Add material"
          description="Choose a published teaching material. It becomes its own slide."
          maxWidth="2xl"
          onClose={() => setMaterialPickerOpen(false)}
        >
          <MaterialPicker
            intent="insert"
            autoFocusSearch
            selected={materialPins}
            onToggle={pinMaterial}
          />
          <div className="flex justify-end border-t border-[var(--border-hairline)] px-4 py-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setMaterialPickerOpen(false)}
            >
              Close
            </Button>
          </div>
        </Dialog>
      ) : null}

      {quizOpen && hasQuiz && !readOnly ? (
        <Dialog
          titleId={quizDialogTitleId}
          title="Student quiz"
          maxWidth="5xl"
          onClose={() => setQuizOpen(false)}
        >
          <div className="max-h-[min(40rem,calc(100dvh-8rem))] overflow-y-auto">
            <QuizLaunchSurface
              lessonId={lessonId}
              shareCode={shareCode}
              access={access}
              initialLeaderboard={leaderboard}
              onAccessChange={onAccessChange}
              onClose={() => setQuizOpen(false)}
            />
          </div>
        </Dialog>
      ) : null}
    </div>
  );
};
