import SafeJsonLd from "@/lib/json-ld";
import { breadcrumbListJsonLd, type BreadcrumbCrumb } from "@/lib/schema";

/**
 * BreadcrumbList structured data for a nested page (Home is prepended).
 * Server component, renders only a <script type="application/ld+json">;
 * the visible trail, where a page has one, is components/breadcrumbs.tsx.
 */
export default function BreadcrumbJsonLd({ crumbs }: { crumbs: BreadcrumbCrumb[] }) {
  return <SafeJsonLd data={breadcrumbListJsonLd(crumbs)} />;
}
