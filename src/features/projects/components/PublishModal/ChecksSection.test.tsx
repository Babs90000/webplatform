import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { siteQualityApi, type SiteCheck } from "../../services/siteQualityApi";
import { ChecksSection } from "./ChecksSection";

vi.mock("../../services/siteQualityApi", () => ({ siteQualityApi: { checks: vi.fn() } }));

const legal: SiteCheck = {
  id: "legal",
  level: "important",
  title: "Les mentions légales manquent",
  examples: [],
  pages: ["index.html"],
  fix: null,
};
const links: SiteCheck = {
  id: "broken-links",
  level: "important",
  title: "Des liens mènent à une page qui n'existe pas",
  examples: ["tarifs.html"],
  pages: ["index.html"],
  fix: "Corrige les liens.",
};

const open = (checks: SiteCheck[]) => {
  vi.mocked(siteQualityApi.checks).mockResolvedValue(checks);
  const onFix = vi.fn();
  const onOpenLegal = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ChecksSection projectId="p1" onFix={onFix} onOpenLegal={onOpenLegal} />
    </QueryClientProvider>,
  );
  return { onFix, onOpenLegal };
};

describe("ChecksSection", () => {
  it("transmet à l'IA ce qu'elle peut corriger, et rien d'autre", async () => {
    const { onFix, onOpenLegal } = open([links, legal]);
    expect(await screen.findByText("2 points importants à régler")).toBeInTheDocument();
    expect(screen.getByText("Accueil : « tarifs.html »")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Faire corriger/ }));
    expect(onFix.mock.calls[0][0]).toContain("Corrige les liens. Fichiers : index.html.");
    expect(onFix.mock.calls[0][0].split("\n")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter mes mentions légales" }));
    expect(onOpenLegal).toHaveBeenCalled();
  });

  it("ne propose pas l'IA quand elle n'y peut rien", async () => {
    open([legal]);
    await screen.findByText("1 point important à régler");
    expect(screen.queryByRole("button", { name: /Faire corriger/ })).toBeNull();
  });

  it("rassure quand tout va bien", async () => {
    open([]);
    expect(await screen.findByText(/tout est en ordre/)).toBeInTheDocument();
  });
});
