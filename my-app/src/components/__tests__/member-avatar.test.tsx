// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  default: ({ unoptimized: _u, priority: _p, ...props }: Record<string, unknown>) => <img {...(props as object)} />,
}));

import Navbar from "../sections/Navbar";
import { AuthUserProvider, memberIdentity, useAuthUser } from "../auth-user-provider";
import { PersonAvatar } from "../ui/person-avatar";
import { getInitials } from "@/lib/utils";

const MINE = "https://res.cloudinary.com/made-up/image/upload/v1/mine.png";
const PROVIDER = "https://lh3.googleusercontent.com/a/provider";
const LETTERS = "https://s.gravatar.com/avatar/abc?s=480&r=pg&d=https%3A%2F%2Fcdn.auth0.com%2Favatars%2Fas.png";
const USER = { sub: "auth0|a", name: "asha@example.com", email: "asha@example.com", picture: PROVIDER };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("getInitials", () => {
  it.each([
    ["Asha Gurung", "AG"],
    ["Asha Kumari Devi Gurung", "AG"],
    ["asha", "A"],
    ["  आशा  गुरुङ ", "आग"],
    ["", "?"],
    [null, "?"],
  ])("%s gives %s", (name, initials) => expect(getInitials(name)).toBe(initials));
});

describe("memberIdentity", () => {
  it("prefers the profile name and photo over the sign-in provider's", () => {
    expect(memberIdentity({ ...USER, member: { full_name: "Asha Gurung", avatar_url: MINE } })).toEqual({ name: "Asha Gurung", picture: MINE });
  });

  it("uses the sign-in provider's when the profile has none", () => {
    expect(memberIdentity({ ...USER, member: { full_name: "", avatar_url: null } })).toEqual({ name: USER.name, picture: PROVIDER });
    expect(memberIdentity(USER)).toEqual({ name: USER.name, picture: PROVIDER });
  });

  it("asks Gravatar for a real picture or nothing, never the two-letter drawing", () => {
    const { picture } = memberIdentity({ ...USER, picture: LETTERS });
    expect(new URL(picture!).searchParams.get("d")).toBe("404");
  });
});

describe("PersonAvatar", () => {
  it("shows initials instead of cut-off text when the picture does not load, and tries a new one", () => {
    const { container, rerender } = render(<PersonAvatar src={MINE} name="Asha Gurung" size={32} />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("AG")).toBeInTheDocument();

    rerender(<PersonAvatar src={PROVIDER} name="Asha Gurung" size={32} />);
    expect(container.querySelector("img")).toHaveAttribute("src", PROVIDER);
  });

  it("keeps the name for screen readers when the picture is the only label", () => {
    render(<PersonAvatar src={null} name="Asha Gurung" size={32} alt="Asha Gurung" />);
    expect(screen.getByRole("img", { name: "Asha Gurung" })).toHaveTextContent("AG");
  });
});

describe("Navbar account menu", () => {
  function SaveProfile() {
    const { setMemberProfile } = useAuthUser();
    return <button onClick={() => setMemberProfile({ avatar_url: "https://example.com/new.png", full_name: "Asha G. Gurung" })}>save</button>;
  }

  it("shows the profile name and photo, and a newly saved one without asking the server again", async () => {
    const fetchMock = vi.fn(async () => Response.json({ ...USER, member: { full_name: "Asha Gurung", avatar_url: MINE } }));
    vi.stubGlobal("fetch", fetchMock);
    render(
      <AuthUserProvider>
        <Navbar />
        <SaveProfile />
      </AuthUserProvider>,
    );
    const button = await screen.findByRole("button", { name: "Account menu" });
    expect(button.querySelector("img")!.getAttribute("src")).toMatch(/mine\.png$/);
    fireEvent.click(button);
    expect(screen.getAllByText("Asha Gurung").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByText("save"));
    await waitFor(() => expect(button.querySelector("img")).toHaveAttribute("src", "https://example.com/new.png"));
    expect(screen.getAllByText("Asha G. Gurung").length).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to initials from the profile name when every picture is missing", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ...USER, picture: undefined, member: { full_name: "Asha Gurung", avatar_url: null } })));
    render(
      <AuthUserProvider>
        <Navbar />
      </AuthUserProvider>,
    );
    expect(await screen.findByRole("button", { name: "Account menu" })).toHaveTextContent("AG");
  });
});
