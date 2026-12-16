import React, { useEffect, useState } from 'react';
import {
  StatusBar,
  View,
  LogBox,
  StyleSheet,
  ActivityIndicator,
  Text,
  Platform,
} from 'react-native';
import './global.css';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { colorScheme } from 'nativewind';
import './src/theme/nativewind'; // must run before any screen uses className
import { queryClient, queryCachePersister, PERSIST_BUSTER } from '@store/queryClient';
import { ThemeProvider } from '@theme/ThemeProvider';
import { ErrorBoundary } from '@components/shared/ErrorBoundary';
import { OfflineBanner } from '@components/shared/OfflineBanner';
import Toast from 'react-native-toast-message';
import { RootNavigator } from '@navigation/RootNavigator';
import { useIsOnline } from '@hooks/useNetworkStatus';
import { registerAuthBridge } from '@api/client';
import { useAuthStore } from '@store/authStore';
import { useAuthBootstrap } from '@features/auth/hooks/useAuthBootstrap';
import { endSession } from '@features/auth/endSession';
import { useCustomerTokenSync } from '@features/auth/hooks/useCustomerTokenSync';
import { useCustomerMessagingRealtime } from '@features/merchantChat/hooks/useCustomerMessagingRealtime';
import { useDescribeCurrentDevice } from '@features/accountHub/hooks/useLinkedDevices';
import { usePushTokenRegistration } from '@features/accountHub/hooks/usePushTokenRegistration';
import { useNotificationsRealtime } from '@features/accountHub/hooks/useNotificationsRealtime';
import { startOfflineReplay } from '@services/offlineReplay';
import { refreshFeatureFlags } from '@services/featureFlags';
import {
  initPushNotifications,
  setNotificationNavigationHandler,
} from '@services/pushNotifications';
import { openNotificationUrl } from '@services/notificationTaps';
import { analytics } from '@services/analytics';
import { logger } from '@utils/logger';
import { colors } from '@theme/colors';

// Design system is light-only. Force light before first paint so NativeWind
// never follows the OS dark scheme during boot (black screen after splash).
colorScheme.set('light');

const shellStyles = StyleSheet.create({
  root: { flex: 1 },
  statusBarBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    backgroundColor: colors.surface,
  },
});
const loadingTextStyle = StyleSheet.create({
  loadingText: { color: '#066CF4', fontSize: 16 },
});

LogBox.ignoreLogs([
  'Non-serializable values were found in the navigation state',
  // Android Expo Go / development: expo-notifications remote-push is unsupported
  // and throws dismissible error dialogs — keep the boot clean.
  'expo-notifications',
  'Android Push notifications',
  'remote notifications',
]);

/**
 * iOS ignores StatusBar.backgroundColor — the status bar is transparent and the
 * view underneath supplies the color. A single app-level backdrop paints the top
 * inset white for every screen without adding layout padding or touching each
 * screen's own safe-area handling.
 */
function StatusBarBackdrop() {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, StatusBar.currentHeight ?? 0);

  if (Platform.OS !== 'ios') {
    return <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />;
  }

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      <View
        pointerEvents="none"
        style={[shellStyles.statusBarBackdrop, { height: topInset }]}
      />
    </>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const isOnline = useIsOnline();

  return (
    <View className="flex-1 bg-background">
      {!isOnline ? <OfflineBanner /> : null}
      <View className="flex-1">{children}</View>
      {/* Mounted once, above every screen, so a confirmation raised from any
          depth of the navigator still has somewhere to render. */}
      <Toast />
      <StatusBarBackdrop />
    </View>
  );
}

/**
 * The token repair is a React Query mutation, so the query client has to sit
 * above it. Calling `useCustomerTokenSync()` inside `App()` itself put it
 * outside every provider and the app threw "No QueryClient set" on boot.
 */
function CustomerTokenSync() {
  useCustomerTokenSync();
  return null;
}

/**
 * Lives only while the consumer side is the active one — the business shell
 * mounts its own bridge, and the two must never both hold the socket.
 */
function CustomerMessagingRealtime() {
  const activeMode = useAuthStore(state => state.activeMode);
  const status = useAuthStore(state => state.status);
  useCustomerMessagingRealtime(status === 'authenticated' && activeMode === 'customer');
  return null;
}

/**
 * Keeps this device's push token pointed at whoever is signed in. Mounted above
 * the shell, not inside it, so it survives navigation and applies to both the
 * consumer and business accounts — a role switch is the same phone changing
 * owner, and the token has to follow it.
 */
function PushTokenRegistration() {
  usePushTokenRegistration();
  // Same lifetime as the push token: names this sign-in's device once.
  useDescribeCurrentDevice();
  return null;
}

/**
 * The live bell. Mounted once for the whole app, not per shell: the gateway puts
 * every connection in a single personal room, so there is one subscription to
 * own whichever side is showing, and a role switch needs no re-mount.
 */
function NotificationsRealtime() {
  const status = useAuthStore(state => state.status);
  useNotificationsRealtime(status === 'authenticated');
  return null;
}

export default function App() {
  const [bootReady, setBootReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    Inter: Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
  });
  const [fontTimeout, setFontTimeout] = useState(false);

  useAuthBootstrap();

  useEffect(() => {
    const timer = setTimeout(() => setFontTimeout(true), 8000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    registerAuthBridge({
      onSessionExpired: () => {
        // The API has no refresh endpoint, so a 401 is terminal. Log out
        // rather than just flagging the status, which would leave the dead
        // token in place and the last account's data in the cache.
        logger.warn('auth', 'Session expired — logging out');
        endSession().catch(() => undefined);
      },
    });

    const stopOffline = startOfflineReplay();
    refreshFeatureFlags().catch(() => undefined);
    // Route a tapped push through the same allowlist the notification centre
    // uses. Set before init so a cold launch from a tap is already handled —
    // init replays the last notification response through this handler.
    setNotificationNavigationHandler(data => {
      openNotificationUrl(data?.url);
    });
    // Never block boot on notifications — Expo Go / missing native modules must not black-screen Android.
    initPushNotifications().catch(() => undefined);
    analytics.logEvent('app_open').catch(() => undefined);

    setBootReady(true);
    return () => {
      stopOffline();
    };
  }, []);

  if (fontError) {
    logger.error('app', 'Font loading failed', fontError);
  }

  const booted = bootReady && (fontsLoaded || fontTimeout);

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={shellStyles.root}>
        <SafeAreaProvider>
          <ThemeProvider>
            <PersistQueryClientProvider
              client={queryClient}
              persistOptions={{
                persister: queryCachePersister,
                maxAge: 1000 * 60 * 60 * 24,
                buster: PERSIST_BUSTER,
              }}
            >
              <QueryClientProvider client={queryClient}>
                {/* Under the client, above the shell: a mis-signed token is
                    repaired before the first screen's fetches run. */}
                <CustomerTokenSync />
                <CustomerMessagingRealtime />
                <PushTokenRegistration />
                <NotificationsRealtime />
                {booted ? (
                  <Shell>
                    <RootNavigator />
                  </Shell>
                ) : (
                  <View className="flex-1 items-center justify-center bg-surface">
                    <View className="flex-row items-center gap-3">
                      <ActivityIndicator size="large" color="#066CF4" />
                      <Text style={loadingTextStyle.loadingText}>Loading VEMTAP...</Text>
                    </View>
                    <StatusBarBackdrop />
                  </View>
                )}
              </QueryClientProvider>
            </PersistQueryClientProvider>
          </ThemeProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
