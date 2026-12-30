import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "@/lib/api";
import { toast } from "@/store/toast";
import {
  publicationApi,
  type Publication,
  type PublishAddresses,
  type ShareLink,
} from "../services/publicationApi";

export const publicationKey = (projectId: string) => ["publication", projectId] as const;

/** Mise en ligne d'un site, ses adresses et son lien de relecture. */
export const usePublication = (projectId: string, enabled: boolean) => {
  const queryClient = useQueryClient();
  const queryKey = publicationKey(projectId);

  const show = (publication: Publication): void => {
    queryClient.setQueryData(queryKey, publication);
  };
  const statusChanged = (publication: Publication): void => {
    show(publication);
    void queryClient.invalidateQueries({ queryKey: ["projects"] });
  };
  const shareChanged = (share: ShareLink | null): void => {
    queryClient.setQueryData<Publication>(queryKey, (current) =>
      current ? { ...current, share } : current,
    );
  };
  const report =
    (fallback: string) =>
    (err: unknown): void =>
      toast.error(errorMessage(err, fallback));

  const publication = useQuery({
    queryKey,
    queryFn: () => publicationApi.get(projectId),
    enabled,
    staleTime: 0,
  });
  /** Un refus s'affiche dans la fenêtre : il demande en général de changer l'adresse. */
  const publish = useMutation({
    mutationFn: (addresses: PublishAddresses) => publicationApi.publish(projectId, addresses),
    onSuccess: (view) => {
      statusChanged(view);
      toast.success("Votre site est en ligne.");
    },
  });
  const unpublish = useMutation({
    mutationFn: () => publicationApi.unpublish(projectId),
    onSuccess: (view) => {
      statusChanged(view);
      toast.success("Votre site n'est plus en ligne. Le projet est conservé.");
    },
    onError: report("Retrait impossible pour le moment. Réessayez."),
  });
  const check = useMutation({
    mutationFn: () => publicationApi.get(projectId, true),
    onSuccess: show,
    onError: report("Vérification impossible pour le moment. Réessayez."),
  });
  const openShare = useMutation({
    mutationFn: () => publicationApi.openShare(projectId),
    onSuccess: shareChanged,
    onError: report("Création du lien impossible. Réessayez."),
  });
  const closeShare = useMutation({
    mutationFn: () => publicationApi.closeShare(projectId),
    onSuccess: (share) => {
      shareChanged(share);
      toast.success("Le lien ne fonctionne plus.");
    },
    onError: report("Le lien n'a pas pu être désactivé. Réessayez."),
  });

  return { publication, publish, unpublish, check, openShare, closeShare };
};
