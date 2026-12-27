"use client";

import { useLanguage } from "@/components/language-provider";
import { t } from "@/lib/i18n";

type ValueCard = {
  id: string;
  labelKey: string;
  descKey: string;
};

const values: ValueCard[] = [
  {
    id: "free",
    labelKey: "home.impact.values.free.label",
    descKey: "home.impact.values.free.desc",
  },
  {
    id: "mentorship",
    labelKey: "home.impact.values.mentorship.label",
    descKey: "home.impact.values.mentorship.desc",
  },
  {
    id: "community",
    labelKey: "home.impact.values.community.label",
    descKey: "home.impact.values.community.desc",
  },
];

function ValueCard({ item, index, locale }: { item: ValueCard; index: number; locale: "en" | "ne" }) {
  return (
    <div
      className="bh-card bh-play-hover bh-dashed-hover p-6 text-center space-y-3 hover:-translate-y-0.5 transition-all duration-300"
      style={{
        transitionDelay: `${index * 100}ms`,
      }}
    >
      <div>
        <p className="text-lg font-extrabold text-primary">
          {t(item.labelKey, locale)}
        </p>
      </div>
      <p className="text-xs text-text-secondary leading-relaxed">
        {t(item.descKey, locale)}
      </p>
    </div>
  );
}

export default function ImpactMetrics() {
  const { locale } = useLanguage();
  return (
    <section className="py-16 md:py-20 bg-surface border-b border-border">
      <div className="mx-auto max-w-6xl px-4">


        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {values.map((item, i) => (
            <ValueCard key={item.id} item={item} index={i} locale={locale} />
          ))}
        </div>
      </div>
    </section>
  );
}