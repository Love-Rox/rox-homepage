import { Meta } from "@/components/global/meta";
import { PageProps } from "waku/router";
import { loadMarkdownBySlug } from "@/lib/markdown-loader";
import { BlogPost } from "@/components/blog/blog-post";
import { Breadcrumbs, generateBreadcrumbItems } from "@/components/common/breadcrumbs";
import {
  BreadcrumbSchema,
  ArticleSchema,
  FAQPageSchema,
  HowToSchema,
} from "@/components/seo/structured-data";

// Blog index data
const blogIndexData = {
  en: {
    title: "Blog",
    backToList: "← Back to all posts",
  },
  ja: {
    title: "ブログ",
    backToList: "← すべての投稿に戻る",
  },
};

export default async function BlogPostPage({
  params: { lang, slug },
}: PageProps<"/[lang]/blog/[slug]">) {
  const locale = (lang as "en" | "ja") || "en";
  const indexData = blogIndexData[locale];
  const content = await loadMarkdownBySlug("blog", slug, locale);

  if (!content) {
    return (
      <div className="mx-auto max-w-7xl px-4 pt-32 pb-24 sm:px-6 lg:px-8">
        <Meta
          title="Not Found - Rox"
          description="The requested blog post could not be found."
          url={`/${locale}/blog/${slug}`}
          lang={locale}
        />
        <h1 className="text-4xl font-bold text-slate-900 dark:text-slate-100 mb-4">
          Post Not Found
        </h1>
        <p className="text-slate-600 dark:text-slate-300">
          The requested blog post could not be found.
        </p>
      </div>
    );
  }

  const ogParams = new URLSearchParams({ title: content.metadata.title });
  ogParams.set("eyebrow", `${indexData.title} · ${locale.toUpperCase()}`);
  if (content.metadata.author) ogParams.set("author", content.metadata.author);
  const ogUrl = `/api/og?${ogParams.toString()}`;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-32 pb-24 sm:px-6 lg:px-8">
      <Meta
        title={`${content.metadata.title} - ${indexData.title} - Rox`}
        description={content.metadata.excerpt || content.metadata.description}
        image={ogUrl}
        url={`/${locale}/blog/${slug}`}
        lang={locale}
      />
      <BreadcrumbSchema
        items={generateBreadcrumbItems(
          [
            { label: indexData.title, href: `/${locale}/blog` },
            { label: content.metadata.title, href: `/${locale}/blog/${slug}` },
          ],
          locale,
        )}
      />
      <ArticleSchema
        title={content.metadata.title}
        description={content.metadata.excerpt || content.metadata.description || ""}
        url={`/${locale}/blog/${slug}`}
        image={ogUrl}
        {...(content.metadata.date && { datePublished: content.metadata.date })}
        {...(content.metadata.updated && { dateModified: content.metadata.updated })}
        author={content.metadata.author || "Rox Team"}
      />
      {content.metadata.faq && <FAQPageSchema faq={content.metadata.faq} />}
      {content.metadata.howto && <HowToSchema howto={content.metadata.howto} />}

      <Breadcrumbs
        items={[
          { label: indexData.title, href: `/${locale}/blog` },
          { label: content.metadata.title },
        ]}
        lang={locale}
      />

      <BlogPost
        content={content.html}
        date={
          content.metadata.date
            ? new Date(content.metadata.date).toLocaleDateString(locale, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })
            : ""
        }
        updatedDate={
          content.metadata.updated
            ? new Date(content.metadata.updated).toLocaleDateString(locale, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })
            : undefined
        }
        author={content.metadata.author || "Rox Team"}
        lang={locale}
        backLabel={indexData.backToList}
      />
    </div>
  );
}

export const getConfig = async () => {
  return {
    render: "dynamic",
  } as const;
};
