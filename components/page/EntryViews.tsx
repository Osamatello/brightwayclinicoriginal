import { arPathOf, enPathOf } from "@/lib/i18n-data";
import { articleSources, arabicOnlySources, treatmentAnswers, treatmentFaqs } from "@/content/seo-answers";
import { formatDate, postsEn, readingMinutes, type Entry } from "@/lib/content";
import { services as serviceCards } from "@/content/home";
import { clinic } from "@/content/site";
import { CLINIC_ID, DOCTOR_ID, JsonLd, faqFromHtml, ldText } from "@/lib/schema";
import { getLang, l, t } from "@/lib/i18n";
import { BreadcrumbSchema } from "@/components/page/PageParts";
import BlogGrid from "@/components/blog/BlogGrid";
import PostBody from "@/components/blog/PostBody";
import PostHero from "@/components/blog/PostHero";
import TreatmentHero from "@/components/treatment/TreatmentHero";
import TreatmentBody from "@/components/treatment/TreatmentBody";
import MoreTreatments from "@/components/treatment/MoreTreatments";
import TreatmentCta from "@/components/treatment/TreatmentCta";
import Faq from "@/components/home/Faq";
import { faqPhotos, heroImages, hideOldImages, moreTreatments, postTreatment, treatmentFigures } from "@/content/treatments";

/** A treatment page. `enPath` is the English address, which all the page's photos and links are keyed by. */
export function ServicePage({ entry, enPath }: { entry: Entry; enPath: string }) {
  const card = serviceCards.find((s) => s.href === enPath);
  const picked = moreTreatments[enPath]?.map((href) => serviceCards.find((s) => s.href === href)).filter((s) => s !== undefined);
  const others = picked?.length ? picked : serviceCards.filter((s) => s.href !== enPath).slice(0, 4);
  const qa = treatmentAnswers[enPath];
  const faqs = treatmentFaqs[enPath];
  const schema = {
    "@context": "https://schema.org",
    "@type": "MedicalProcedure",
    name: entry.title,
    description: entry.seo.description,
    url: `${clinic.url}${encodeURI(entry.path)}`,
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <BreadcrumbSchema items={[{ name: t("Services"), path: l("/services/") }, { name: entry.title, path: entry.path }]} />
      <FaqSchema html={entry.html} extra={faqs} />
      <TreatmentHero title={entry.title} intro={card?.text} image={heroImages[enPath] || card?.img || entry.featured} />
      <TreatmentBody html={entry.html} figures={treatmentFigures[enPath]} hideOldImages={hideOldImages.has(enPath)} answer={qa && (getLang() === "ar" ? qa.ar : qa.en)} sources={qa?.sources} />
      {faqs && <Faq items={faqs} photo={faqPhotos[enPath]} />}
      <MoreTreatments services={others} total={serviceCards.length} />
      <TreatmentCta />
    </>
  );
}

export function PostPage({ entry }: { entry: Entry }) {
  // The treatment this article is about: its page is linked first under the article, and its articles come first in "Keep reading"
  const topicOf = (path: string) => postTreatment[decodeURI(path)] ?? postTreatment[enPathOf(path) ?? ""];
  const topic = topicOf(entry.path);
  const others = postsEn().filter((p) => p.id !== entry.id);
  const sameTopic = (p: Entry) => (topic && topicOf(p.path) === topic ? 0 : 1);
  const related = [...others].sort((a, b) => sameTopic(a) - sameTopic(b)).slice(0, 3);
  const treatments = (topic ? [topic, ...(moreTreatments[topic] ?? [])] : serviceCards.map((s) => s.href))
    .slice(0, 4)
    .map((href) => serviceCards.find((s) => s.href === href))
    .filter((s) => s !== undefined);
  const sources = articleSources[getLang() === "ar" ? (enPathOf(entry.path) ?? "") : entry.path] ?? arabicOnlySources[decodeURI(entry.path)] ?? [];
  const schema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: entry.title,
    description: entry.seo.description,
    datePublished: withDubaiTz(entry.date),
    dateModified: withDubaiTz(entry.modified),
    image: entry.featured ? `${clinic.url}${entry.featured}` : undefined,
    url: `${clinic.url}${encodeURI(entry.path)}`,
    // the page itself, reviewed by Dr. Hasan (shown under the title)
    mainEntityOfPage: { "@type": "WebPage", "@id": `${clinic.url}${encodeURI(entry.path)}`, reviewedBy: { "@id": DOCTOR_ID } },
    inLanguage: getLang(),
    citation: sources.length ? sources.map((s) => s.url) : undefined,
    author: { "@id": CLINIC_ID },
    publisher: { "@id": CLINIC_ID },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <BreadcrumbSchema items={[{ name: t("Blog"), path: l("/blog/") }, { name: entry.title, path: entry.path }]} />
      <FaqSchema html={entry.html} />
      <PostHero title={entry.title} meta={`${formatDate(entry.date)} · ${readingMinutes(entry.html)} ${t("min read")}`} />
      <PostBody title={entry.title} html={entry.html} featured={entry.featured} sources={sources} />
      <MoreTreatments services={treatments} total={serviceCards.length} />
      <BlogGrid posts={related} keepReading />
    </>
  );
}

/** Post dates are Dubai local time without a zone; Google wants one in the schema. */
function withDubaiTz(date?: string) {
  if (!date) return undefined;
  return /T\d{2}:\d{2}(:\d{2})?$/.test(date) ? `${date}+04:00` : date;
}

/** One FAQPage: the article's own question headings, plus the page's question list shown under the article. */
function FaqSchema({ html, extra = [] }: { html: string; extra?: { q: string; a: string }[] }) {
  const own = faqFromHtml(html)?.mainEntity ?? [];
  const listed = extra.map((f) => ({ "@type": "Question" as const, name: ldText(f.q), acceptedAnswer: { "@type": "Answer" as const, text: ldText(f.a) } }));
  const mainEntity = [...own.filter((o) => !listed.some((x) => x.name === o.name)), ...listed];
  return mainEntity.length ? <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity }} /> : null;
}
