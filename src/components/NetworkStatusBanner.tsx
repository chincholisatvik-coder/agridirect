import React, { useState, useEffect } from 'react';
import { WifiOff, Wifi, AlertTriangle } from 'lucide-react';
import { checkCurrentNetwork, initMobileBridge } from '../services/mobileBridge';

export const NetworkStatusBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [showReconnected, setShowReconnected] = useState<boolean>(false);

  useEffect(() => {
    // Initial check
    checkCurrentNetwork().then((status) => {
      setIsOnline(status.connected);
    });

    let cleanup: (() => void) | undefined;
    initMobileBridge({
      onNetworkChange: (status) => {
        setIsOnline((prev) => {
          if (!prev && status.connected) {
            // Was offline, now reconnected -> show brief flash
            setShowReconnected(true);
            setTimeout(() => setShowReconnected(false), 3000);
          }
          return status.connected;
        });
      },
    }).then((unsub) => {
      cleanup = unsub;
    });

    // Also listen to web window online/offline events for browser fallback
    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnected(true);
      setTimeout(() => setShowReconnected(false), 3000);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setShowReconnected(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      if (cleanup) cleanup();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (showReconnected) {
    return (
      <div className="bg-emerald-600 text-white text-xs font-semibold px-4 py-1.5 flex items-center justify-center space-x-2 shadow-md animate-slide-up sticky top-0 z-50">
        <Wifi className="w-3.5 h-3.5 text-white" />
        <span>Connection restored • Live updates active</span>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div className="bg-amber-600 text-stone-900 text-xs font-bold px-4 py-2 flex items-center justify-center space-x-2 shadow-lg sticky top-0 z-50">
        <WifiOff className="w-4 h-4 text-stone-950 shrink-0" />
        <span>You are currently offline. Viewing cached agricultural marketplace data.</span>
      </div>
    );
  }

  return null;
};
