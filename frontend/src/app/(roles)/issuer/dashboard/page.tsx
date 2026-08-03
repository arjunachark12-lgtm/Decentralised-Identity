'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { LayoutDashboard, FileSearch, ShieldCheck, Activity } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAccount } from 'wagmi';
import { vaultDb } from '@/lib/vaultDb';

export default function IssuerDashboard() {
  const { address, isConnected, chain } = useAccount();
  const [pendingCount, setPendingCount] = React.useState(0);
  const [totalCount, setTotalCount] = React.useState(0);

  React.useEffect(() => {
    const fetchStats = async () => {
      try {
        const docs = await vaultDb.getAllDocuments();
        setTotalCount(docs.length);
        setPendingCount(docs.filter(d => d.status !== 'VERIFIED').length); // Simple demo filter
      } catch (e) {
        console.error("Failed to load vault stats", e);
      }
    };
    if (isConnected) void fetchStats();
  }, [isConnected]);

  if (!isConnected) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-8">
        
        <div className="flex flex-col items-start gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Issuer Dashboard</h1>
          <p className="text-gray-500">Overview of verification queues and network status.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card className="bg-white border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">Pending Reviews</CardTitle>
              <div className="p-1.5 bg-amber-50 rounded-lg">
                <FileSearch className="h-4 w-4 text-amber-700" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900">{pendingCount}</div>
              <p className="text-xs text-gray-400 mt-1">Documents awaiting issuance</p>
            </CardContent>
          </Card>
          
          <Card className="bg-white border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">Total Documents</CardTitle>
              <div className="p-1.5 bg-blue-50 rounded-lg">
                <LayoutDashboard className="h-4 w-4 text-blue-700" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900">{totalCount}</div>
              <p className="text-xs text-gray-400 mt-1">Uploaded to the local vault</p>
            </CardContent>
          </Card>
          
          <Card className="bg-white border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">Active Node</CardTitle>
              <div className="p-1.5 bg-green-50 rounded-lg">
                <ShieldCheck className="h-4 w-4 text-green-700" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-sm font-mono truncate bg-gray-50 p-1.5 rounded border border-gray-100 text-gray-700 mt-1">{address}</div>
              <p className="text-xs text-gray-400 mt-2">Connected Issuer Wallet</p>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">Network</CardTitle>
              <div className="p-1.5 bg-indigo-50 rounded-lg">
                <Activity className="h-4 w-4 text-indigo-700" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">{chain?.name || "Unknown"}</div>
              <p className="text-xs text-gray-400 mt-1">Blockchain environment</p>
            </CardContent>
          </Card>
        </div>
      </motion.div>
    </div>
  );
}
