// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SlugField } from "@/components/organizer/slug-field";

afterEach(cleanup);

const show = (title: string) => render(<SlugField value="" fallbackTitle={title} onChange={vi.fn()} />);
const complaint = () => screen.queryByText(/no characters usable in a URL/);

it("does not complain before anything is typed", () => {
  show("");
  expect(complaint()).toBeNull();
});

it("complains once the title has nothing usable in an address", () => {
  show("हाम्रो");
  expect(complaint()).not.toBeNull();
});
