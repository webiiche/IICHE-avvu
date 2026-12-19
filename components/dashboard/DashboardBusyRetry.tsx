'use client';

import { RefreshCw } from 'lucide-react';

export default function DashboardBusyRetry({
  message = 'Dashboard is busy right now. Try again in a moment.',
}: {
  message?: string;
}) {
  return (
    <div className="min-h-screen bg-mesh relative flex items-center justify-center px-4">
      <div className="premium-panel rounded-2xl p-6 sm:p-8 max-w-md w-full text-center shadow-lg">
        <p className="text-base sm:text-lg font-semibold text-gray-900 mb-2">Dashboard is busy</p>
        <p className="text-sm text-gray-600 mb-5">{message}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-4 py-2.5 text-sm transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    </div>
  );
}
