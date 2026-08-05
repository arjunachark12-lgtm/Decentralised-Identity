'use client';

import * as React from 'react';
import { useState } from 'react';
import { ethers } from 'ethers';
import { useAccount } from 'wagmi';
import { ShieldAlert, Plus, Trash2, Key, Award } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAdmin } from '@/hooks/useAdmin';
import { useTransaction } from '@/hooks/useTransaction';
import { TransactionModal } from '@/components/TransactionModal';
import { useEthersSigner } from '@/lib/ethers';
import { SchemaService } from '@/services/schemaService';
import { IssuerService } from '@/services/issuerService';
import { CredentialService } from '@/services/credentialService';

export default function AdminPage() {
  const { address } = useAccount();
  const { provider } = useEthersSigner() || {};
  const { isAdmin, loading } = useAdmin(address);
  const { txState, txDetails, executeTx, reset } = useTransaction();

  const [schemaHash, setSchemaHash] = useState('');
  const [schemaName, setSchemaName] = useState('');
  const [issuerAddress, setIssuerAddress] = useState('');
  const [issuerKeyHash, setIssuerKeyHash] = useState('');

  // Credential Issuance state
  const [subjectAddress, setSubjectAddress] = useState('');
  const [credSchemaHash, setCredSchemaHash] = useState('');
  const [ipfsCid, setIpfsCid] = useState('');

  if (loading) return <div className="p-10 text-center text-gray-500">Loading admin status...</div>;
  
  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center p-20 text-center">
        <ShieldAlert className="h-16 w-16 text-red-500 mb-4" />
        <h1 className="text-3xl font-bold text-gray-900">Access Denied</h1>
        <p className="text-gray-500 mt-2">You do not have the DEFAULT_ADMIN_ROLE required to view this page.</p>
      </div>
    );
  }

  const handleAddSchema = () => {
    if (!provider || !schemaHash || !schemaName) return;
    const service = new SchemaService(provider);
    executeTx(service.registerSchema(schemaHash, schemaName));
  };

  const handleAddIssuer = () => {
    if (!provider || !issuerAddress || !issuerKeyHash) return;
    const service = new IssuerService(provider);
    const hashBytes32 = schemaHash ? ethers.zeroPadValue(ethers.toBeHex(BigInt(schemaHash)), 32) : ethers.zeroPadValue("0x01", 32);
    executeTx(service.addIssuer(issuerAddress, "Local Admin Issuer", issuerKeyHash, [hashBytes32]));
  };

  const handleRevokeIssuer = () => {
    if (!provider || !issuerAddress) return;
    const service = new IssuerService(provider);
    executeTx(service.revokeIssuer(issuerAddress));
  };

  const handleGrantRole = () => {
    if (!provider || !issuerAddress) return;
    const service = new CredentialService(provider);
    executeTx(service.grantIssuerRole(issuerAddress));
  };

  const handleIssueCredential = () => {
    if (!provider || !subjectAddress || !credSchemaHash || !ipfsCid) return;
    const service = new CredentialService(provider);
    // pass credSchemaHash as string
    executeTx(service.issueCredential(subjectAddress, credSchemaHash, ipfsCid, BigInt(0)));
  };

  return (
    <div className="container mx-auto py-10 px-8">
      <div className="mb-8">
        <h1 className="text-4xl font-bold tracking-tight text-gray-900 flex items-center gap-3">
          <div className="p-2 bg-red-50 rounded-xl">
            <Key className="h-7 w-7 text-red-600" />
          </div>
          System Administration
        </h1>
        <p className="text-gray-500 mt-2">Manage schemas, trusted issuers, and issue raw credentials.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        <Card className="bg-white border border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-gray-900">Schema Management</CardTitle>
            <CardDescription className="text-gray-500">Register a new data schema hash for credentials.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-gray-700">Schema Hash (uint256)</Label>
              <Input placeholder="123456..." value={schemaHash} onChange={e => setSchemaHash(e.target.value)} className="border-gray-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-gray-700">Schema Name</Label>
              <Input placeholder="e.g. VoterID v1" value={schemaName} onChange={e => setSchemaName(e.target.value)} className="border-gray-200" />
            </div>
            <Button onClick={handleAddSchema} disabled={txState !== 'IDLE'} className="w-full bg-green-700 hover:bg-green-800 text-white cursor-pointer">
              <Plus className="mr-2 h-4 w-4" /> Register Schema
            </Button>
          </CardContent>
        </Card>

        <Card className="bg-white border border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-gray-900">Trusted Issuers</CardTitle>
            <CardDescription className="text-gray-500">Authorize an address to issue credentials.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-gray-700">Issuer Address (0x...)</Label>
              <Input placeholder="0x..." value={issuerAddress} onChange={e => setIssuerAddress(e.target.value)} className="border-gray-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-gray-700">Issuer EdDSA Key Hash (uint256)</Label>
              <Input placeholder="789012..." value={issuerKeyHash} onChange={e => setIssuerKeyHash(e.target.value)} className="border-gray-200" />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleAddIssuer} disabled={txState !== 'IDLE'} className="flex-1 bg-green-700 hover:bg-green-800 text-white cursor-pointer px-2 text-xs">
                <Plus className="mr-1 h-3 w-3" /> Register
              </Button>
              <Button onClick={handleGrantRole} disabled={txState !== 'IDLE'} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white cursor-pointer px-2 text-xs">
                <Key className="mr-1 h-3 w-3" /> Grant Role
              </Button>
              <Button onClick={handleRevokeIssuer} disabled={txState !== 'IDLE'} variant="destructive" className="cursor-pointer px-2 text-xs">
                <Trash2 className="mr-1 h-3 w-3" /> Revoke
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white border border-gray-200 shadow-sm border-l-4 border-l-green-600">
          <CardHeader>
            <CardTitle className="text-green-700 flex items-center gap-2">
              <Award className="h-5 w-5" /> Issue Certificate
            </CardTitle>
            <CardDescription className="text-gray-500">Mint a new verifiable certificate to a subject.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-gray-700">Subject Address (0x...)</Label>
              <Input placeholder="0x..." value={subjectAddress} onChange={e => setSubjectAddress(e.target.value)} className="border-gray-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-gray-700">Schema Hash (uint256)</Label>
              <Input placeholder="123456..." value={credSchemaHash} onChange={e => setCredSchemaHash(e.target.value)} className="border-gray-200" />
            </div>
            <div className="space-y-2">
              <Label className="text-gray-700">IPFS CID</Label>
              <Input placeholder="Qm..." value={ipfsCid} onChange={e => setIpfsCid(e.target.value)} className="border-gray-200" />
            </div>
            <Button onClick={handleIssueCredential} disabled={txState !== 'IDLE'} className="w-full bg-green-700 hover:bg-green-800 text-white cursor-pointer">
              <Award className="mr-2 h-4 w-4" /> Issue Credential
            </Button>
          </CardContent>
        </Card>

      </div>
      
      <TransactionModal 
        isOpen={txState !== 'IDLE'} 
        state={txState} 
        details={txDetails} 
        onClose={reset} 
        title="Admin Transaction"
      />
    </div>
  );
}
