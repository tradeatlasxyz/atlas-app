import { notFound } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Nav } from "@/components/nav";
import { getArticleBySlug, getAllArticleSlugs } from "@/lib/articles";

export async function generateStaticParams() {
  const slugs = getAllArticleSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getArticleBySlug(slug);

  if (!article) {
    return { title: "Article Not Found" };
  }

  return {
    title: `${article.title} | Atlas Blog`,
    description: article.description,
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  const formattedDate = new Date(article.date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>

      {/* Article Header */}
      <header className="py-12 border-b border-border">
        <div className="max-w-3xl mx-auto px-4">
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 text-muted hover:text-accent transition-colors mb-8"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
            Back to Blog
          </Link>

          <h1 className="text-3xl md:text-4xl lg:text-5xl font-display font-light tracking-tight mb-4">
            {article.title}
          </h1>

          <div className="flex items-center gap-4 text-muted">
            <span>{article.author}</span>
            <span>•</span>
            <time dateTime={article.date}>{formattedDate}</time>
          </div>
        </div>
      </header>

      {/* Article Content */}
      <article className="py-12">
        <div className="max-w-3xl mx-auto px-4">
          <div className="prose prose-lg max-w-none dark:prose-invert prose-headings:font-display prose-headings:font-medium prose-headings:tracking-tight prose-h1:text-3xl prose-h2:text-2xl prose-h2:mt-10 prose-h2:mb-4 prose-p:text-muted prose-p:leading-relaxed prose-a:text-accent prose-a:no-underline hover:prose-a:underline prose-strong:text-foreground prose-code:text-accent prose-code:bg-card prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-pre:bg-card prose-pre:border prose-pre:border-border prose-blockquote:border-accent prose-blockquote:text-muted prose-li:text-muted prose-table:border-collapse prose-th:border prose-th:border-border prose-th:bg-card prose-th:px-4 prose-th:py-2 prose-td:border prose-td:border-border prose-td:px-4 prose-td:py-2">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {article.content}
            </ReactMarkdown>
          </div>
        </div>
      </article>

      {/* Footer CTA */}
      <section className="py-16 border-t border-border">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-2xl font-display font-light tracking-tight mb-4">
            Ready to explore AI-evolved strategies?
          </h2>
          <p className="text-muted mb-6">
            Discover our curated vaults and start earning real yield.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/explore"
              className="btn-primary px-6 py-3 rounded-full font-semibold"
            >
              Explore Vaults
            </Link>
            <Link
              href="/blog"
              className="btn-ghost px-6 py-3 rounded-full font-semibold"
            >
              More Articles
            </Link>
          </div>
        </div>
      </section>

      {/* Simple Footer */}
      <footer className="border-t border-border py-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-muted">
          <p>© {new Date().getFullYear()} Atlas. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
