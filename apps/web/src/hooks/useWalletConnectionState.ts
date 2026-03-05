"use client";

import { useAccount, useWalletClient } from "wagmi";

export type WalletConnectionStatus = "connected" | "connecting" | "reconnecting" | "disconnected";

export function useWalletConnectionState() {
  const account = useAccount();
  const { data: walletClient } = useWalletClient();

  const address = account.address;
  const status = account.status as WalletConnectionStatus;
  const isConnectedStrict = status === "connected" && Boolean(address);
  const isReconnecting = status === "reconnecting";
  // Keep reconnecting user-retryable; only treat active "connecting" as pending UI.
  const isConnectionPending = status === "connecting";
  const canUseWalletActions = isConnectedStrict && Boolean(walletClient);

  return {
    address,
    status,
    chain: account.chain,
    chainId: account.chainId,
    connector: account.connector,
    walletClient,
    isConnectedStrict,
    isReconnecting,
    isConnectionPending,
    canUseWalletActions,
  };
}
