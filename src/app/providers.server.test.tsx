// @vitest-environment node
import React from "react";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { dehydrate, HydrationBoundary, QueryClient, useQuery } from "@tanstack/react-query";
import { Providers } from "./providers";

const Sites: React.FC = () => {
  const { data } = useQuery<string[]>({
    queryKey: ["projects", "active"],
    queryFn: () => [],
    enabled: false,
  });
  return <p>{data?.join(", ") ?? "aucun"}</p>;
};

/** Même montage que le tableau de bord : données lues sur le serveur, puis page rendue. */
const renderPage = (sites?: string[]): string => {
  const prefetched = new QueryClient();
  if (sites) prefetched.setQueryData(["projects", "active"], sites);
  return renderToString(
    <Providers>
      <HydrationBoundary state={dehydrate(prefetched)}>
        <Sites />
      </HydrationBoundary>
    </Providers>,
  );
};

describe("pages préparées par le serveur", () => {
  it("ne contiennent que les données du compte qui les demande", () => {
    expect(renderPage(["Site Alice"])).toContain("Site Alice");
    expect(renderPage(["Site Bob"])).toBe("<p>Site Bob</p>");
    expect(renderPage()).toBe("<p>aucun</p>");
  });
});
