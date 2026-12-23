import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { cssInterop } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@components/ui/Button';
import { Avatar } from '@components/ui/Avatar';
import { Icon, type IconName } from '@components/ui/Icon';
import { VemtapText } from '@components/ui/Text';
import { strings } from '@constants/strings';
import { useCurrentUserDisplay } from '@hooks/useCurrentUserDisplay';
import { useLocationStore } from '@store/locationStore';
import { usePullToRefresh } from '@hooks/usePullToRefresh';
import { useLoyaltyAnalytics } from '@features/accountHub/hooks/useLoyalty';
import { useSavedTotals } from '@features/accountHub/hooks/useSavedHub';
import { useActiveClaimsCount } from '@features/myDeals/hooks/useMyClaims';
import { useCustomerOrders } from '@features/order/hooks/useCustomerOrders';
import { isActiveStatus } from '@features/order/orderStatus';
import { formatCompactNaira } from '@utils/formatters';
import { colors } from '@theme/colors';
import { navbarBottomShadow } from '@theme/shadows';

cssInterop(View, { className: 'style' });
cssInterop(Pressable, { className: 'style' });
cssInterop(ScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});
cssInterop(SafeAreaView, { className: 'style' });

const copy = strings.accountHome;

function AccountRow({
  icon,
  title,
  meta,
  badge,
  badgeTone = 'neutral',
  onPress,
}: {
  icon: IconName;
  title: string;
  meta?: string;
  badge?: string;
  badgeTone?: 'neutral' | 'success' | 'brand';
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      className="min-h-16 flex-row items-center gap-3 border-b border-border px-4 py-3 last:border-b-0 active:bg-surface-container-low"
    >
      <View className="h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tint-blue">
        <Icon name={icon} size={21} color={colors.primary} />
      </View>
      <View className="min-w-0 flex-1">
        <VemtapText variant="labelMd" className="font-sans-medium" numberOfLines={1}>
          {title}
        </VemtapText>
        {meta ? (
          <VemtapText variant="caption" tone="tertiary" numberOfLines={1}>
            {meta}
          </VemtapText>
        ) : null}
      </View>
      {badge ? (
        <View
          className={`shrink-0 rounded-full px-2 py-0.5 ${
            badgeTone === 'success'
              ? 'bg-badge-discount-bg'
              : badgeTone === 'brand'
                ? 'bg-surface-tint-blue'
                : 'bg-surface-container'
          }`}
        >
          <VemtapText
            variant="caption"
            numberOfLines={1}
            className={
              badgeTone === 'success'
                ? 'font-sans-semibold text-badge-discount-text'
                : badgeTone === 'brand'
                  ? 'font-sans-semibold text-primary'
                  : 'text-text-secondary'
            }
          >
            {badge}
          </VemtapText>
        </View>
      ) : null}
      <Icon name="forward" size={18} color={colors.textTertiary} />
    </Pressable>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <VemtapText
      variant="labelSm"
      tone="secondary"
      className="px-1 uppercase tracking-wider"
    >
      {children}
    </VemtapText>
  );
}

export interface AccountHomeScreenProps {
  onOpenNotifications?: () => void;
  onOpenHelp?: () => void;
  onOpenAccountMenu?: () => void;
  onEditProfile?: () => void;
  onOpenCustomerDashboard?: () => void;
  onOpenMessages?: () => void;
  onOpenDeals?: () => void;
  onOpenOrders?: () => void;
  onOpenSavings?: () => void;
  onOpenSaved?: () => void;
  onOpenReferrals?: () => void;
  onOpenScanQr?: () => void;
  onOpenPrivacy?: () => void;
  onOpenDelivery?: () => void;
  onOpenAppPreferences?: () => void;
  onOpenHelpCentre?: () => void;
  onOpenContactSupport?: () => void;
  onOpenTerms?: () => void;
  onOpenBusinessSetup?: () => void;
  /** Overrides the default "Set up your business" label for dual-role owners. */
  businessCtaLabel?: string;
  onSignOut?: () => void;
}

export function AccountHomeScreen({
  onOpenNotifications,
  onOpenHelp,
  onOpenAccountMenu,
  onEditProfile,
  onOpenCustomerDashboard,
  onOpenMessages,
  onOpenDeals,
  onOpenOrders,
  onOpenSavings,
  onOpenSaved,
  onOpenReferrals,
  onOpenScanQr,
  onOpenPrivacy,
  onOpenDelivery,
  onOpenAppPreferences,
  onOpenHelpCentre,
  onOpenContactSupport,
  onOpenTerms,
  onOpenBusinessSetup,
  businessCtaLabel,
  onSignOut,
}: AccountHomeScreenProps) {
  const me = useCurrentUserDisplay();
  const area = useLocationStore(state => state.area);
  const analytics = useLoyaltyAnalytics();
  const savedTotals = useSavedTotals();
  const activeClaims = useActiveClaimsCount();
  const refresh = usePullToRefresh([
    ['loyalty'],
    ['me'],
    ['me', 'saved'],
    ['customerOrders'],
  ]);

  // Same source as the dashboard's "Saved Total": the customer's net savings
  // across all businesses. `—` until the query settles, so the tile can never
  // print a stale or invented figure.
  const totalSaved = analytics.isSuccess
    ? formatCompactNaira(analytics.data?.totals?.netSavings ?? 0)
    : strings.customerDashboard.metricUnavailable;
  // The effective active-pass count from `GET /me/claims`; unavailable for
  // non-customer sessions, so the tile shows `—` rather than an invented zero.
  const activeDeals = activeClaims.isSuccess
    ? copy.activeDealsValueFor(activeClaims.data ?? 0)
    : strings.customerDashboard.metricUnavailable;
  const myDealsBadge = activeClaims.isSuccess
    ? copy.myDealsBadgeFor(activeClaims.data ?? 0)
    : undefined;

  // Orders are real, so the "Pending" badge is a live count of the ones still
  // open.
  const orders = useCustomerOrders();
  const pendingOrders = (orders.data ?? []).filter(order =>
    isActiveStatus(order.status),
  ).length;
  const pendingBadge = orders.isSuccess
    ? copy.ordersBookingsBadgeFor(pendingOrders)
    : undefined;
  // The unified saved feed totals across deals, businesses and services; the
  // badge stays hidden until it settles so it can never print an invented zero.
  const savedBadge = savedTotals.isSuccess
    ? copy.savedItemsBadgeFor(savedTotals.all ?? 0)
    : undefined;
  return (
    <View className="flex-1 bg-background">
      <SafeAreaView edges={['top']} className="bg-surface" style={navbarBottomShadow}>
        <View className="flex-row items-center justify-between bg-surface px-4 pb-3 pt-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <VemtapText
              variant="labelMd"
              className="shrink-0 font-sans-bold text-primary"
              numberOfLines={1}
            >
              VEMTAP
            </VemtapText>
            <VemtapText variant="labelSm" tone="tertiary" className="shrink-0">
              /
            </VemtapText>
            <VemtapText
              accessibilityRole="header"
              variant="labelMd"
              className="min-w-0 flex-1 font-sans-semibold"
              numberOfLines={1}
            >
              {copy.title}
            </VemtapText>
          </View>
          <View className="shrink-0 flex-row items-center gap-1">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.notificationsLabel}
              onPress={onOpenNotifications}
              hitSlop={6}
              className="h-10 w-10 items-center justify-center rounded-full"
            >
              <Icon name="notifications" size={21} color={colors.text} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.helpCentre}
              onPress={onOpenHelp}
              hitSlop={6}
              className="h-10 w-10 items-center justify-center rounded-full"
            >
              <Icon name="help" size={21} color={colors.text} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.accountLabel}
              onPress={onOpenAccountMenu}
              className="h-9 w-9 items-center justify-center rounded-full bg-primary"
            >
              <Avatar uri={me.avatar} name={me.fullName} size="sm" tone="brand" />
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-4 pb-8 pt-3"
        showsVerticalScrollIndicator={false}
        refreshControl={refresh.refreshControl}
      >
        <View className="gap-4 rounded-card border border-border bg-surface p-4 shadow-md">
          <View className="flex-row items-center gap-3">
            <View className="relative h-14 w-14 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
              <VemtapText variant="labelMd" tone="brand" className="font-sans-bold">
                {me.initials}
              </VemtapText>
              <View className="absolute -bottom-0.5 -right-0.5 h-5 w-5 items-center justify-center rounded-full border-2 border-surface bg-success">
                <Icon name="check" size={12} color={colors.surface} />
              </View>
            </View>
            <View className="min-w-0 flex-1">
              <VemtapText
                variant="labelMd"
                className="font-sans-semibold"
                numberOfLines={1}
              >
                {me.fullName}
              </VemtapText>
              <VemtapText variant="caption" numberOfLines={1}>
                {me.phone}
              </VemtapText>
              <VemtapText variant="caption" tone="tertiary" numberOfLines={1}>
                {me.email}
              </VemtapText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.edit}
              onPress={onEditProfile}
              className="h-9 shrink-0 flex-row items-center gap-1 rounded-lg bg-surface-tint-blue px-2.5"
            >
              <VemtapText variant="labelSm" tone="brand" className="font-sans-semibold">
                {copy.edit}
              </VemtapText>
              <Icon name="edit" size={15} color={colors.primary} />
            </Pressable>
          </View>
          <View className="flex-row gap-3">
            <View className="min-w-0 flex-1 flex-row items-center gap-2.5 rounded-card bg-surface-container-low p-3">
              <Icon name="wallet" size={21} color={colors.text} />
              <View className="min-w-0 flex-1">
                <VemtapText variant="caption" tone="tertiary" numberOfLines={1}>
                  {copy.totalSaved}
                </VemtapText>
                <VemtapText
                  variant="labelMd"
                  className="font-sans-bold text-badge-discount-text"
                  numberOfLines={1}
                >
                  {totalSaved}
                </VemtapText>
              </View>
            </View>
            <View className="min-w-0 flex-1 flex-row items-center gap-2.5 rounded-card bg-surface-container-low p-3">
              <Icon name="voucher" size={21} color={colors.primary} />
              <View className="min-w-0 flex-1">
                <VemtapText variant="caption" tone="tertiary" numberOfLines={1}>
                  {copy.activeDeals}
                </VemtapText>
                <VemtapText
                  variant="labelMd"
                  className="font-sans-bold"
                  numberOfLines={1}
                >
                  {activeDeals}
                </VemtapText>
              </View>
            </View>
          </View>
        </View>

        <View className="gap-2">
          <SectionLabel>{copy.activitySection}</SectionLabel>
          <View className="overflow-hidden rounded-card border border-border bg-surface shadow-md">
            <AccountRow
              icon="dashboardCustomize"
              title={copy.dashboard}
              meta={copy.dashboardMeta}
              onPress={onOpenCustomerDashboard}
            />
            <AccountRow
              icon="message"
              title={copy.messages}
              meta={copy.messagesMeta}
              onPress={onOpenMessages}
            />
            <AccountRow
              icon="localOffer"
              title={copy.myDeals}
              badge={myDealsBadge}
              badgeTone="success"
              onPress={onOpenDeals}
            />
            <AccountRow
              icon="receipt"
              title={copy.ordersBookings}
              badge={pendingBadge}
              badgeTone="brand"
              onPress={onOpenOrders}
            />
            <AccountRow
              icon="savings"
              title={copy.savingsHistory}
              badge={totalSaved}
              onPress={onOpenSavings}
            />
            <AccountRow
              icon="bookmark"
              title={copy.savedItems}
              badge={savedBadge}
              onPress={onOpenSaved}
            />
            <AccountRow
              icon="groupAdd"
              title={copy.referrals}
              meta={copy.referralsMeta}
              onPress={onOpenReferrals}
            />
            <AccountRow
              icon="qrCodeScanner"
              title={copy.scanQr}
              meta={copy.scanQrMeta}
              onPress={onOpenScanQr}
            />
          </View>
        </View>

        <View className="gap-2">
          <SectionLabel>{copy.preferencesSection}</SectionLabel>
          <View className="overflow-hidden rounded-card border border-border bg-surface shadow-md">
            <AccountRow
              icon="notifications"
              title={copy.notifications}
              meta={copy.notificationsMeta}
              onPress={onOpenNotifications}
            />
            <AccountRow
              icon="shieldPerson"
              title={copy.privacy}
              meta={copy.privacyMeta}
              onPress={onOpenPrivacy}
            />
            <AccountRow
              icon="locationOn"
              title={copy.delivery}
              meta={area}
              onPress={onOpenDelivery}
            />
            <AccountRow
              icon="tune"
              title={copy.appPreferences}
              meta={copy.appPreferencesMeta}
              onPress={onOpenAppPreferences}
            />
          </View>
        </View>

        <View className="gap-2">
          <SectionLabel>{copy.supportSection}</SectionLabel>
          <View className="overflow-hidden rounded-card border border-border bg-surface shadow-md">
            <AccountRow icon="help" title={copy.helpCentre} onPress={onOpenHelpCentre} />
            <AccountRow
              icon="support"
              title={copy.contactSupport}
              onPress={onOpenContactSupport}
            />
            <AccountRow icon="policy" title={copy.terms} onPress={onOpenTerms} />
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={businessCtaLabel ?? copy.setUpBusiness}
          onPress={onOpenBusinessSetup}
          className="items-center gap-1 py-2"
        >
          <View className="flex-row items-center gap-1.5">
            <Icon name="storefront" size={17} color={colors.textSecondary} />
            <VemtapText variant="labelSm" tone="secondary">
              {copy.ownBusiness}
            </VemtapText>
          </View>
          <View className="flex-row items-center gap-1.5">
            <VemtapText variant="labelSm" tone="brand" className="font-sans-semibold">
              {businessCtaLabel ?? copy.setUpBusiness}
            </VemtapText>
            <Icon name="arrowForward" size={15} color={colors.primary} />
          </View>
        </Pressable>

        <Button
          label={copy.signOut}
          variant="ghost"
          labelVariant="labelMd"
          labelClassName="text-error"
          leftIcon={<Icon name="logout" size={18} color={colors.error} />}
          onPress={onSignOut}
        />

        <VemtapText variant="caption" tone="tertiary" className="text-center">
          {copy.version}
        </VemtapText>
      </ScrollView>
    </View>
  );
}
