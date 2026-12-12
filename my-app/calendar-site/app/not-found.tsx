import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-6 pt-16">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="text-6xl font-extrabold tracking-tight text-primary">404</h1>
        <p className="text-text-secondary">There is no festival page at this address.</p>
        <Link href="/" className="inline-flex min-h-[44px] items-center font-semibold text-primary-red hover:underline">
          See all festivals
        </Link>
      </div>
    </div>
  );
}
