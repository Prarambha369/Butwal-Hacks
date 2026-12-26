// @vitest-environment happy-dom
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider, useLanguage } from "@/components/language-provider";

function Toggle({ name }: { name: string }) {
  const { locale, setLocale } = useLanguage();
  return (
    <button aria-label={name} onClick={() => setLocale("ne")}>
      {locale}
    </button>
  );
}

const shown = (name: string) => screen.getByLabelText(name).textContent;

describe("LanguageProvider", () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it("keeps Nepali after a reload", () => {
    const page = (
      <StrictMode>
        <LanguageProvider>
          <Toggle name="toggle" />
        </LanguageProvider>
      </StrictMode>
    );
    render(page);
    expect(shown("toggle")).toBe("en");
    fireEvent.click(screen.getByLabelText("toggle"));
    expect(shown("toggle")).toBe("ne");

    cleanup(); // the page goes away, the saved choice stays
    render(page);
    expect(shown("toggle")).toBe("ne");
    expect(document.documentElement.lang).toBe("ne");
  });

  it("does not write over the saved choice, even when a page nests a second provider", () => {
    localStorage.setItem("bh-locale", "ne");
    render(
      <LanguageProvider>
        <Toggle name="outer" />
        <LanguageProvider>
          <Toggle name="inner" />
        </LanguageProvider>
      </LanguageProvider>,
    );
    expect(shown("outer")).toBe("ne");
    expect(shown("inner")).toBe("ne");
    expect(localStorage.getItem("bh-locale")).toBe("ne");
  });
});
