import { Nav } from "@/components/nav";
import { TeamSection } from "@/components/TeamSection";

export const metadata = {
  title: "Team | Atlas",
  description: "Meet the team building Atlas.",
};

export default function TeamPage() {
  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>
      <TeamSection />
    </div>
  );
}

