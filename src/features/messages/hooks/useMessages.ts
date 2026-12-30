import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { errorMessage } from "@/lib/api";
import { downloadBlob, fileSlug } from "@/lib/download";
import { toast } from "@/store/toast";
import { messagesToCsv } from "../lib/messagesCsv";
import { MESSAGES_PER_PAGE, messagesApi, type SiteMessage } from "../services/messagesApi";

const UNREAD_KEY = ["messages-unread"] as const;
const messagesKey = (projectId: string) => ["messages", projectId] as const;

type Pages = InfiniteData<SiteMessage[], string | undefined>;

/** Messages non lus de tous les sites, pour les pastilles. */
export const useUnreadMessages = () =>
  useQuery({
    queryKey: UNREAD_KEY,
    queryFn: messagesApi.unread,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  });

/** Boîte de réception d'un site. */
export const useMessages = (projectId: string) => {
  const queryClient = useQueryClient();
  const queryKey = messagesKey(projectId);

  const updatePages = (change: (messages: SiteMessage[]) => SiteMessage[]): void => {
    queryClient.setQueryData<Pages>(queryKey, (data) =>
      data ? { ...data, pages: data.pages.map(change) } : data,
    );
    void queryClient.invalidateQueries({ queryKey: UNREAD_KEY });
  };

  const messages = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => messagesApi.list(projectId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) =>
      page.length < MESSAGES_PER_PAGE ? undefined : page[page.length - 1].created_at,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const mark = useMutation({
    mutationFn: ({ id, read }: { id: string; read: boolean }) =>
      messagesApi.mark(projectId, id, read),
    onSuccess: (updated) =>
      updatePages((page) => page.map((message) => (message.id === updated.id ? updated : message))),
    // La lecture reste possible : seule la pastille n'est pas à jour.
    onError: (err) => console.warn("[messages] état de lecture non enregistré :", err),
  });

  const remove = useMutation({
    mutationFn: (id: string) => messagesApi.remove(projectId, id),
    onSuccess: (_result, id) => {
      updatePages((page) => page.filter((message) => message.id !== id));
      toast.success("Message supprimé.");
    },
    onError: (err) => toast.error(errorMessage(err, "Suppression impossible. Réessayez.")),
  });

  const exportAll = useMutation({
    mutationFn: async (siteName: string) => {
      const csv = messagesToCsv(await messagesApi.all(projectId));
      downloadBlob(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
        `messages-${fileSlug(siteName)}.csv`,
      );
    },
    onError: (err) => toast.error(errorMessage(err, "Export impossible. Réessayez.")),
  });

  return { messages, mark, remove, exportAll };
};
