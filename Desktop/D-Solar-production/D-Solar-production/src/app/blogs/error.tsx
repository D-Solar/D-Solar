'use client';

import { useEffect } from 'react';

// Shown only when a blog page fails and there is no cached good copy to serve.
// Keeps raw database errors (hostnames, IPs) out of what visitors see.
export default function BlogsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="min-h-screen bg-gradient-to-b from-sky-50 to-white pt-28">
      <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-3xl font-bold text-primary mb-4">Blog posts are temporarily unavailable</h1>
        <p className="text-gray-600 mb-6">We&apos;re having trouble loading posts right now. Please try again in a minute.</p>
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-orange-500 px-6 py-2 font-medium text-white hover:bg-orange-600"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
