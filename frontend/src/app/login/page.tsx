'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAccount } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useIdentity } from '@/hooks/useIdentity';

export default function LoginPage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const { status } = useIdentity(address);

  useEffect(() => {
    if (!isConnected || !address) return;

    if (status >= 2) {
      // Identity already exists
      router.push('/user/identity');
    } else {
      // New user - go to dashboard for onboarding
      router.push('/user/dashboard');
    }
  }, [isConnected, address, status, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 shadow-sm p-8 text-center">
        <h1 className="text-3xl font-bold text-gray-900">Login</h1>

        <p className="mt-3 text-gray-500">
          Connect your wallet to access your decentralized identity.
        </p>

        <div className="mt-8 flex justify-center">
          {!isConnected ? (
            <ConnectButton />
          ) : (
            <div className="text-center">
              <p className="text-green-700 font-medium">
                Wallet connected
              </p>
              <p className="text-sm text-gray-500 mt-2">
                Checking identity...
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}