"use client";

import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";
import { Reveal } from "@/components/motion/Reveal";
import { SectionHeader } from "@/components/typography/SectionHeader";

interface TeamMember {
  name: string;
  role: string;
  bio: string[];
}

const teamMembers: TeamMember[] = [
  {
    name: "Vector",
    role: "Core Contributor",
    bio: [
      "An industry veteran with a background in elite tech management and academic excellence in economics and computer science.",
      "Previously instrumental in the founding and funding of a major cryptocurrency project.",
      "Now focused on architecting next-generation cryptoeconomic systems.",
    ],
  },
  {
    name: "0xShadow",
    role: "CTO",
    bio: [
      "Brings rigorous engineering standards from Silicon Valley giants to the blockchain space.",
      "A seasoned technical leader with extensive experience in high-scale infrastructure.",
      "Significant contributor to leading open-source AI agent frameworks.",
    ],
  },
  {
    name: "Badaboum",
    role: "Product Manager",
    bio: [
      "A product strategist with over 15 years of experience in operations and digital transformation, managing significant budgets.",
      "Has successfully scaled AI platforms and led tokenization strategies.",
      "Former AI/Crypto CEO and worked for 5 projects since started in the crypto space.",
    ],
  },
  {
    name: "Echo",
    role: "Community Manager",
    bio: [
      "A specialist in scaling decentralized ecosystems and securing early-stage capital.",
      "Combines deep venture capital knowledge with proven strategies for community expansion.",
      "Focused on driving sustainable market growth and adoption.",
    ],
  },
  {
    name: "Titan",
    role: "Researcher",
    bio: [
      "A published author and data scientist with deep roots in the crypto industry.",
      "Has played a pivotal role in defining economic auditing standards.",
      "Expert in advising on substantial fundraising efforts through advanced data modeling.",
    ],
  },
  {
    name: "Jinx",
    role: "DeFi Researcher",
    bio: [
      "An expert in dissecting DeFi protocols and on-chain data.",
      "Focuses on making complex technical concepts accessible through strategic communication.",
      "Bridges the gap between code and community through visual narratives.",
    ],
  },
  {
    name: "Baron",
    role: "Software Engineer",
    bio: [
      "A computer science PhD with a decade of experience in agile software development.",
      "Specializes in turning complex product visions into concrete technical architectures.",
      "Expert in full-lifecycle development and robust business logic implementation.",
    ],
  },
  {
    name: "Forge",
    role: "Solidity Engineer",
    bio: [
      "A dedicated Web3 developer with a history dating back to the early years of smart contract development.",
      "Focuses on building secure, scalable DeFi systems.",
      "Specialized in resilient on-chain architecture and backend integration.",
    ],
  },
  {
    name: "Helix",
    role: "Software Developer",
    bio: [
      "An engineer with a dual focus on blockchain integration and artificial intelligence.",
      "Brings experience from leading AI training teams at major tech firms.",
      "Delivers engineering excellence across Web3, DevOps, and AI domains.",
    ],
  },
];

function TeamMemberCard({ name, role, bio }: TeamMember) {
  return (
    <div className="card p-6 hover:border-accent/30 transition-all duration-300 hover:-translate-y-1">
      {/* Avatar placeholder with gradient */}
      <div className="w-16 h-16 mb-4 rounded-full bg-gradient-to-br from-accent/30 to-accent2/30 flex items-center justify-center">
        <span className="text-2xl font-bold text-accent">
          {name[0]}
        </span>
      </div>
      {/* Name and role */}
      <h3 className="font-semibold text-lg">{name}</h3>
      <p className="text-accent text-sm font-medium mb-3">{role}</p>
      {/* Bio - multi-line with bullet points */}
      <ul className="text-sm text-muted space-y-1">
        {bio.map((line, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-accent shrink-0">•</span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TeamSection() {
  return (
    <Section id="team">
      <Container>
        <Reveal>
          <SectionHeader
            eyebrow="Meet the Team"
            title="The Minds Behind Atlas"
            subtitle="A diverse team of builders, researchers, and strategists driving the future of AI-powered DeFi"
          />
        </Reveal>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teamMembers.map((member, index) => (
            <Reveal key={member.name} delayMs={index * 60}>
              <TeamMemberCard {...member} />
            </Reveal>
          ))}
        </div>
      </Container>
    </Section>
  );
}
