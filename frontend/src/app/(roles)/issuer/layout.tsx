'use client';

import * as React from 'react';
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, FileSearch, PenTool, History } from 'lucide-react';

export default function IssuerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const navItems = [
    { name: 'Dashboard', href: '/issuer/dashboard', icon: LayoutDashboard },
    { name: 'Review Queue', href: '/issuer/manage', icon: FileSearch },
    { name: 'Issue Credential', href: '/issuer/issue', icon: PenTool },
    { name: 'History', href: '/issuer/history', icon: History },
  ];

  return (
    <ProtectedRoute allowedRoles={['issuer']}>
      <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
        
        {/* Sidebar for Desktop / Top nav for Mobile */}
        <aside className="w-full md:w-64 bg-white border-r border-gray-200 shrink-0">
          <div className="p-6">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Issuer Portal</h2>
            <p className="text-sm text-gray-500 mt-1">Trusted Authority Node</p>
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
                      ? 'bg-blue-50 text-blue-700' 
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}
                  `}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-blue-600' : 'text-gray-400'}`} />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1">
          {children}
        </main>
        
      </div>
    </ProtectedRoute>
  );
}
