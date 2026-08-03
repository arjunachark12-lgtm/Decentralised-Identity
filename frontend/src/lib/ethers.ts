"use client";
import { useMemo } from 'react'
import { BrowserProvider, JsonRpcProvider, FallbackProvider, Network } from 'ethers'
import type { Account, Chain, Client, Transport } from 'viem'
import { type Config, useClient, useConnectorClient } from 'wagmi'

const providerCache = new Map<number, JsonRpcProvider>();

export function clientToProvider(client: Client<Transport, Chain>) {
  const { chain, transport } = client
  const network = {
    chainId: chain.id,
    name: chain.name,
    ensAddress: chain.contracts?.ensRegistry?.address,
  }
  
  if (providerCache.has(network.chainId)) {
    return providerCache.get(network.chainId)!;
  }
  
  // Re-enable fallback logic for Localhost/Sepolia dynamic switching
  if (transport.type === 'fallback') {
    const providers = (transport.transports as ReturnType<Transport>[]).map(
      ({ value }) => new JsonRpcProvider(value?.url, network, { staticNetwork: Network.from(network.chainId) }),
    )
    if (providers.length === 1) {
      providerCache.set(network.chainId, providers[0] as JsonRpcProvider);
      return providers[0]
    }
    return new FallbackProvider(providers)
  }
  
  const provider = new JsonRpcProvider(transport.url, network, { staticNetwork: Network.from(network.chainId) })
  providerCache.set(network.chainId, provider);
  return provider;
}

export function useEthersProvider({ chainId }: { chainId?: number } = {}) {
  const client = useClient<Config>({ chainId })
  return useMemo(() => (client ? clientToProvider(client) : undefined), [client])
}

let signerCache: { address: string, provider: BrowserProvider, signer: any } | null = null;

export function clientToSigner(client: Client<Transport, Chain, Account>) {
  const { account, chain, transport } = client
  const network = {
    chainId: chain.id,
    name: chain.name,
    ensAddress: chain.contracts?.ensRegistry?.address,
  }
  
  if (signerCache && signerCache.address === account.address) {
    return { provider: signerCache.provider, signer: signerCache.signer };
  }
  
  const provider = new BrowserProvider(transport, network)
  const signer = provider.getSigner(account.address)
  
  signerCache = { address: account.address, provider, signer };
  return { provider, signer }
}

export function useEthersSigner({ chainId }: { chainId?: number } = {}) {
  const { data: client } = useConnectorClient<Config>({ chainId })
  return useMemo(() => (client ? clientToSigner(client) : undefined), [client])
}
