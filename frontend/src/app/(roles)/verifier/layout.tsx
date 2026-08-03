'use client';

import * as React from 'react';
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, ShieldCheck, History } from 'lucide-react';

export default function VerifierLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const navItems = [
    { name: 'Dashboard', href: '/verifier/dashboard', icon: LayoutDashboard },
    { name: 'Verify Proof', href: '/verifier/verify', icon: ShieldCheck },
    { name: 'History', href: '/verifier/history', icon: History },
  ];

  return (
    <ProtectedRoute allowedRoles={['verifier', 'admin']}>
      <div className="min-h-screen bg-emerald-50/30 flex flex-col md:flex-row">
        
        {/* Sidebar for Desktop / Top nav for Mobile */}
        <aside className="w-full md:w-64 bg-white border-r border-emerald-100 shrink-0 shadow-sm">
          <div className="p-6">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
              <ShieldCheck className="text-emerald-600 h-6 w-6" />
              Verifier Portal
            </h2>
            <p className="text-sm text-gray-500 mt-1">Authorized Node</p>
          </div>
          <nav className="px-4 pb-4 space-y-1">
            {navItems.map((item) => {
              const isActive = pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`
                    flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                    ${isActive 
                      ? 'bg-emerald-50 text-emerald-700' 
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}
                  `}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-emerald-600' : 'text-gray-400'}`} />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
        
      </div>
    </ProtectedRoute>
  );
}
