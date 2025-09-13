'use client';

import { useEffect, useState } from 'react';
import { Download, X, Smartphone, Monitor } from 'lucide-react';

declare global {
  interface Window {
    deferredPrompt: any;
  }
}

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export default function PWAComponent() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Check if app is running in standalone mode (installed)
    const checkStandalone = () => {
      const isStandaloneMode = 
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone ||
        document.referrer.includes('android-app://');
      
      setIsStandalone(isStandaloneMode);
      setIsInstalled(isStandaloneMode);
    };

    checkStandalone();

    // Register service worker
    if ('serviceWorker' in navigator) {
      registerServiceWorker();
    }

    // Listen for beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      const event = e as BeforeInstallPromptEvent;
      console.log('PWA: beforeinstallprompt event fired');
      
      // Prevent the mini-infobar from appearing on mobile
      e.preventDefault();
      
      // Save the event so it can be triggered later
      setDeferredPrompt(event);
      setShowInstallPrompt(true);
    };

    // Listen for app installed event
    const handleAppInstalled = () => {
      console.log('PWA: App was installed');
      setIsInstalled(true);
      setShowInstallPrompt(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    // Check if app is installable after a delay
    setTimeout(() => {
      if (!isInstalled && !showInstallPrompt && !deferredPrompt) {
        // Show manual install instructions for iOS or unsupported browsers
        if (/iPad|iPhone|iPod/.test(navigator.userAgent)) {
          setShowInstallPrompt(true);
        }
      }
    }, 5000);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [isInstalled, showInstallPrompt, deferredPrompt]);

  const registerServiceWorker = async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      console.log('PWA: Service Worker registered successfully:', registration);

      // Listen for service worker updates
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // New content is available, refresh the page
              if (confirm('New version available! Click OK to refresh.')) {
                newWorker.postMessage({ type: 'SKIP_WAITING' });
                window.location.reload();
              }
            }
          });
        }
      });

      // Handle service worker messages
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data.type === 'SW_UPDATED') {
          console.log('PWA: Service Worker updated');
        }
      });

    } catch (error) {
      console.error('PWA: Service Worker registration failed:', error);
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    try {
      // Show the install prompt
      await deferredPrompt.prompt();
      
      // Wait for the user to respond to the prompt
      const choiceResult = await deferredPrompt.userChoice;
      
      if (choiceResult.outcome === 'accepted') {
        console.log('PWA: User accepted the install prompt');
      } else {
        console.log('PWA: User dismissed the install prompt');
      }
      
      // Clear the deferredPrompt
      setDeferredPrompt(null);
      setShowInstallPrompt(false);
    } catch (error) {
      console.error('PWA: Error showing install prompt:', error);
    }
  };

  const handleDismissPrompt = () => {
    setShowInstallPrompt(false);
  };

  const getInstallInstructions = () => {
    const userAgent = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(userAgent);
    const isSafari = /Safari/.test(userAgent) && !/Chrome/.test(userAgent);
    
    if (isIOS && isSafari) {
      return {
        platform: 'iOS Safari',
        steps: [
          'Tap the Share button at the bottom',
          'Scroll down and tap "Add to Home Screen"',
          'Tap "Add" in the top right corner'
        ]
      };
    } else if (/Android/.test(userAgent)) {
      return {
        platform: 'Android Chrome',
        steps: [
          'Tap the menu (three dots) in the top right',
          'Tap "Add to Home screen"',
          'Tap "Add" to confirm'
        ]
      };
    } else {
      return {
        platform: 'Desktop',
        steps: [
          'Look for the install icon in your browser\'s address bar',
          'Click it and select "Install"',
          'Or use the browser menu > "Install App"'
        ]
      };
    }
  };

  // Don't show anything if app is already installed
  if (isInstalled || isStandalone) {
    return null;
  }

  // Don't show if user has dismissed and no deferred prompt
  if (!showInstallPrompt) {
    return null;
  }

  const instructions = getInstallInstructions();
  const hasInstallPrompt = !!deferredPrompt;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50">
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center space-x-2">
            {/iPad|iPhone|iPod/.test(navigator.userAgent) ? (
              <Smartphone className="w-5 h-5 text-blue-600" />
            ) : (
              <Monitor className="w-5 h-5 text-blue-600" />
            )}
            <h3 className="font-semibold text-gray-900 text-sm">
              Install BiometricAttend
            </h3>
          </div>
          <button
            onClick={handleDismissPrompt}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-gray-600 text-sm mb-4">
          Install our app for faster access and offline capabilities.
        </p>

        {hasInstallPrompt ? (
          <button
            onClick={handleInstallClick}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors flex items-center justify-center space-x-2"
          >
            <Download className="w-4 h-4" />
            <span>Install App</span>
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-700 mb-2">
              To install on {instructions.platform}:
            </p>
            <ol className="text-xs text-gray-600 space-y-1">
              {instructions.steps.map((step, index) => (
                <li key={index} className="flex items-start">
                  <span className="bg-blue-100 text-blue-600 rounded-full w-4 h-4 flex items-center justify-center text-xs font-medium mr-2 flex-shrink-0">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
