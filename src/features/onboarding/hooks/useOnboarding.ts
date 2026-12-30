import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { onboardingApi } from "../services/onboardingApi";
import { toast } from "@/store/toast";
import { errorMessage } from "@/lib/api";

export const useOnboardingSession = (sessionId: string) => {
  return useQuery({
    queryKey: ["onboarding-session", sessionId],
    queryFn: () => onboardingApi.getSession(sessionId),
    enabled: !!sessionId,
  });
};

export const useStartOnboarding = () => {
  return useMutation({
    mutationFn: (projectId?: string) => onboardingApi.start(projectId),
    onError: (error) => toast.error(errorMessage(error, "Le questionnaire n'a pas pu démarrer. Réessayez.")),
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
    onError: (error) => toast.error(errorMessage(error, "Vos réponses n'ont pas été enregistrées. Réessayez.")),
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
    onError: (error) => toast.error(errorMessage(error, "Vos réponses n'ont pas été enregistrées. Réessayez.")),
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
    onError: (error) => toast.error(errorMessage(error, "La création du site n'a pas pu démarrer. Réessayez.")),
  });
};
