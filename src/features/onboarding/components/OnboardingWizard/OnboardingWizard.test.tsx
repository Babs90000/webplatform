import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { OnboardingQuestion } from "../../services/onboardingApi";

const contact = { id: "contact", title: "Vos coordonnées", subtitle: "Toutes facultatives" };
const questions: OnboardingQuestion[] = [
  { id: "business_name", question: "Nom de votre entreprise ?", type: "text", required: true },
  { id: "contact_phone", question: "Téléphone ?", type: "text", required: false, group: contact },
  { id: "contact_email", question: "Email ?", type: "text", required: false, group: contact },
  { id: "target_audience", question: "Vos clients ?", type: "textarea", required: true },
];

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

const { pending, start, getSession } = vi.hoisted(() => ({
  pending: { isPending: false, mutateAsync: vi.fn() },
  start: vi.fn(),
  getSession: vi.fn(),
}));
vi.mock("../../services/onboardingApi", () => ({ onboardingApi: { getSession } }));
vi.mock("../../hooks/useOnboarding", () => ({
  useStartOnboarding: () => ({
    isPending: false,
    error: null,
    mutateAsync: start,
  }),
  useSubmitBaseAnswers: () => pending,
  useSubmitDynamicAnswers: () => pending,
  useGenerateSite: () => pending,
}));

import { OnboardingWizard } from "./OnboardingWizard";
import { ApiError } from "@/lib/api";

beforeEach(() => {
  sessionStorage.clear();
  start.mockReset().mockResolvedValue({ session_id: "s1", project_id: "p1", questions });
  getSession.mockReset().mockResolvedValue({});
  pending.mutateAsync.mockReset();
});

describe("OnboardingWizard — étapes regroupées", () => {
  it("affiche les questions d'un groupe sur un seul écran et compte les étapes", async () => {
    render(<OnboardingWizard />);
    fireEvent.click(screen.getByRole("button", { name: /C'est parti/ }));

    await waitFor(() => expect(screen.getByText("Nom de votre entreprise ?")).toBeInTheDocument());
    // 4 questions → 3 étapes (téléphone + email regroupés)
    expect(screen.getByText("1 / 3")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Plomberie Martin" } });
    fireEvent.click(screen.getByRole("button", { name: /Suivant/ }));

    expect(screen.getByRole("heading", { name: /Vos coordonnées/ })).toBeInTheDocument();
    expect(screen.getByText("Téléphone ?")).toBeInTheDocument();
    expect(screen.getByText("Email ?")).toBeInTheDocument();
    expect(screen.getByText("2 / 3")).toBeInTheDocument();
    expect(screen.getAllByRole("textbox")).toHaveLength(2);

    // Groupe entièrement facultatif : on peut passer sans rien remplir
    fireEvent.click(screen.getByRole("button", { name: /Suivant/ }));
    expect(screen.getByText("Vos clients ?")).toBeInTheDocument();

    // Retour : on retrouve l'écran groupé
    fireEvent.click(screen.getByRole("button", { name: /Retour/ }));
    expect(screen.getByRole("heading", { name: /Vos coordonnées/ })).toBeInTheDocument();
  });
});

describe("OnboardingWizard — reprise", () => {
  const begin = async (name: string) => {
    fireEvent.click(screen.getByRole("button", { name: /C'est parti/ }));
    fireEvent.change(await screen.findByRole("textbox"), { target: { value: name } });
  };

  it("retrouve l'étape et les réponses après un rechargement", async () => {
    const { unmount } = render(<OnboardingWizard />);
    await begin("Plomberie Martin");
    fireEvent.click(screen.getByRole("button", { name: /Suivant/ }));
    unmount();

    render(<OnboardingWizard />);
    expect(screen.getByText("2 / 3")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Vos réponses précédentes");
    fireEvent.click(screen.getByRole("button", { name: /Retour/ }));
    expect(screen.getByRole("textbox")).toHaveValue("Plomberie Martin");
    expect(start).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Tout effacer/ }));
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("pré-remplit les réponses rendues par le serveur", async () => {
    start.mockResolvedValue({
      session_id: "s1", project_id: "p1", questions, answers: { business_name: "Chez Alice" },
    });
    render(<OnboardingWizard />);
    fireEvent.click(screen.getByRole("button", { name: /C'est parti/ }));
    expect(await screen.findByRole("textbox")).toHaveValue("Chez Alice");
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("revient à l'accueil si le projet a été fermé, mais pas sur une coupure", async () => {
    const first = render(<OnboardingWizard />);
    await begin("Plomberie Martin");
    first.unmount();

    getSession.mockRejectedValue(new ApiError(0, "Coupure"));
    const second = render(<OnboardingWizard />);
    await waitFor(() => expect(getSession).toHaveBeenCalled());
    expect(screen.getByRole("textbox")).toHaveValue("Plomberie Martin");
    second.unmount();

    getSession.mockRejectedValue(new ApiError(404, "Introuvable"));
    const third = render(<OnboardingWizard />);
    expect(await screen.findByRole("alert")).toHaveTextContent("n'est plus ouvert");
    third.unmount();

    render(<OnboardingWizard />);
    expect(screen.getByRole("button", { name: /C'est parti/ })).toBeInTheDocument();
  });

  it("garde les réponses et explique l'erreur quand l'envoi échoue", async () => {
    start.mockResolvedValue({ session_id: "s1", project_id: "p1", questions: questions.slice(0, 1) });
    pending.mutateAsync.mockRejectedValue(new ApiError(503, "Service momentanément indisponible."));
    render(<OnboardingWizard />);
    await begin("Plomberie Martin");
    fireEvent.click(screen.getByRole("button", { name: /Continuer/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Service momentanément indisponible.");
    expect(screen.getByRole("textbox")).toHaveValue("Plomberie Martin");
  });
});
