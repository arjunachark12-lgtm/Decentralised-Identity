'use client';

import * as React from 'react';
import Link from 'next/link';
import { useAccount } from 'wagmi';
import { Shield, FileCheck, Building, Key, Lock, ArrowRight, Star, RefreshCw } from 'lucide-react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useUserRole } from '@/hooks/useUserRole';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export default function PortalsPage() {
  const { isConnected, address } = useAccount();
  const { roles, primaryRole, isLoading, isError } = useUserRole(address);

  // Define portal data based on the spec
  const portals = [
    {
      id: 'user',
      name: 'Identity Holder',
      description: 'Manage your decentralized identity, credentials, documents and proofs.',
      icon: <Key className="h-10 w-10 text-green-700" />,
      href: '/user/dashboard',
      isUnlocked: true, // Always accessible
      requiresMessage: '',
      buttonText: roles.isUser ? 'Enter Portal' : 'Create Identity',
      color: 'bg-green-50/80',
      textColor: 'text-green-900',
      borderColor: 'border-green-200/60',
      gradient: 'from-green-500/10 to-emerald-500/5',
    },
    {
      id: 'issuer',
      name: 'Trusted Issuer',
      description: 'Review uploaded documents and issue blockchain credentials.',
      icon: <FileCheck className="h-10 w-10 text-blue-700" />,
      href: '/issuer/dashboard',
      isUnlocked: roles.isIssuer || roles.isAdmin,
      requiresMessage: 'Requires ISSUER_ROLE',
      buttonText: 'Enter Portal',
      color: 'bg-blue-50/80',
      textColor: 'text-blue-900',
      borderColor: 'border-blue-200/60',
      gradient: 'from-blue-500/10 to-indigo-500/5',
    },
    {
      id: 'verifier',
      name: 'Verifier',
      description: 'Verify Zero-Knowledge Proofs and review verification history.',
      icon: <Shield className="h-10 w-10 text-orange-700" />,
      href: '/verifier/dashboard',
      isUnlocked: roles.isVerifier || roles.isAdmin,
      requiresMessage: 'Requires VERIFIER_ROLE',
      buttonText: 'Enter Portal',
      color: 'bg-orange-50/80',
      textColor: 'text-orange-900',
      borderColor: 'border-orange-200/60',
      gradient: 'from-orange-500/10 to-amber-500/5',
    },
    {
      id: 'admin',
      name: 'System Administrator',
      description: 'Manage schemas, issuers, permissions and monitor the ecosystem.',
      icon: <Building className="h-10 w-10 text-purple-700" />,
      href: '/admin/dashboard',
      isUnlocked: roles.isAdmin,
      requiresMessage: 'Requires ADMIN_ROLE',
      buttonText: 'Enter Portal',
      color: 'bg-purple-50/80',
      textColor: 'text-purple-900',
      borderColor: 'border-purple-200/60',
      gradient: 'from-purple-500/10 to-fuchsia-500/5',
    },
  ];

  return (
    <div className="min-h-[85vh] flex flex-col items-center py-12 px-4 sm:px-8 bg-gray-50/50">
      <div className="max-w-5xl w-full flex flex-col items-center text-center space-y-4 mb-12">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-gray-900">Portal Hub</h1>
        <p className="text-lg text-gray-500 max-w-2xl">
          Centralized access to the decentralized identity system. Connect your wallet to detect your authorized roles and enter your portal.
        </p>
        
        {!isConnected && (
          <div className="mt-12 p-8 bg-white border border-gray-200 rounded-3xl flex flex-col items-center shadow-lg shadow-gray-200/50 max-w-md w-full">
            <div className="p-4 bg-gray-50 rounded-full mb-6">
              <Shield className="h-12 w-12 text-gray-400" />
            </div>
            <h2 className="text-2xl font-bold mb-3 text-gray-900">Authentication Required</h2>
            <p className="text-gray-500 mb-8 max-w-sm">Please connect your Web3 wallet to securely authenticate and view your authorized portals.</p>
            <ConnectButton />
          </div>
        )}
      </div>

      {isConnected && (
        <div className="w-full max-w-5xl">
          {isLoading ? (
            // Skeleton Loaders
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-64 bg-white/60 border border-gray-200 rounded-[2rem] animate-pulse flex flex-col p-8">
                  <div className="flex justify-between items-start mb-6">
                    <div className="h-16 w-16 bg-gray-200 rounded-2xl" />
                    <div className="h-8 w-24 bg-gray-200 rounded-full" />
                  </div>
                  <div className="h-6 w-1/2 bg-gray-200 rounded mb-4" />
                  <div className="h-4 w-full bg-gray-200 rounded mb-2" />
                  <div className="h-4 w-3/4 bg-gray-200 rounded mb-auto" />
                  <div className="h-12 w-full bg-gray-200 rounded-xl mt-6" />
                </div>
              ))}
            </div>
          ) : isError ? (
            // Error State
            <div className="flex flex-col items-center justify-center p-12 bg-red-50 border border-red-200 rounded-3xl">
              <p className="text-red-800 font-semibold mb-4 text-lg">Unable to determine roles.</p>
              <Button onClick={() => window.location.reload()} variant="outline" className="border-red-200 text-red-700 hover:bg-red-100">
                <RefreshCw className="mr-2 h-4 w-4" /> Retry
              </Button>
            </div>
          ) : (
            // Portal Cards
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {portals.map((portal) => {
                const isRecommended = primaryRole === portal.id;
                
                return (
                  <div 
                    key={portal.id} 
                    className={cn(
                      "relative p-8 rounded-[2rem] border transition-all duration-300 flex flex-col h-full overflow-hidden group",
                      portal.isUnlocked 
                        ? `bg-white ${portal.borderColor} shadow-sm hover:shadow-xl hover:shadow-gray-200/60 hover:-translate-y-1`
                        : "bg-gray-50/80 border-gray-200 opacity-90"
                    )}
                  >
                    {/* Glassmorphism gradient background */}
                    {portal.isUnlocked && (
                      <div className={cn("absolute inset-0 bg-gradient-to-br opacity-50 pointer-events-none transition-opacity group-hover:opacity-100", portal.gradient)} />
                    )}

                    {/* Recommended Badge */}
                    {isRecommended && portal.isUnlocked && (
                      <div className="absolute top-0 right-0 bg-yellow-400 text-yellow-950 text-xs font-bold px-4 py-1.5 rounded-bl-xl rounded-tr-[1.9rem] flex items-center shadow-sm z-10">
                        <Star className="h-3 w-3 mr-1 fill-yellow-950" /> Recommended
                      </div>
                    )}

                    <div className="relative z-10 flex flex-col h-full">
                      <div className="flex items-start justify-between mb-6">
                        <div className={cn("p-4 rounded-2xl backdrop-blur-sm border shadow-sm", portal.isUnlocked ? `${portal.color} border-white/50` : "bg-gray-200/50 border-gray-300/50")}>
                          {portal.isUnlocked ? portal.icon : <Lock className="h-10 w-10 text-gray-500" />}
                        </div>
                        {portal.isUnlocked ? (
                          <span className={cn("px-3 py-1 text-xs font-bold tracking-wide uppercase rounded-full border bg-white/80 backdrop-blur-sm", portal.textColor, portal.borderColor)}>
                            Unlocked
                          </span>
                        ) : (
                          <span className="px-3 py-1 text-xs font-bold tracking-wide uppercase rounded-full border bg-gray-100/80 border-gray-300 text-gray-600 backdrop-blur-sm flex items-center">
                            <Lock className="h-3 w-3 mr-1.5" /> Access Restricted
                          </span>
                        )}
                      </div>
                      
                      <h3 className={cn("text-2xl font-bold mb-3", portal.isUnlocked ? "text-gray-900" : "text-gray-500")}>
                        {portal.name}
                      </h3>
                      
                      <p className={cn("flex-grow mb-8 text-base leading-relaxed", portal.isUnlocked ? "text-gray-600" : "text-gray-400")}>
                        {portal.description}
                      </p>
                      
                      {portal.isUnlocked ? (
                        <Link href={portal.href} className="mt-auto block">
                          <Button size="lg" className={cn("w-full transition-all duration-300 shadow-sm", portal.color, portal.textColor, "hover:brightness-95 border border-white/50")}>
                            {portal.buttonText} <ArrowRight className="ml-2 h-5 w-5" />
                          </Button>
                        </Link>
                      ) : (
                        <div className="mt-auto flex flex-col gap-2">
                          <div className="text-sm font-semibold text-gray-500 flex items-center justify-center p-3 rounded-xl bg-gray-100/80 border border-gray-200">
                            {portal.requiresMessage}
                          </div>
                          <Button size="lg" variant="outline" disabled className="w-full bg-transparent border-gray-200 text-gray-400">
                            Locked
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
