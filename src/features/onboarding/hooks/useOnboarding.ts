import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { onboardingApi } from "../services/onboardingApi";

// Les erreurs s'affichent dans l'assistant, à côté du bouton concerné.

export const useOnboardingSession = (sessionId: string) => {
  return useQuery({
    queryKey: ["onboarding-session", sessionId],
    queryFn: () => onboardingApi.getSession(sessionId),
    enabled: !!sessionId,
  });
};

export const useStartOnboarding = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (projectId?: string) => onboardingApi.start(projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["projects"] }),
  });
};

export const useSubmitBaseAnswers = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      sessionId,
      answers,
    }: {
      sessionId: string;
      answers: Record<string, unknown>;
    }) => onboardingApi.submitBaseAnswers(sessionId, answers),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["onboarding-session", variables.sessionId],
      });
    },
  });
};

export const useSubmitDynamicAnswers = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      sessionId,
      answers,
    }: {
      sessionId: string;
      answers: Record<string, unknown>;
    }) => onboardingApi.submitDynamicAnswers(sessionId, answers),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["onboarding-session", variables.sessionId],
      });
    },
  });
};

export const useGenerateSite = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      sessionId,
      projectId,
    }: {
      sessionId: string;
      projectId: string;
    }) => onboardingApi.generateSite(sessionId, projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
};
