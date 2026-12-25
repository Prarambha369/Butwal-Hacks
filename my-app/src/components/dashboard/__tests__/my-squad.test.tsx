// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@/lib/actions/my-reads", () => ({
  getMyTeams: vi.fn(),
  getMyPendingInvites: vi.fn(async () => []),
  getTeamJoinRequests: vi.fn(async () => []),
  searchHackers: vi.fn(),
}));
vi.mock("@/lib/actions/teams", () => ({ sendTeamInvite: vi.fn() }));

import { getMyTeams, searchHackers } from "@/lib/actions/my-reads";
import { sendTeamInvite } from "@/lib/actions/teams";
import InviteHackerModal from "../invite-hacker-modal";
import TeamManagement from "../team-management";

const asha = { id: "p1", bh_id: "BH-26-001", full_name: "Asha Rai", avatar_url: null, is_captain: true };
const squad = (id: string, name: string) => ({ id, name, event: "Demo Day", members: [asha] });

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("My Squad", () => {
  it("shows a team to someone who is on two", async () => {
    vi.mocked(getMyTeams).mockResolvedValue({ profileId: "p1", teams: [squad("t1", "Lumbini"), squad("t2", "Tansen")] } as never);
    render(<TeamManagement />);
    await waitFor(() => expect(screen.getByText("Lumbini")).toBeDefined());
    expect(screen.getByText("Asha Rai")).toBeDefined();

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "t2" } });
    expect(screen.getByText("Tansen")).toBeDefined();
  });

  it("offers a way to start when there is no team yet", async () => {
    vi.mocked(getMyTeams).mockResolvedValue({ profileId: "p1", teams: [] });
    render(<TeamManagement />);
    const link = await waitFor(() => screen.getByRole("link", { name: /create/i }));
    expect(link.getAttribute("href")).toBe("/teams/create");
  });
});

describe("invite", () => {
  it("invites the chosen person to this team", async () => {
    vi.mocked(searchHackers).mockResolvedValue([{ ...asha, id: "p2", full_name: "Bikash Thapa" }] as never);
    vi.mocked(sendTeamInvite).mockResolvedValue({ success: true });
    const onSuccess = vi.fn();
    render(<InviteHackerModal teamId="t1" onClose={vi.fn()} onSuccess={onSuccess} />);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Bikash" } });
    const person = await waitFor(() => screen.getByText("Bikash Thapa"));
    fireEvent.click(person.closest("div.flex")!.parentElement!.querySelector("button")!);

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(sendTeamInvite).toHaveBeenCalledWith("t1", "p2");
  });
});
