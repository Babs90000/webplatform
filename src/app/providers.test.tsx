import { describe, expect, it } from "vitest";
import { act, render } from "@testing-library/react";
import { getQueryClient } from "@/lib/queryClient";
import { useAuthStore } from "@/store/auth";
import type { JwtUser } from "@/types";
import { Providers } from "./providers";

const user = (id: string): JwtUser => ({ id, email: `${id}@example.test`, tenant_id: `t-${id}` }) as JwtUser;
const KEY = ["projects", "active"];

describe("changement de compte", () => {
  it("oublie les données du compte précédent", () => {
    render(<Providers>page</Providers>);
    act(() => useAuthStore.setState({ token: "a", user: user("alice") }));
    getQueryClient().setQueryData(KEY, ["Site Alice"]);

    act(() => useAuthStore.setState({ isLoading: true }));
    expect(getQueryClient().getQueryData(KEY)).toEqual(["Site Alice"]);

    act(() => useAuthStore.getState().logout());
    expect(getQueryClient().getQueryData(KEY)).toBeUndefined();
  });
});
