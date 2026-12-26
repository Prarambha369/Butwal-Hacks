// @vitest-environment happy-dom

import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import ImageCropDialog from "@/components/image-crop-dialog";
import AvatarPreviewModal from "@/components/dashboard/hacker/avatar-preview-modal";

afterEach(cleanup);

const file = new File(["x"], "a.png", { type: "image/png" });

function open(onCancel = vi.fn()) {
  render(<ImageCropDialog file={file} aspectRatio={1} onConfirm={vi.fn()} onCancel={onCancel} />);
  return onCancel;
}

describe("ImageCropDialog", () => {
  it("zooms with the buttons and the slider", () => {
    open();
    fireEvent.click(screen.getByTitle("Zoom in"));
    expect(screen.getByText("120%")).toBeInTheDocument();
    fireEvent.click(screen.getByTitle("Zoom in"));
    fireEvent.click(screen.getByTitle("Zoom out"));
    expect(screen.getByText("120%")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "150" } });
    expect(screen.getByText("150%")).toBeInTheDocument();
  });

  it("pans the image on drag", () => {
    open();
    const img = screen.getByAltText("Crop preview");
    img.setPointerCapture = vi.fn();
    fireEvent.pointerDown(img, { clientX: 10, clientY: 10 });
    fireEvent.pointerMove(img, { clientX: 60, clientY: 40 });
    expect(img.style.transform).toBe("translate(50px, 30px)");
  });

  it("cancels", () => {
    const onCancel = open();
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});

describe("AvatarPreviewModal", () => {
  it("closes from the close button", () => {
    const onClose = vi.fn();
    render(<AvatarPreviewModal avatarUrl={null} seed="s" fullName="A" onClose={onClose} />);
    fireEvent.click(screen.getByLabelText("Close preview"));
    expect(onClose).toHaveBeenCalled();
  });
});
