"use client";

import { useCallback } from "react";
import { useAppKit } from "@reown/appkit/react";
import { useAccount, useDisconnect } from "wagmi";

export function useWalletConnectAction() {
  const { open } = useAppKit();
  const { status } = useAccount();
  const { disconnectAsync } = useDisconnect();

  const openWalletModal = useCallback(async () => {
    // If wagmi is stuck in a pending connection state after refresh,
    // clear the stale connector state before opening the modal again.
    if (status === "connecting" || status === "reconnecting") {
      try {
        await disconnectAsync();
      } catch {
        // noop: best-effort reset before opening modal
      }
    }

    await open();
  }, [status, disconnectAsync, open]);

  return { openWalletModal };
}
