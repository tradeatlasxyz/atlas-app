"use client";
import { PropsWithChildren, useState } from "react";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { wagmiConfig, appKit, walletConnectProjectId } from "@/lib/wallet";
import { AppKitProvider } from "@reown/appkit/react";
import { arbitrum, base } from "wagmi/chains";
import { ReferralCodeCapture } from "@/components/ReferralCodeCapture";
import { MotionConfig } from "framer-motion";

export function Providers({ children }: PropsWithChildren) {
  // Create QueryClient inside component to avoid hydration issues
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        // With SSR, we usually want to set some default staleTime
        // above 0 to avoid refetching immediately on the client
        staleTime: 60 * 1000,
      },
    },
  }));

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <AppKitProvider
          adapters={[appKit]}
          projectId={walletConnectProjectId}
          themeMode="dark"
          networks={[arbitrum, base]}
          themeVariables={{
            "--w3m-accent": "#C6B9FF",
            "--w3m-color-mix": "#C6B9FF",
            "--w3m-color-mix-strength": 20,
          }}
        >
          <ReferralCodeCapture />
          <MotionConfig reducedMotion="user">
            {children}
          </MotionConfig>
        </AppKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
