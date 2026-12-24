// @vitest-environment happy-dom

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

import {
  AuthUserProvider,
  PROFILE_RETRY_DELAYS_MS,
  PROFILE_TIMEOUT_MS,
  useAuthUser,
} from "../auth-user-provider";

function Probe() {
  const { user, isLoading } = useAuthUser();
  return <p>{isLoading ? "loading" : user ? `user:${user.sub}` : "signed-out"}</p>;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AuthUserProvider", () => {
  it("reads the profile once and shares the signed-in user", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ sub: "auth0|1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(
      <AuthUserProvider>
        <Probe />
        <Probe />
      </AuthUserProvider>,
    );
    await waitFor(() => expect(screen.getAllByText("user:auth0|1")).toHaveLength(2));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/auth/profile", expect.anything());
  });

  it.each([
    ["https://www.butwalhacks.com/", "", 0],
    ["https://www.butwalhacks.com/", "bh_signed_in=1", 1],
    ["http://localhost:3000/", "", 1],
  ])("on %s with cookie '%s' asks for the profile %i time(s)", async (url, cookie, calls) => {
    const { happyDOM } = window as unknown as { happyDOM: { setURL(u: string): void } };
    const before = window.location.href;
    happyDOM.setURL(url);
    vi.spyOn(document, "cookie", "get").mockReturnValue(cookie);
    const fetchMock = vi.fn(async () => new Response("Unauthorized", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    render(
      <AuthUserProvider>
        <Probe />
      </AuthUserProvider>,
    );
    await waitFor(() => expect(screen.getByText("signed-out")).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledTimes(calls);
    vi.restoreAllMocks();
    happyDOM.setURL(before);
  });

  it("treats a 401 as signed out and never asks again", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetchMock = vi.fn(async () => new Response("Unauthorized", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    render(
      <AuthUserProvider>
        <Probe />
      </AuthUserProvider>,
    );
    await waitFor(() => expect(screen.getByText("signed-out")).toBeInTheDocument());
    // SWR used to retry this on a backoff (5 s, 10 s, ...) for as long as
    // the tab stayed open.
    await vi.advanceTimersByTimeAsync(120_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("treats a 204 as signed out", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));
    render(
      <AuthUserProvider>
        <Probe />
      </AuthUserProvider>,
    );
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
  });

  it("falls back to signed out on a failed probe, then upgrades when a retry finds the session", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("network"))
      .mockResolvedValueOnce(new Response("boom", { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ sub: "auth0|2" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(
      <AuthUserProvider>
        <Probe />
      </AuthUserProvider>,
    );
    // Nothing waits on the app: the first failure settles as signed out...
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(PROFILE_RETRY_DELAYS_MS[0]);
    await vi.advanceTimersByTimeAsync(PROFILE_RETRY_DELAYS_MS[1]);
    // ...and a later retry that finds the session still swaps it in.
    expect(await screen.findByText("user:auth0|2")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it("gives up after the last retry and settles as signed out", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetchMock = vi.fn(async () => new Response("boom", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    render(
      <AuthUserProvider>
        <Probe />
      </AuthUserProvider>,
    );
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(PROFILE_RETRY_DELAYS_MS.length + 1);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(fetchMock).toHaveBeenCalledTimes(PROFILE_RETRY_DELAYS_MS.length + 1);
    vi.useRealTimers();
  });

  it("times out a hanging probe and settles as signed out", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // A paused or unreachable app origin: the request never answers until
    // it is aborted.
    const fetchMock = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(
      <AuthUserProvider>
        <Probe />
      </AuthUserProvider>,
    );
    expect(screen.getByText("loading")).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(PROFILE_TIMEOUT_MS);
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
    vi.useRealTimers();
  });
});
