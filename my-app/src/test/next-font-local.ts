/** `next/font/local` is a compiler transform; under Vitest there is nothing to load. */
export default function localFont() {
  return { className: "", style: { fontFamily: "test-font" } };
}
