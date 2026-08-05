'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Shield, Lock, Zap, ArrowRight, Code } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function LandingPage() {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  return (
    <div className="flex flex-col items-center bg-white">
      {/* Hero Section */}
      <section className="w-full flex flex-col items-center justify-center min-h-[85vh] text-center px-4 relative overflow-hidden">
        {/* Soft gradient backgrounds */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-green-100/60 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-1/4 right-1/4 w-[400px] h-[400px] bg-green-50 rounded-full blur-[100px] pointer-events-none" />
        
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="z-10 max-w-4xl flex flex-col items-center gap-6"
        >
          <motion.div variants={itemVariants} className="inline-flex items-center rounded-full border border-green-200 bg-green-50 px-4 py-1.5 text-sm font-medium text-green-800">
            <span className="flex h-2 w-2 rounded-full bg-green-600 mr-2 animate-pulse" />
            V2 Now Live with Zero-Knowledge Proofs
          </motion.div>
          
          <motion.h1 variants={itemVariants} className="text-5xl md:text-7xl font-bold tracking-tight text-gray-900">
            Identity, Secured by <br />
            <span className="text-green-700">
              Zero-Knowledge Mathematics
            </span>
          </motion.h1>
          
          <motion.p variants={itemVariants} className="text-xl text-gray-500 max-w-2xl mt-4">
            A privacy-preserving decentralized identity system for anonymous voting. Prove your eligibility without revealing who you are.
          </motion.p>
          
          <motion.div variants={itemVariants} className="flex gap-4 mt-8">
            <Link href="/login">
              <Button
                size="lg"
                variant="outline"
                className="h-12 px-8 rounded-full border-green-700 text-green-700 hover:bg-green-50 font-medium text-base"
              >
                Login
              </Button>
            </Link>

            <Link href="/portals">
              <Button
                size="lg"
                className="h-12 px-8 bg-green-700 text-white hover:bg-green-800 font-medium text-base rounded-full shadow-lg shadow-green-700/20 transition-all cursor-pointer"
              >
                Launch App <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>

            <Link href="https://github.com" target="_blank" rel="noreferrer">
              <Button
                size="lg"
                variant="outline"
                className="h-12 px-8 rounded-full border-gray-300 bg-white hover:bg-gray-50 font-medium text-base text-gray-700 transition-all cursor-pointer"
              >
                <Code className="mr-2 h-4 w-4" /> Source Code
              </Button>
            </Link>
          </motion.div>
        </motion.div>
      </section>

      {/* Features Section */}
      <section className="w-full max-w-6xl py-24 px-8 border-t border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <FeatureCard 
            icon={<Shield className="h-8 w-8 text-green-700" />}
            title="Cryptographic Privacy"
            description="Your identity data never leaves your device. Prove credentials on-chain using groth16 SNARKs."
          />
          <FeatureCard 
            icon={<Lock className="h-8 w-8 text-green-600" />}
            title="Trusted Issuers"
            description="Credentials are mathematically bound to recognized authorities like the Election Commission."
          />
          <FeatureCard 
            icon={<Zap className="h-8 w-8 text-green-800" />}
            title="Double-Spend Prevention"
            description="Replay attacks are mitigated by cryptographically secure nullifiers bound to each unique holder."
          />
        </div>
      </section>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="flex flex-col gap-4 p-8 rounded-2xl border border-gray-200 bg-white shadow-sm transition-all hover:shadow-md hover:-translate-y-1 duration-300 cursor-default">
      <div className="p-3 bg-green-50 rounded-xl w-fit">
        {icon}
      </div>
      <h3 className="text-xl font-semibold text-gray-900">{title}</h3>
      <p className="text-gray-500 leading-relaxed">{description}</p>
    </div>
  );
}
