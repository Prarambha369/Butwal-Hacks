// @vitest-environment happy-dom

import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { StrictMode } from "react";
import { render, cleanup, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import ImageCropDialog from "@/components/image-crop-dialog";
import AvatarPreviewModal from "@/components/dashboard/hacker/avatar-preview-modal";

const file = new File(["x"], "a.png", { type: "image/png" });
const FRAME = 300;

const drawImage = vi.fn();
beforeEach(() => {
  drawImage.mockClear();
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(FRAME);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(new Blob(["out"])));
  HTMLElement.prototype.setPointerCapture = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function open(photo: { w: number; h: number }, props: Partial<Parameters<typeof ImageCropDialog>[0]> = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(<ImageCropDialog file={file} aspectRatio={1} round onConfirm={onConfirm} onCancel={onCancel} {...props} />);
  const img = document.querySelector("img")!;
  Object.defineProperties(img, { naturalWidth: { value: photo.w }, naturalHeight: { value: photo.h } });
  fireEvent.load(img);
  return { onConfirm, onCancel, img, stage: screen.getByRole("application") };
}

/** The part of the photo that was saved: [x, y, width, height]. */
function savedPart() {
  drawImage.mockClear();
  fireEvent.click(screen.getByRole("button", { name: /apply/i }));
  return drawImage.mock.calls[0].slice(1, 5) as number[];
}

const LANDSCAPE = { w: 3000, h: 1500 };

describe("ImageCropDialog", () => {
  it("saves a square part of a landscape photo, not the whole width squeezed", () => {
    const { onConfirm } = open(LANDSCAPE);
    expect(savedPart()).toEqual([750, 0, 1500, 1500]);
    expect(drawImage.mock.calls[0].slice(5)).toEqual([0, 0, 1200, 1200]);
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("does not upload when it is closed while the file is still being made", () => {
    let finish: BlobCallback = () => {};
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation((done) => void (finish = done));
    const { onConfirm } = open(LANDSCAPE);
    savedPart();
    cleanup(); // the parent removes the dialog on cancel
    finish(new Blob(["out"]));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("draws the photo at its own proportions, covering the frame", () => {
    const { img } = open(LANDSCAPE);
    expect(img.style.width).toBe("200%");
    expect(img.style.height).toBe("100%");
    expect(img).toHaveClass("max-w-none");
  });

  it("follows a drag and stops at the photo's edge", () => {
    const { stage } = open(LANDSCAPE);
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 160, clientY: 100 });
    // 60 of the frame's 300 pixels is a fifth of the 1500 shown.
    expect(savedPart()).toEqual([450, 0, 1500, 1500]);
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 9000, clientY: 9000 });
    expect(savedPart()).toEqual([0, 0, 1500, 1500]);
    fireEvent.pointerUp(stage, { pointerId: 1 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 0, clientY: 0 });
    expect(savedPart()).toEqual([0, 0, 1500, 1500]);
  });

  it("ignores a second finger", () => {
    const { stage } = open(LANDSCAPE);
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerDown(stage, { pointerId: 2, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(stage, { pointerId: 2, clientX: 300, clientY: 0 });
    expect(savedPart()).toEqual([750, 0, 1500, 1500]);
  });

  it("moves with the arrow keys", () => {
    const { stage } = open(LANDSCAPE);
    fireEvent.keyDown(stage, { key: "ArrowLeft" });
    expect(savedPart()).toEqual([825, 0, 1500, 1500]);
  });

  it("zooms from 100% up, with named controls, and comes back to a covered frame", () => {
    const { stage } = open(LANDSCAPE);
    const slider = screen.getByRole("slider", { name: "Zoom" });
    expect(slider).toHaveAttribute("aria-valuetext", "100%");
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(slider).toHaveAttribute("aria-valuetext", "100%");
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(slider).toHaveAttribute("aria-valuetext", "120%");

    fireEvent.change(slider, { target: { value: "2" } });
    for (let i = 0; i < 40; i++) fireEvent.keyDown(stage, { key: "ArrowUp" });
    expect(savedPart()).toEqual([1125, 750, 750, 750]);
    fireEvent.change(slider, { target: { value: "1" } });
    expect(savedPart()).toEqual([750, 0, 1500, 1500]);
  });

  it("does not submit the form behind it when Enter is pressed on the zoom slider", () => {
    open(LANDSCAPE);
    const slider = screen.getByRole("slider");
    // fireEvent returns false when the browser's own action was prevented.
    expect(fireEvent.keyDown(slider, { key: "Enter" })).toBe(false);
    expect(fireEvent.keyDown(slider, { key: "ArrowRight" })).toBe(true);
  });

  it("is a named dialog without the ratio label or the pixel size", () => {
    open(LANDSCAPE);
    expect(screen.getByRole("dialog", { name: "Adjust Profile Photo" })).toBeInTheDocument();
    expect(screen.queryByText(/1:1|16:9|3000/)).toBeNull();
  });

  it("names a square crop that is not a profile photo as a logo, with a square frame", () => {
    open(LANDSCAPE, { round: false });
    expect(screen.getByRole("dialog", { name: "Adjust Logo" }).querySelector(".rounded-full")).toBeNull();
  });

  it("says so when the picture cannot be read, and does not offer to save it", () => {
    render(<ImageCropDialog file={file} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.error(document.querySelector("img")!);
    expect(screen.getByRole("alert")).toHaveTextContent(/could not be opened/i);
    expect(screen.getByRole("button", { name: /apply/i })).toBeDisabled();
  });

  it("cancels with the button and with Escape", () => {
    const onCancel = vi.fn();
    render(<ImageCropDialog file={file} onConfirm={vi.fn()} onCancel={onCancel} />, { wrapper: StrictMode });
    expect(onCancel).not.toHaveBeenCalled(); // the development double mount is not a cancel

    fireEvent(screen.getByRole("dialog"), new Event("cancel")); // what the browser sends on Escape
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(2);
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
