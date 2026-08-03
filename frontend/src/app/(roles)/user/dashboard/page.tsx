'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { useAccount } from 'wagmi';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ShieldCheck, UserCircle, FileText, CheckCircle } from 'lucide-react';
import { useIdentity } from '@/hooks/useIdentity';
import { useDID } from '@/hooks/useDID';
import { useCredentials } from '@/hooks/useCredentials';
import { useVerifications } from '@/hooks/useVerifications';
import { OnboardingWizard } from '@/components/OnboardingWizard';

export default function DashboardPage() {
  const { address, isConnected, chain } = useAccount();
  const { status, refresh: refreshId } = useIdentity(address);
  const { didDoc, refresh: refreshDid } = useDID(address);
  const { credentials } = useCredentials(address);
  const { count: verificationCount } = useVerifications(address);
  
  const [showWizard, setShowWizard] = React.useState(true);

  const statusLabels = ["NONE", "REGISTERED", "ACTIVE", "SUSPENDED", "REVOKED"];

  React.useEffect(() => {
    // If user has an identity (status >= 2) and an active DID, hide the wizard
    if (status >= 2 && didDoc && !didDoc.deactivated) {
      setShowWizard(false);
    } else if (status > 0) {
      // It's still loading or evaluating, don't strictly hide yet unless we explicitly know
      if (status >= 2 && didDoc && !didDoc.deactivated) setShowWizard(false);
      else setShowWizard(true);
    }
  }, [status, didDoc]);

  const handleWizardComplete = () => {
    refreshId();
    refreshDid();
    setShowWizard(false);
  };

  if (!isConnected) return null;

  if (showWizard) {
    return (
      <div className="container mx-auto px-8">
        <OnboardingWizard onComplete={handleWizardComplete} />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-10 px-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-8">
        
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">Dashboard</h1>
            <p className="text-gray-500 mt-2">Overview of your decentralized digital wallet.</p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card className="bg-white border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">Identity Status</CardTitle>
              <div className="p-1.5 bg-green-50 rounded-lg">
                <UserCircle className="h-4 w-4 text-green-700" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">{statusLabels[status] || "Unknown"}</div>
            </CardContent>
          </Card>
          
          <Card className="bg-white border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">Credentials</CardTitle>
              <div className="p-1.5 bg-green-50 rounded-lg">
                <FileText className="h-4 w-4 text-green-600" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">{credentials.length}</div>
              <p className="text-xs text-gray-400 mt-1">Issued by Trusted Authorities</p>
            </CardContent>
          </Card>
          
          <Card className="bg-white border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">Verification Proofs</CardTitle>
              <div className="p-1.5 bg-green-50 rounded-lg">
                <ShieldCheck className="h-4 w-4 text-green-700" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">{verificationCount}</div>
              <p className="text-xs text-gray-400 mt-1">On-chain validations</p>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">Network</CardTitle>
              <div className="p-1.5 bg-green-50 rounded-lg">
                <CheckCircle className="h-4 w-4 text-green-700" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">{isConnected ? "Connected" : "Offline"}</div>
              <p className="text-xs text-gray-400 mt-1">{chain?.name || "Unknown Network"}</p>
            </CardContent>
          </Card>
        </div>
      </motion.div>
    </div>
  );
}
