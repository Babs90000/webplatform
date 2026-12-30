import { describe, expect, it, vi } from "vitest";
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

const pending = { isPending: false, mutateAsync: vi.fn() };
vi.mock("../../hooks/useOnboarding", () => ({
  useStartOnboarding: () => ({
    isPending: false,
    mutateAsync: vi.fn().mockResolvedValue({ session_id: "s1", project_id: "p1", questions }),
  }),
  useSubmitBaseAnswers: () => pending,
  useSubmitDynamicAnswers: () => pending,
  useGenerateSite: () => pending,
}));

import { OnboardingWizard } from "./OnboardingWizard";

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
