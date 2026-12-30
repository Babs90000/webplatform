import { useMutation, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "@/lib/api";
import { toast } from "@/store/toast";
import { versionsApi } from "../services/versionsApi";
import { useStudioStore } from "../store/studioStore";
import { projectFilesKey } from "./useProjectFiles";

export const versionsKey = (projectId: string) => ["project-versions", projectId] as const;

/** Retour à une version précédente du site ouvert dans le studio. */
export const useRestoreVersion = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (versionId: string) => versionsApi.restore(projectId, versionId),
    onSuccess: (files) => {
      queryClient.setQueryData(projectFilesKey(projectId), files);
      void queryClient.invalidateQueries({ queryKey: versionsKey(projectId) });
      const { studioProjectId, addChatMessage } = useStudioStore.getState();
      if (studioProjectId === projectId) {
        addChatMessage({
          role: "assistant",
          content:
            "Votre site est revenu à la version choisie. L'état que vous venez de quitter reste dans l'historique.",
        });
      }
      toast.success("Version restaurée.");
    },
    onError: (err) => toast.error(errorMessage(err, "Retour en arrière impossible. Réessayez.")),
  });
};
