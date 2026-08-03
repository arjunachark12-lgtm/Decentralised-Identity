'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, CheckCircle2, XCircle, Clock, ShieldCheck } from 'lucide-react';
import { useAccount } from 'wagmi';
import { useCredentials } from '@/hooks/useCredentials';
import { Loader2 } from 'lucide-react';

type Tab = 'Active' | 'Expired' | 'Revoked';

export default function CredentialsPage() {
  const { address } = useAccount();
  const { credentials, loading } = useCredentials(address);
  const [activeTab, setActiveTab] = React.useState<Tab>('Active');
  
  // Basic mock categorization based on what's available
  // Real expiry check would compare `expirationDate` against Date.now()
  const activeCreds = credentials.filter(c => !c.revoked /* && (c.expirationDate === 0 || c.expirationDate > now) */);
  const revokedCreds = credentials.filter(c => c.revoked);
  const expiredCreds: typeof credentials = []; // Add logic when expiry is fully utilized
  
  const currentCreds = activeTab === 'Active' ? activeCreds 
                     : activeTab === 'Revoked' ? revokedCreds 
                     : expiredCreds;

  return (
    <div className="container mx-auto py-10 px-8 flex flex-col items-center">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-5xl flex flex-col gap-8">
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-gray-900">Credential Wallet</h1>
            <p className="text-gray-500 text-lg mt-2">Manage your cryptographically verifiable digital IDs.</p>
          </div>
          
          {/* Custom Tabs */}
          <div className="flex p-1 space-x-1 bg-gray-100/80 rounded-xl border border-gray-200">
            {(['Active', 'Expired', 'Revoked'] as Tab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`
                  relative flex items-center justify-center px-6 py-2 text-sm font-medium rounded-lg transition-all duration-200 ease-out
                  ${activeTab === tab ? 'text-gray-900 bg-white shadow-sm ring-1 ring-gray-200' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'}
                `}
              >
                {tab}
                {tab === 'Active' && activeCreds.length > 0 && (
                  <span className="ml-2 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-green-500 rounded-full">
                    {activeCreds.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-4">
          {loading ? (
            <div className="col-span-1 md:col-span-2 flex justify-center p-12">
              <Loader2 className="h-10 w-10 animate-spin text-green-600" />
            </div>
          ) : currentCreds.length === 0 ? (
            <div className="col-span-1 md:col-span-2 flex flex-col items-center justify-center p-16 bg-white border border-dashed border-gray-300 rounded-2xl">
              <div className="p-4 bg-gray-50 rounded-full mb-4">
                <FileText className="h-12 w-12 text-gray-300" />
              </div>
              <h3 className="text-xl font-bold text-gray-700">No {activeTab} Credentials</h3>
              <p className="text-gray-400 mt-2 text-center max-w-sm">
                You do not have any {activeTab.toLowerCase()} verifiable credentials in your digital wallet.
              </p>
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {currentCreds.map((cred) => (
                <motion.div
                  key={cred.credentialId}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className={`
                    relative overflow-hidden rounded-2xl p-6 h-64 flex flex-col justify-between shadow-xl backdrop-blur-md
                    border border-white/20
                    ${cred.revoked 
                      ? 'bg-gradient-to-br from-red-500/90 to-red-700/90' 
                      : 'bg-gradient-to-br from-teal-500/90 via-emerald-600/90 to-green-700/90'}
                  `}
                >
                  {/* Glass reflection effect */}
                  <div className="absolute inset-0 bg-gradient-to-tr from-white/5 to-white/20 pointer-events-none" />
                  
                  {/* Top row */}
                  <div className="relative z-10 flex justify-between items-start">
                    <div>
                      <h3 className="text-white/70 text-xs font-bold uppercase tracking-widest mb-1">Verifiable Credential</h3>
                      <h2 className="text-white text-2xl font-bold tracking-tight">Identity Proof</h2>
                    </div>
                    <div className="bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/30 flex items-center gap-1.5">
                      {cred.revoked ? (
                        <><XCircle className="w-4 h-4 text-red-200" /><span className="text-red-50 text-xs font-bold">REVOKED</span></>
                      ) : (
                        <><CheckCircle2 className="w-4 h-4 text-green-200" /><span className="text-green-50 text-xs font-bold">VALID</span></>
                      )}
                    </div>
                  </div>

                  {/* Middle row / Hologram area */}
                  <div className="relative z-10 flex-1 flex items-center justify-center opacity-10 py-2 pointer-events-none">
                    <ShieldCheck className="w-24 h-24 text-white" />
                  </div>

                  {/* Bottom row */}
                  <div className="relative z-10">
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <p className="text-white/60 text-[10px] uppercase font-bold tracking-wider">Issuer Address</p>
                        <p className="text-white text-sm font-mono truncate">{cred.issuer.substring(0, 8)}...{cred.issuer.substring(34)}</p>
                      </div>
                      <div>
                        <p className="text-white/60 text-[10px] uppercase font-bold tracking-wider">Document Hash</p>
                        <p className="text-white text-sm font-mono truncate">ipfs://{cred.credentialCid.substring(0,8)}...</p>
                      </div>
                    </div>
                    
                    <div className="flex justify-between items-center pt-3 border-t border-white/20">
                      <p className="text-white/70 text-xs font-mono truncate pr-4">ID: {cred.credentialId}</p>
                      <img src="https://upload.wikimedia.org/wikipedia/commons/8/82/Ethereum_logo_2014.svg" className="h-6 opacity-80" alt="Ethereum" />
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
      </motion.div>
    </div>
  );
}
