"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/components/language-provider";
import { cloudinaryImageLoader } from "@/lib/cloudinary-url";
import { t } from "@/lib/i18n";

/** Wide shots already in the public gallery. Young people are in them, so never a close-up of a face. */
const PHOTOS = [
  {
    id: "b286c7ea-eaeb-46ba-ab6d-52341a1a2185",
    file: "hackday-butwal/img_5234.jpg",
    captionKey: "home.photos.hackday",
    alt: "Teams at their tables with laptops in a bright hall at HackDay Butwal",
  },
  {
    id: "7950ce2b-2ecf-4156-abab-1b810fb2def8",
    file: "daydream-butwal/vwsdmyraiixdwq29v4d0.jpg",
    captionKey: "home.photos.daydream",
    alt: "A full room of students, seen from behind, listening to a talk at Daydream Butwal",
  },
  {
    id: "6b4c4bc2-ad55-46af-9a35-8e13b65f3b79",
    file: "daydream-butwal/ukyenw4fp4jidpe3qnxd.jpg",
    captionKey: "home.photos.daydream",
    alt: "Participants at round tables in a large hall at Daydream Butwal",
  },
];

export default function EventPhotos() {
  const { locale } = useLanguage();
  return (
    <section aria-labelledby="event-photos" className="py-16 md:py-20 bg-surface border-b border-border">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 id="event-photos" className="text-3xl md:text-5xl font-bold tracking-tight text-primary leading-[1.05]">
            {t("home.photos.title", locale)}
          </h2>
          <Link prefetch={false} href="/gallery" className="inline-flex min-h-11 items-center font-semibold text-primary-red hover:underline">
            {t("home.photos.all", locale)}
          </Link>
        </div>
        <ul className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {PHOTOS.map(({ id, file, captionKey, alt }) => (
            <li key={id}>
              <figure>
                <Image
                  src={`https://res.cloudinary.com/rs6xky5b/image/upload/${file}`}
                  loader={cloudinaryImageLoader(null, 800)}
                  alt={alt}
                  width={600}
                  height={400}
                  sizes="(min-width: 1152px) 368px, (min-width: 768px) 33vw, 100vw"
                  className="aspect-[3/2] w-full rounded-xl object-cover"
                />
                <figcaption className="mt-3 text-sm text-secondary">{t(captionKey, locale)}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
