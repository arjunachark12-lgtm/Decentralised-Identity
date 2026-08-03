import * as React from 'react';

export function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-gray-50 py-6 md:py-0">
      <div className="container flex flex-col items-center justify-between gap-4 md:h-20 md:flex-row px-8">
        <p className="text-center text-sm leading-loose text-gray-500 md:text-left">
          Built securely with Zero-Knowledge Proofs and Ethereum. The code is available on GitHub.
        </p>
      </div>
    </footer>
  );
}
