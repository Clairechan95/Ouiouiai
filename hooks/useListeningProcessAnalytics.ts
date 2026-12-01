import { useEffect, useMemo, useRef, useState } from 'react';
import { createLearningAttemptId, trackLearningEvent } from '../services/learningAnalyticsService';

export interface ListeningProcessProgress {
  attemptId: string;
  responseCounts: Record<string, number>;
  replayCounts: Record<string, number>;
  openedSupports: string[];
}

interface ListeningProcessOptions {
  courseId: string;
  courseTitle: string;
  userId?: string | null;
  step: number;
  stepLabel: string;
  completed: boolean;
  initial?: Partial<ListeningProcessProgress>;
  contentVersion?: number;
}

export const useListeningProcessAnalytics = ({
  courseId,
  courseTitle,
  userId,
  step,
  stepLabel,
  completed,
  initial,
  contentVersion = 1,
}: ListeningProcessOptions) => {
  const [attemptId, setAttemptId] = useState(() => initial?.attemptId ?? createLearningAttemptId());
  const [responseCounts, setResponseCounts] = useState<Record<string, number>>(initial?.responseCounts ?? {});
  const [replayCounts, setReplayCounts] = useState<Record<string, number>>(initial?.replayCounts ?? {});
  const [openedSupports, setOpenedSupports] = useState<Set<string>>(new Set(initial?.openedSupports ?? []));
  const responseCountsRef = useRef(responseCounts);
  const replayCountsRef = useRef(replayCounts);
  const openedSupportsRef = useRef(openedSupports);
  const startedRef = useRef(false);
  const completedRef = useRef(false);
  const enteredStepsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!userId || startedRef.current) return;
    startedRef.current = true;
    trackLearningEvent('lesson_started', 'listening', {
      ownerUserId: userId,
      targetId: courseId,
      attemptId,
      properties: { content_version: contentVersion, course_title: courseTitle },
    });
  }, [attemptId, contentVersion, courseId, courseTitle, userId]);

  useEffect(() => {
    if (!userId) return;
    const stepKey = `${attemptId}:${step}`;
    if (enteredStepsRef.current.has(stepKey)) return;
    enteredStepsRef.current.add(stepKey);
    trackLearningEvent('step_entered', 'listening', {
      ownerUserId: userId,
      targetId: `${courseId}:step:${step}`,
      attemptId,
      properties: {
        content_version: contentVersion,
        course_id: courseId,
        course_title: courseTitle,
        step,
        step_label: stepLabel,
      },
    });
  }, [attemptId, contentVersion, courseId, courseTitle, step, stepLabel, userId]);

  useEffect(() => {
    if (!completed || !userId || completedRef.current) return;
    completedRef.current = true;
    trackLearningEvent('lesson_completed', 'listening', {
      ownerUserId: userId,
      targetId: courseId,
      attemptId,
      properties: { content_version: contentVersion, course_title: courseTitle },
    });
  }, [attemptId, completed, contentVersion, courseId, courseTitle, userId]);

  const trackAnswer = (
    questionId: string,
    activityLabel: string,
    questionLabel: string,
    correct: boolean,
    properties: Record<string, unknown> = {},
  ) => {
    const responseNumber = (responseCountsRef.current[questionId] ?? 0) + 1;
    const next = { ...responseCountsRef.current, [questionId]: responseNumber };
    responseCountsRef.current = next;
    setResponseCounts(next);
    trackLearningEvent('answer_submitted', 'listening', {
      ownerUserId: userId,
      targetId: questionId,
      attemptId,
      properties: {
        course_id: courseId,
        activity_label: activityLabel,
        question_label: questionLabel,
        response_number: responseNumber,
        response_stage: responseNumber === 1 ? 'first' : 'retry',
        correct,
        ...properties,
      },
    });
  };

  const trackReplay = (
    replayKey: string,
    clipId: string,
    clipLabel: string,
    step: number,
    stepLabel: string,
  ) => {
    const replayNumber = (replayCountsRef.current[replayKey] ?? 0) + 1;
    const next = { ...replayCountsRef.current, [replayKey]: replayNumber };
    replayCountsRef.current = next;
    setReplayCounts(next);
    trackLearningEvent('media_replayed', 'listening', {
      ownerUserId: userId,
      targetId: `${courseId}:${clipId}`,
      attemptId,
      properties: {
        course_id: courseId,
        step,
        step_label: stepLabel,
        clip_id: clipId,
        clip_label: clipLabel,
        replay_number: replayNumber,
      },
    });
  };

  const trackSupport = (
    supportKey: string,
    supportLabel: string,
    properties: Record<string, unknown> = {},
  ) => {
    if (openedSupportsRef.current.has(supportKey)) return;
    const next = new Set(openedSupportsRef.current).add(supportKey);
    openedSupportsRef.current = next;
    setOpenedSupports(next);
    trackLearningEvent('support_opened', 'listening', {
      ownerUserId: userId,
      targetId: `${courseId}:${supportKey}`,
      attemptId,
      properties: { course_id: courseId, support_label: supportLabel, ...properties },
    });
  };

  const trackMediaError = (reason: 'load' | 'play', media: 'video' | 'audio', targetId: string, step: number) => {
    trackLearningEvent('media_error', 'listening', {
      ownerUserId: userId,
      targetId: `${courseId}:${targetId}`,
      attemptId,
      properties: { course_id: courseId, media, reason, step },
    });
  };

  const restore = (restored?: Partial<ListeningProcessProgress>) => {
    if (!restored) return;
    if (restored.attemptId) setAttemptId(restored.attemptId);
    const nextResponses = restored.responseCounts ?? {};
    const nextReplays = restored.replayCounts ?? {};
    const nextSupports = new Set(restored.openedSupports ?? []);
    responseCountsRef.current = nextResponses;
    replayCountsRef.current = nextReplays;
    openedSupportsRef.current = nextSupports;
    setResponseCounts(nextResponses);
    setReplayCounts(nextReplays);
    setOpenedSupports(nextSupports);
  };

  const progress = useMemo<ListeningProcessProgress>(() => ({
    attemptId,
    responseCounts,
    replayCounts,
    openedSupports: Array.from(openedSupports),
  }), [attemptId, openedSupports, replayCounts, responseCounts]);

  return { progress, trackAnswer, trackReplay, trackSupport, trackMediaError, restore };
};
