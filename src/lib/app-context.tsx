"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { isAnswerCorrect } from "./analytics";
import { generatePlans, rolloverIncomplete } from "./plan";
import {
  clearState,
  createDefaultState,
  getQuestionById,
  inferErrorType,
  loadState,
  saveState,
  updateMasteryFromAnswers,
  upsertPlan,
} from "./storage";
import type {
  AnswerRecord,
  AppState,
  MasteryStatus,
  PlanTask,
  UserProfile,
} from "./types";

interface AppContextValue {
  ready: boolean;
  state: AppState;
  saveProfile: (profile: UserProfile, regeneratePlan?: boolean) => void;
  submitAnswer: (questionId: string, userAnswer: string) => AnswerRecord;
  toggleTask: (taskId: string) => void;
  updateWrong: (
    recordId: string,
    patch: Partial<Pick<AnswerRecord, "reviewNote" | "masteryStatus" | "errorType">>,
  ) => void;
  checkInToday: () => void;
  resetAll: () => void;
  refreshPlans: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<AppState>(createDefaultState);

  useEffect(() => {
    const loaded = loadState();
    if (loaded.profile) {
      loaded.plans = rolloverIncomplete(loaded.plans);
    }
    setState(loaded);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveState(state);
  }, [state, ready]);

  const saveProfile = useCallback((profile: UserProfile, regeneratePlan = true) => {
    setState((prev) => {
      const plans = regeneratePlan
        ? upsertPlan(prev.plans, generatePlans(profile))
        : prev.plans;
      return { ...prev, profile, plans };
    });
  }, []);

  const submitAnswer = useCallback((questionId: string, userAnswer: string) => {
    const question = getQuestionById(questionId);
    if (!question) {
      throw new Error("题目不存在");
    }
    const correct = isAnswerCorrect(userAnswer, question.answer);
    const record: AnswerRecord = {
      id: uid("ans"),
      questionId,
      knowledgeId: question.knowledgeId,
      userAnswer,
      correct,
      errorType: correct ? undefined : inferErrorType(question, userAnswer),
      answeredAt: new Date().toISOString(),
      masteryStatus: correct ? "已掌握" : "未掌握",
    };

    setState((prev) => {
      const answers = [...prev.answers, record];
      return {
        ...prev,
        answers,
        mastery: updateMasteryFromAnswers(answers),
      };
    });
    return record;
  }, []);

  const toggleTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((t: PlanTask) =>
        t.id === taskId
          ? {
              ...t,
              status: t.status === "已完成" ? "未完成" : "已完成",
            }
          : t,
      ),
    }));
  }, []);

  const updateWrong = useCallback(
    (
      recordId: string,
      patch: Partial<Pick<AnswerRecord, "reviewNote" | "masteryStatus" | "errorType">>,
    ) => {
      setState((prev) => ({
        ...prev,
        answers: prev.answers.map((a) => (a.id === recordId ? { ...a, ...patch } : a)),
      }));
    },
    [],
  );

  const checkInToday = useCallback(() => {
    const day = new Date().toISOString().slice(0, 10);
    setState((prev) => {
      if (!prev.profile) return prev;
      if (prev.profile.checkInDates.includes(day)) return prev;
      return {
        ...prev,
        profile: {
          ...prev.profile,
          checkInDates: [...prev.profile.checkInDates, day],
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  const resetAll = useCallback(() => {
    clearState();
    setState(createDefaultState());
  }, []);

  const refreshPlans = useCallback(() => {
    setState((prev) => {
      if (!prev.profile) return prev;
      return {
        ...prev,
        plans: upsertPlan(prev.plans, generatePlans(prev.profile)),
      };
    });
  }, []);

  const value = useMemo(
    () => ({
      ready,
      state,
      saveProfile,
      submitAnswer,
      toggleTask,
      updateWrong,
      checkInToday,
      resetAll,
      refreshPlans,
    }),
    [
      ready,
      state,
      saveProfile,
      submitAnswer,
      toggleTask,
      updateWrong,
      checkInToday,
      resetAll,
      refreshPlans,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
