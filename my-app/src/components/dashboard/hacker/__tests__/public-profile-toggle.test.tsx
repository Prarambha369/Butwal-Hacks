// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { toast } from "sonner";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/actions/profile", () => ({ setProfileListed: vi.fn() }));

import { setProfileListed } from "@/lib/actions/profile";
import { PublicProfileToggle } from "../public-profile-toggle";

const save = vi.mocked(setProfileListed);
const getSwitch = () => screen.getByRole("switch", { name: "Make my profile public" });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PublicProfileToggle", () => {
  it("goes public and back, and links to the page only while it is public", async () => {
    save.mockResolvedValue({ success: true });
    render(<PublicProfileToggle initialListed={false} profileUrl="https://x/p/BH-1" />);
    expect(getSwitch()).not.toBeChecked();
    expect(screen.queryByRole("link")).toBeNull();

    fireEvent.click(getSwitch());
    expect(await screen.findByRole("link")).toHaveAttribute("href", "https://x/p/BH-1");
    expect(save).toHaveBeenLastCalledWith(true);

    fireEvent.click(getSwitch());
    await waitFor(() => expect(getSwitch()).not.toBeChecked());
    expect(save).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("shows no link for a public profile without a BH ID", () => {
    render(<PublicProfileToggle initialListed />);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("stays off and shows the reason when the save is refused", async () => {
    save.mockResolvedValue({ success: false, error: "Please take the phone number out of your bio." });
    render(<PublicProfileToggle initialListed={false} profileUrl="https://x/p/BH-1" />);
    fireEvent.click(getSwitch());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Please take the phone number out of your bio."));
    expect(getSwitch()).not.toBeChecked();
  });
});
