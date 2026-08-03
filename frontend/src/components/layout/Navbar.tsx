'use client';

import * as React from 'react';
import Link from 'next/link';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { ShieldCheck } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useAccount } from 'wagmi';
import { Button } from '@/components/ui/button';

export function Navbar() {
  const pathname = usePathname();
  const { isConnected } = useAccount();

  // Determine current portal based on pathname
  const portalMatch = pathname.match(/^\/([^\/]+)/);
  const currentPortal = portalMatch ? portalMatch[1] : '';

  let navLinks: { name: string; href: string }[] = [];

  if (isConnected) {
    if (currentPortal === 'admin') {
      navLinks = [
        { name: 'Dashboard', href: '/admin/dashboard' },
      ];
    } else if (currentPortal === 'issuer') {
      navLinks = [
        { name: 'Dashboard', href: '/issuer/dashboard' },
        { name: 'Issue Credential', href: '/issuer/issue' },
        { name: 'Manage Credentials', href: '/issuer/manage' },
        { name: 'Issued Credentials', href: '/issuer/history' },
      ];
    } else if (currentPortal === 'verifier') {
      navLinks = [
        { name: 'Dashboard', href: '/verifier/dashboard' },
        { name: 'Verify Credential', href: '/verifier/verify' },
        { name: 'Verification History', href: '/verifier/history' },
      ];
    } else if (currentPortal === 'user') {
      navLinks = [
        { name: 'Dashboard', href: '/user/dashboard' },
        { name: 'My Identity', href: '/user/identity' },
        { name: 'Upload Documents', href: '/user/documents' },
        { name: 'My Credentials', href: '/user/credentials' },
        { name: 'Generate Proof', href: '/user/proof' },
      ];
    }
  }

  return (
    <nav className="sticky top-0 z-50 w-full bg-white border-b border-gray-200 shadow-sm">
      <div className="container flex h-16 items-center px-8">
        <Link href="/" className="mr-6 flex items-center space-x-2.5 group">
          <ShieldCheck className="h-7 w-7 text-green-700 transition-transform group-hover:scale-110" />
          <span className="hidden font-bold text-lg sm:inline-block text-green-800 tracking-tight">
            zkIdentity
          </span>
        </Link>
        
        {/* Role Badge if in a specific portal */}
        {currentPortal && isConnected && (
          <div className="mr-6 hidden md:flex">
            <span className={cn(
              "px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize",
              currentPortal === 'admin' ? "bg-purple-100 text-purple-800" :
              currentPortal === 'issuer' ? "bg-blue-100 text-blue-800" :
              currentPortal === 'verifier' ? "bg-orange-100 text-orange-800" :
              "bg-green-100 text-green-800"
            )}>
              {currentPortal} Portal
            </span>
          </div>
        )}

        <div className="flex flex-1 items-center justify-between md:justify-end">
          <div className="w-full flex-1 md:w-auto md:flex-none">
            <nav className="flex items-center gap-1 text-sm font-medium">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "relative px-3 py-2 rounded-lg cursor-pointer transition-all duration-200",
                    pathname === link.href || pathname.startsWith(link.href + '/')
                      ? "text-green-800 bg-green-50 font-semibold shadow-sm"
                      : "text-gray-600 hover:text-green-700 hover:bg-green-50/60"
                  )}
                >
                  {link.name}
                </Link>
              ))}
            </nav>
          </div>
          <div className="ml-6 flex items-center gap-4">
            {isConnected && (
              <Link href="/portals">
                <Button variant="ghost" size="sm" className="hidden md:flex text-gray-500 hover:text-gray-900 transition-colors">
                  Switch Portal
                </Button>
              </Link>
            )}
            <ConnectButton />
          </div>
        </div>
      </div>
    </nav>
  );
}
