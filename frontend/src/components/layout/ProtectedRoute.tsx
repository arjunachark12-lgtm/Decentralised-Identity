'use client';

import { useAccount } from 'wagmi';
import { useUserRole, UserRole } from '@/hooks/useUserRole';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[]; // If undefined, just requires a connected wallet
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { isConnected } = useAccount();
  const { address } = useAccount();
  const { roles, primaryRole, isLoading } = useUserRole(address);
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || isLoading) return;

    // 1. Not connected -> Redirect to landing page (or keep on current if it's the landing page)
    if (!isConnected) {
      if (pathname !== '/') {
        router.push('/');
      }
      return;
    }

    // 2. We don't auto-redirect from root '/' anymore because the user should click "Launch App" to go to /portals.
    // We only enforce protection on specific paths.

    // 3. Check specific role access if allowedRoles is provided
    if (allowedRoles && allowedRoles.length > 0) {
      const hasAccess = allowedRoles.some((role) => {
        if (role === 'admin' && roles.isAdmin) return true;
        if (role === 'issuer' && roles.isIssuer) return true;
        if (role === 'verifier' && roles.isVerifier) return true;
        if (role === 'user' && roles.isUser) return true;
        if (role === 'guest') return true;
        return false;
      });

      if (!hasAccess) {
        // Redirect to /portals if they don't have access to this route
        router.push('/portals');
      }
    }
  }, [isConnected, isLoading, mounted, pathname, primaryRole, roles, router, allowedRoles]);

  // Show nothing or a loading spinner while determining auth state
  if (!mounted || isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="w-8 h-8 animate-spin text-green-700" />
        <p className="text-gray-500 font-medium animate-pulse">Checking authorization...</p>
      </div>
    );
  }

  // If not connected and not on root, the useEffect will redirect. 
  // We return null to prevent rendering protected content before redirect.
  if (!isConnected && pathname !== '/') return null;

  // Same for role check
  if (allowedRoles && allowedRoles.length > 0) {
    const hasAccess = allowedRoles.some((role) => {
      if (role === 'admin' && roles.isAdmin) return true;
      if (role === 'issuer' && roles.isIssuer) return true;
      if (role === 'verifier' && roles.isVerifier) return true;
      if (role === 'user' && roles.isUser) return true;
      if (role === 'guest') return true;
      return false;
    });
    if (!hasAccess) return null;
  }

  return <>{children}</>;
}
