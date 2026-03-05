import { Nav } from "@/components/nav";
import { TokenValueProp } from "@/components/TokenValueProp";

export const metadata = {
  title: "Token | Atlas",
  description: "Tokenomics and fee distribution for the Atlas protocol.",
};

export default function TokenPage() {
  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>
      <TokenValueProp />
    </div>
  );
}

