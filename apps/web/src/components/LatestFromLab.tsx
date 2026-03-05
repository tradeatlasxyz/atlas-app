import Link from "next/link";
import { getLatestArticles, type Article } from "@/lib/articles";

function ArticleCard({ article }: { article: Article }) {
  const formattedDate = new Date(article.date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <Link href={`/blog/${article.slug}`} className="block group">
      <article className="card p-6 h-full hover:border-accent/50 transition-all duration-300 group-hover:-translate-y-1">
        <div className="flex items-center gap-2 text-sm text-muted mb-3">
          <time dateTime={article.date}>{formattedDate}</time>
          <span>•</span>
          <span>{article.author}</span>
        </div>

        <h3 className="text-xl font-semibold mb-3 group-hover:text-accent transition-colors">
          {article.title}
        </h3>

        <p className="text-muted text-sm mb-4 line-clamp-2">
          {article.description}
        </p>

        <span className="inline-flex items-center gap-2 text-accent text-sm font-medium">
          Read Article
          <svg
            className="w-4 h-4 transition-transform group-hover:translate-x-1"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </span>
      </article>
    </Link>
  );
}

export function LatestFromLab() {
  const articles = getLatestArticles(3);

  if (articles.length === 0) {
    return null;
  }

  return (
    <section className="py-20">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between mb-8">
          <div>
            <span className="inline-block px-4 py-1.5 rounded-full bg-accent/10 text-accent text-sm font-medium mb-4">
              From the Lab
            </span>
            <h2 className="text-3xl font-display font-light tracking-tight mb-2">Latest Insights</h2>
            <p className="text-muted">
              Research, updates, and deep dives from our team
            </p>
          </div>
          <Link
            href="/blog"
            className="text-accent hover:text-accent/80 font-medium flex items-center gap-2 transition-colors"
          >
            View All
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
                d="M9 5l7 7-7 7"
              />
            </svg>
          </Link>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {articles.map((article) => (
            <ArticleCard key={article.slug} article={article} />
          ))}
        </div>
      </div>
    </section>
  );
}
