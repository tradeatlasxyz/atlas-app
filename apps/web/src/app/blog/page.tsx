import Link from "next/link";
import { Nav } from "@/components/nav";
import { getArticles, type Article } from "@/lib/articles";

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

        <h2 className="text-xl font-semibold mb-3 group-hover:text-accent transition-colors">
          {article.title}
        </h2>

        <p className="text-muted text-sm mb-4 line-clamp-3">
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

export const metadata = {
  title: "Blog | Atlas",
  description:
    "Latest insights, research, and updates from the Atlas team.",
};

export default function BlogIndexPage() {
  const articles = getArticles();

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>

      {/* Header */}
      <header className="py-16 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <span className="inline-block px-4 py-1.5 rounded-full bg-accent/10 text-accent text-sm font-medium mb-4">
            From the Lab
          </span>
          <h1 className="text-4xl md:text-5xl font-display font-light tracking-tight mb-4">
            Latest Insights
          </h1>
          <p className="text-muted text-lg max-w-2xl mx-auto">
            Research, updates, and deep dives into AI-powered trading
            strategies.
          </p>
        </div>
      </header>

      {/* Articles Grid */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4">
          {articles.length > 0 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {articles.map((article) => (
                <ArticleCard key={article.slug} article={article} />
              ))}
            </div>
          ) : (
            <div className="text-center py-16">
              <p className="text-muted text-lg">No articles yet. Check back soon!</p>
            </div>
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-background-secondary">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <h2 className="text-2xl md:text-3xl font-display font-light tracking-tight mb-4">
            Ready to see AI-evolved strategies in action?
          </h2>
          <p className="text-muted mb-8 max-w-xl mx-auto">
            Explore our curated vaults and discover how machine learning is
            changing the game.
          </p>
          <Link
            href="/explore"
            className="btn-primary px-8 py-4 rounded-full font-semibold inline-block"
          >
            Explore Vaults
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-muted">
          <p>© {new Date().getFullYear()} Atlas. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
