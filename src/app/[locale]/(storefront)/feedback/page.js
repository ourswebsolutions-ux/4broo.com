import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { PageHeader } from "@/components/layout/PageHeader";
import Link from "@/i18n/Link";
import { getTranslator } from "@/i18n/server";
import { createMetadata } from "@/utils/seo";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslator(locale);
  return createMetadata({ title: t("feedback.title"), description: t("feedback.intro"), path: "/feedback", locale });
}

export default async function FeedbackPage({ params }) {
  const t = await getTranslator((await params).locale);
  return (
    <>
      <PageHeader title={t("feedback.title")} eyebrow={t("feedback.eyebrow")} description={t("feedback.intro")} breadcrumbs={[{ label: t("feedback.title") }]} homeLabel={t("breadcrumb.home")} breadcrumbLabel={t("breadcrumb.label")} />
      <section className="container-page section-y-sm">
        <div className="mx-auto flex max-w-xl flex-col gap-8">
          <FeedbackForm />
          <p className="text-sm text-subtle">
            {t("feedback.orderHelp")}{" "}
            <Link href="/contact" className="text-ink underline underline-offset-4">
              {t("footer.links.contact")}
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
