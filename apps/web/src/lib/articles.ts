import fs from "fs";
import path from "path";
import matter from "gray-matter";

export interface Article {
  slug: string;
  title: string;
  date: string;
  description: string;
  author: string;
  content: string;
}

const articlesDirectory = path.join(process.cwd(), "content/blog");

/**
 * Get all articles sorted by date (newest first)
 */
export function getArticles(): Article[] {
  if (!fs.existsSync(articlesDirectory)) {
    return [];
  }

  const fileNames = fs.readdirSync(articlesDirectory);
  const articles = fileNames
    .filter((fileName) => fileName.endsWith(".md"))
    .map((fileName) => {
      const slug = fileName.replace(/\.md$/, "");
      const fullPath = path.join(articlesDirectory, fileName);
      const fileContents = fs.readFileSync(fullPath, "utf8");
      const { data, content } = matter(fileContents);

      return {
        slug,
        title: data.title || "Untitled",
        date: data.date || "",
        description: data.description || "",
        author: data.author || "Anonymous",
        content,
      };
    })
    .sort((a, b) => (a.date > b.date ? -1 : 1));

  return articles;
}

/**
 * Get a single article by its slug
 */
export function getArticleBySlug(slug: string): Article | null {
  const fullPath = path.join(articlesDirectory, `${slug}.md`);

  if (!fs.existsSync(fullPath)) {
    return null;
  }

  const fileContents = fs.readFileSync(fullPath, "utf8");
  const { data, content } = matter(fileContents);

  return {
    slug,
    title: data.title || "Untitled",
    date: data.date || "",
    description: data.description || "",
    author: data.author || "Anonymous",
    content,
  };
}

/**
 * Get the latest N articles
 */
export function getLatestArticles(count: number): Article[] {
  const articles = getArticles();
  return articles.slice(0, count);
}

/**
 * Get all article slugs (for static generation)
 */
export function getAllArticleSlugs(): string[] {
  if (!fs.existsSync(articlesDirectory)) {
    return [];
  }

  const fileNames = fs.readdirSync(articlesDirectory);
  return fileNames
    .filter((fileName) => fileName.endsWith(".md"))
    .map((fileName) => fileName.replace(/\.md$/, ""));
}
