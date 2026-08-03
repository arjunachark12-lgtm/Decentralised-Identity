'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, Fingerprint, Lock, Zap, Download, Copy, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAccount } from 'wagmi';
import { useCredentials } from '@/hooks/useCredentials';

export default function ProofShellPage() {
  const { address, isConnected } = useAccount();
  const { credentials, loading: credsLoading } = useCredentials(address);
  const [selectedCred, setSelectedCred] = React.useState<string | null>(null);
  
  const [dateOfBirth, setDateOfBirth] = React.useState('');
  const [holderSecret, setHolderSecret] = React.useState('');
  
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [genError, setGenError] = React.useState('');
  const [proofPackage, setProofPackage] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const activeCredentials = credentials.filter(c => !c.revoked);

  const handleGenerate = async () => {
    if (!selectedCred || !dateOfBirth || !holderSecret) {
      setGenError("Please fill in all fields.");
      return;
    }

    const cred = credentials.find(c => c.credentialId === selectedCred);
    if (!cred) return;

    setGenError('');
    setIsGenerating(true);
    setProofPackage(null);

    try {
      // Dynamically import the service to avoid SSR issues with snarkjs/circomlibjs
      const { ProofService } = await import('@/services/proofService');
      const proofService = new ProofService();

      const birthDateObj = new Date(dateOfBirth);
      const birthTimestamp = Math.floor(birthDateObj.getTime() / 1000);

      const { proof, publicSignals } = await proofService.generateProof({
        credentialHash: cred.credentialHash,
        birthTimestamp: birthTimestamp.toString(),
        holderSecret: holderSecret,
        schemaHash: cred.schemaHash
      });

      const formattedProof = proofService.exportCallData(proof, publicSignals);

      const pkg = {
        credentialId: cred.credentialId,
        proof: formattedProof
      };

      setProofPackage(JSON.stringify(pkg, (key, value) => typeof value === 'bigint' ? value.toString() : value, 2));
    } catch (err: any) {
      console.error(err);
      setGenError(err.message || "Failed to generate proof. Check your inputs.");
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = () => {
    if (proofPackage) {
      navigator.clipboard.writeText(proofPackage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const downloadJson = () => {
    if (proofPackage) {
      const blob = new Blob([proofPackage], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `proof-${selectedCred?.substring(0,6)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  if (!isConnected) return null;

  return (
    <div className="container mx-auto py-10 px-8 flex flex-col items-center">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-4xl flex flex-col gap-8">
        
        <div className="flex flex-col items-start gap-2">
          <h1 className="text-4xl font-bold tracking-tight text-gray-900">Zero-Knowledge Proofs</h1>
          <p className="text-gray-500 text-lg">Generate cryptographic proofs to verify your identity without revealing raw data.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-5">
          
          {/* Credential Selection */}
          <Card className="bg-white border border-gray-200 shadow-sm md:col-span-2 h-fit">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <Fingerprint className="h-5 w-5 text-indigo-600" /> Select Credential
              </CardTitle>
              <CardDescription className="text-gray-500">Choose an active credential to prove.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {activeCredentials.length === 0 ? (
                <div className="p-4 bg-gray-50 rounded-lg text-center border border-gray-100">
                  <p className="text-sm text-gray-500">
                    {credsLoading ? "Loading credentials..." : "No active credentials available."}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {activeCredentials.map(cred => (
                    <div 
                      key={cred.credentialId}
                      onClick={() => {
                        setSelectedCred(cred.credentialId);
                        setProofPackage(null);
                      }}
                      className={`
                        p-3 rounded-lg border cursor-pointer transition-all
                        ${selectedCred === cred.credentialId 
                          ? 'border-indigo-500 bg-indigo-50 shadow-sm ring-1 ring-indigo-500' 
                          : 'border-gray-200 hover:border-indigo-300 hover:bg-gray-50'}
                      `}
                    >
                      <h4 className="font-semibold text-sm text-gray-900">Identity Proof</h4>
                      <p className="text-xs text-gray-500 mt-1 truncate font-mono">{cred.credentialId}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Proof Generation Workflow */}
          <Card className="bg-white border border-gray-200 shadow-sm md:col-span-3">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <ShieldCheck className="h-5 w-5 text-green-700" /> Proof Generation
              </CardTitle>
              <CardDescription className="text-gray-500">Browser-based Groth16 zk-SNARK pipeline.</CardDescription>
            </CardHeader>
            <CardContent>
              {selectedCred ? (
                proofPackage ? (
                  <div className="flex flex-col gap-4">
                    <div className="p-6 bg-green-50 border border-green-200 rounded-xl flex flex-col items-center justify-center text-center">
                      <CheckCircle2 className="h-12 w-12 text-green-600 mb-3" />
                      <h3 className="text-lg font-bold text-green-900">Proof Generated Successfully!</h3>
                      <p className="text-sm text-green-700 mt-1">
                        Your zero-knowledge proof has been computed locally. You can now submit this package to any Verifier.
                      </p>
                    </div>

                    <div className="flex gap-4 w-full">
                      <Button onClick={copyToClipboard} variant="outline" className="flex-1 bg-white border-gray-300">
                        {copied ? <CheckCircle2 className="w-4 h-4 mr-2 text-green-600" /> : <Copy className="w-4 h-4 mr-2" />}
                        {copied ? "Copied!" : "Copy JSON"}
                      </Button>
                      <Button onClick={downloadJson} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white">
                        <Download className="w-4 h-4 mr-2" /> Download Package
                      </Button>
                    </div>
                    
                    <Button variant="ghost" onClick={() => setProofPackage(null)} className="text-gray-500 text-sm">
                      Generate another proof
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-start gap-3 p-3 bg-blue-50 border border-blue-100 rounded-lg text-blue-800 text-sm">
                      <Lock className="w-5 h-5 shrink-0 mt-0.5 text-blue-600" />
                      <p>The ZK circuit executes entirely in your browser. Your raw credentials and private keys never leave your device.</p>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <Label className="text-gray-700">Date of Birth</Label>
                        <Input 
                          type="date"
                          value={dateOfBirth}
                          onChange={e => setDateOfBirth(e.target.value)}
                          className="mt-1 border-gray-300 focus:ring-indigo-500 focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <Label className="text-gray-700">Holder Secret</Label>
                        <Input 
                          type="password" 
                          placeholder="Enter the secret used during issuance" 
                          value={holderSecret}
                          onChange={e => setHolderSecret(e.target.value)}
                          className="mt-1 border-gray-300 focus:ring-indigo-500 focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    {genError && (
                      <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm font-medium">
                        <AlertTriangle className="w-5 h-5 shrink-0" />
                        <p>{genError}</p>
                      </div>
                    )}
                  </div>
                )
              ) : (
                <div className="border-2 border-dashed border-gray-200 rounded-xl p-8 flex flex-col items-center justify-center bg-gray-50 text-center min-h-[300px]">
                  <Lock className="h-12 w-12 text-gray-300 mb-4" />
                  <h3 className="text-lg font-medium text-gray-500">Select a credential first</h3>
                  <p className="text-sm text-gray-400 mt-1">Choose a credential from the list to begin generating a proof.</p>
                </div>
              )}
            </CardContent>
            {selectedCred && !proofPackage && (
              <CardFooter className="bg-gray-50 border-t border-gray-100 p-6 flex justify-end items-center rounded-b-xl">
                <Button 
                  onClick={handleGenerate} 
                  disabled={isGenerating || !dateOfBirth || !holderSecret} 
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium shadow-sm w-full sm:w-auto"
                >
                  {isGenerating ? (
                    <><Zap className="mr-2 h-4 w-4 animate-pulse" /> Computing ZK Proof...</>
                  ) : (
                    <><Zap className="mr-2 h-4 w-4" /> Generate Proof Package</>
                  )}
                </Button>
              </CardFooter>
            )}
          </Card>

        </div>
      </motion.div>
    </div>
  );
}
