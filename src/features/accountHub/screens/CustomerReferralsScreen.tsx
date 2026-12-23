import React, { useMemo } from 'react';
import {
  Clipboard,
  Linking,
  Pressable,
  Share,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import {
  AccountHeader,
  PageScroll,
} from '@features/accountHub/components/AccountScreensPrimitives';
import { EmptyState } from '@components/shared/EmptyState';
import { ErrorState } from '@components/shared/ErrorState';
import { LoadingState } from '@components/shared/LoadingState';
import { showToast } from '@components/shared/toast';
import { Button } from '@components/ui/Button';
import { Icon, type IconName } from '@components/ui/Icon';
import { VemtapText } from '@components/ui/Text';
import { strings } from '@constants/strings';
import { WEB_BASE_URL } from '@constants/webLinks';
import { useMyReferrals } from '@features/accountHub/hooks/useReferrals';
import {
  useLoyaltyBalance,
  useMyRedemptions,
} from '@features/accountHub/hooks/useLoyalty';
import { formatPoints, formatShortDate } from '@utils/formatters';
import { colors } from '@theme/colors';

const copy = strings.accountScreens.referrals;

function referralLink(code: string, audience: 'customer' | 'business'): string {
  const path = audience === 'business' ? '/business-auth' : '/auth-code';
  return `${WEB_BASE_URL}${path}?ref=${encodeURIComponent(code)}`;
}

function StatTile({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string;
}) {
  return (
    <View className="grow basis-[47%] gap-1 rounded-card bg-surface p-4 shadow-sm">
      <View className="h-8 w-8 items-center justify-center rounded-lg bg-surface-tint-blue">
        <Icon name={icon} size={18} color={colors.primary} />
      </View>
      <VemtapText variant="headingMd" numberOfLines={1}>
        {value}
      </VemtapText>
      <VemtapText variant="caption" tone="secondary" numberOfLines={2}>
        {label}
      </VemtapText>
    </View>
  );
}

function ShareChannel({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="grow basis-[47%] flex-row items-center justify-center gap-2 rounded-field border border-border bg-surface px-3 py-3 active:bg-surface-subtle"
    >
      <Icon name={icon} size={18} color={colors.primary} />
      <VemtapText variant="labelSm" className="font-sans-semibold" numberOfLines={1}>
        {label}
      </VemtapText>
    </Pressable>
  );
}

function CopyRow({
  label,
  value,
  onCopy,
  copyLabel,
  copyA11y,
}: {
  label: string;
  value: string;
  onCopy: () => void;
  copyLabel: string;
  copyA11y: string;
}) {
  return (
    <View className="gap-1.5 rounded-xl border border-border bg-surface-subtle p-3">
      <VemtapText variant="caption" tone="secondary">
        {label}
      </VemtapText>
      <View className="flex-row items-center gap-2">
        <VemtapText
          variant="labelMd"
          tone="brand"
          className="min-w-0 flex-1 font-sans-semibold"
          numberOfLines={1}
        >
          {value}
        </VemtapText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copyA11y}
          onPress={onCopy}
          className="h-9 shrink-0 flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-3 active:bg-surface-container"
        >
          <Icon name="copy" size={15} color={colors.primary} />
          <VemtapText variant="labelSm" className="font-sans-semibold">
            {copyLabel}
          </VemtapText>
        </Pressable>
      </View>
    </View>
  );
}

export interface CustomerReferralsScreenProps {
  onBack?: () => void;
}

export function CustomerReferralsScreen({ onBack }: CustomerReferralsScreenProps) {
  const referrals = useMyReferrals();
  const balance = useLoyaltyBalance(null);
  const redemptions = useMyRedemptions();
  const { width } = useWindowDimensions();

  const { data } = referrals;
  const { code = '' } = data ?? { code: '' };
  const friendLink = useMemo(() => (code ? referralLink(code, 'customer') : ''), [code]);
  const businessLink = useMemo(
    () => (code ? referralLink(code, 'business') : ''),
    [code],
  );

  const available = typeof balance.data === 'number' ? balance.data : null;
  const spent = redemptions.data
    ? redemptions.data.reduce((sum, row) => sum + (Number(row.pointsSpent) || 0), 0)
    : null;
  const earned = available !== null && spent !== null ? available + spent : null;
  const redeemed = redemptions.data !== undefined ? redemptions.data.length : null;

  const figure = (value: number | null) => (value === null ? '—' : formatPoints(value));
  const list = data?.referrals ?? [];
  const businessCount = list.filter(entry => entry.type === 'business').length;
  const customerCount = list.filter(entry => entry.type === 'customer').length;

  const stats: Array<{ icon: IconName; label: string; value: string }> = [
    { icon: 'loyalty', label: copy.stats.available, value: figure(available) },
    {
      icon: 'group',
      label: copy.stats.total,
      value: data ? String(data.totalReferrals) : '—',
    },
    {
      icon: 'storefront',
      label: copy.stats.businesses,
      value: data ? String(businessCount) : '—',
    },
    {
      icon: 'groupAdd',
      label: copy.stats.customers,
      value: data ? String(customerCount) : '—',
    },
    { icon: 'trendingUp', label: copy.stats.earned, value: figure(earned) },
    { icon: 'redeem', label: copy.stats.redeemed, value: figure(redeemed) },
  ];

  const copyValue = (value: string, message: string) => {
    Clipboard.setString(value);
    showToast(message, 'success');
  };

  const shareLink = (audience: 'customer' | 'business', link: string) => {
    const headline =
      audience === 'business' ? copy.businessHeadline : copy.friendHeadline;
    Share.share({
      title: copy.shareTitle,
      message: copy.shareMessage(headline, link),
    }).catch(() => showToast(copy.shareFailed, 'error'));
  };

  const openExternal = (url: string, failure: string) => {
    Linking.openURL(url).catch(() => showToast(failure, 'error'));
  };

  const shareToWhatsApp = (audience: 'customer' | 'business', link: string) => {
    const headline =
      audience === 'business' ? copy.businessHeadline : copy.friendHeadline;
    const message = copy.shareMessage(headline, link);
    openExternal(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      copy.whatsappFailed,
    );
  };

  const shareToX = (audience: 'customer' | 'business', link: string) => {
    const headline =
      audience === 'business' ? copy.businessHeadline : copy.friendHeadline;
    const message = copy.shareMessage(headline, link);
    openExternal(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}&url=${encodeURIComponent(link)}`,
      copy.xFailed,
    );
  };

  const shareToInstagram = (link: string) => copyValue(link, copy.instagramNotice);

  const qrSize = Math.min(168, Math.max(120, Math.round(width * 0.42)));

  const renderShareChannels = (audience: 'customer' | 'business', link: string) => (
    <View className="flex-row flex-wrap gap-2">
      <ShareChannel
        icon="whatsapp"
        label={copy.channels.whatsapp}
        onPress={() => shareToWhatsApp(audience, link)}
      />
      <ShareChannel
        icon="x"
        label={copy.channels.x}
        onPress={() => shareToX(audience, link)}
      />
      <ShareChannel
        icon="instagram"
        label={copy.channels.instagram}
        onPress={() => shareToInstagram(link)}
      />
      <ShareChannel
        icon="copy"
        label={copy.copyLink}
        onPress={() => copyValue(link, copy.copyLinkSuccess)}
      />
    </View>
  );

  return (
    <SafeAreaView edges={[]} className="flex-1 bg-background">
      <AccountHeader title={copy.title} onBack={onBack} />
      {referrals.isLoading ? (
        <LoadingState label={copy.loading} className="flex-1" />
      ) : referrals.isError ? (
        <ErrorState
          title={copy.errorTitle}
          description={copy.errorBody}
          onRetry={() => referrals.refetch()}
        />
      ) : (
        <PageScroll>
          <VemtapText variant="bodyMd" tone="secondary">
            {copy.intro}
          </VemtapText>

          <View className="flex-row flex-wrap gap-3">
            {stats.map(stat => (
              <StatTile
                key={stat.label}
                icon={stat.icon}
                label={stat.label}
                value={stat.value}
              />
            ))}
          </View>
          <VemtapText variant="caption" tone="tertiary">
            {copy.statsNote}
          </VemtapText>

          {code ? (
            <>
              <View className="gap-3 rounded-card bg-surface p-4 shadow-sm">
                <View className="flex-row items-center gap-2">
                  <View className="h-8 w-8 items-center justify-center rounded-lg bg-primary">
                    <Icon name="groupAdd" size={18} color={colors.surface} />
                  </View>
                  <VemtapText variant="labelMd" className="flex-1 font-sans-semibold">
                    {copy.inviteBusinessTitle}
                  </VemtapText>
                </View>
                <VemtapText variant="caption" tone="secondary">
                  {copy.inviteBusinessDescription}
                </VemtapText>
                <CopyRow
                  label={copy.codeLabel}
                  value={code}
                  onCopy={() => copyValue(code, copy.copyCodeSuccess)}
                  copyLabel={copy.copyCode}
                  copyA11y={copy.copyCode}
                />
                <CopyRow
                  label={copy.linkLabel}
                  value={businessLink}
                  onCopy={() => copyValue(businessLink, copy.copyLinkSuccess)}
                  copyLabel={copy.copyLink}
                  copyA11y={copy.copyLink}
                />
                <View className="items-center gap-2 self-center">
                  <View className="rounded-2xl border border-border bg-surface p-2">
                    <QRCode
                      value={businessLink}
                      size={qrSize}
                      backgroundColor={colors.surface}
                      color={colors.text}
                    />
                  </View>
                  <VemtapText
                    variant="caption"
                    tone="secondary"
                    className="max-w-[220px] text-center"
                  >
                    {copy.qrCaption}
                  </VemtapText>
                </View>
                <Button
                  label={copy.share}
                  size="sm"
                  onPress={() => shareLink('business', businessLink)}
                  leftIcon={<Icon name="share" size={18} color={colors.surface} />}
                />
                {renderShareChannels('business', businessLink)}
              </View>

              <View className="gap-3 rounded-card bg-surface p-4 shadow-sm">
                <View className="flex-row items-center gap-2">
                  <View className="h-8 w-8 items-center justify-center rounded-lg bg-badge-discount-bg">
                    <Icon name="group" size={18} color={colors.badgeDiscountText} />
                  </View>
                  <VemtapText variant="labelMd" className="flex-1 font-sans-semibold">
                    {copy.inviteFriendsTitle}
                  </VemtapText>
                </View>
                <VemtapText variant="caption" tone="secondary">
                  {copy.inviteFriendsDescription}
                </VemtapText>
                <CopyRow
                  label={copy.linkLabel}
                  value={friendLink}
                  onCopy={() => copyValue(friendLink, copy.copyLinkSuccess)}
                  copyLabel={copy.copyLink}
                  copyA11y={copy.copyLink}
                />
                <Button
                  label={copy.share}
                  size="sm"
                  onPress={() => shareLink('customer', friendLink)}
                  leftIcon={<Icon name="share" size={18} color={colors.surface} />}
                />
                {renderShareChannels('customer', friendLink)}
              </View>
            </>
          ) : (
            <View className="rounded-card bg-surface p-4 shadow-sm">
              <VemtapText variant="caption" tone="secondary">
                {copy.codePending}
              </VemtapText>
            </View>
          )}

          <View className="gap-2 rounded-card bg-surface p-4 shadow-sm">
            <VemtapText variant="labelMd" className="font-sans-semibold">
              {copy.howItWorksTitle}
            </VemtapText>
            {copy.howItWorks.map((step, index) => (
              <View key={step} className="flex-row gap-2">
                <VemtapText variant="labelSm" tone="brand" className="font-sans-semibold">
                  {`${index + 1}.`}
                </VemtapText>
                <VemtapText variant="caption" tone="secondary" className="min-w-0 flex-1">
                  {step}
                </VemtapText>
              </View>
            ))}
            <VemtapText variant="caption" tone="tertiary">
              {copy.disclaimer}
            </VemtapText>
          </View>

          <View className="gap-2">
            <VemtapText variant="labelMd" className="font-sans-semibold">
              {copy.myTitle}
            </VemtapText>
            <VemtapText variant="caption" tone="secondary">
              {copy.myDescription}
            </VemtapText>
          </View>

          {list.length === 0 ? (
            <EmptyState
              icon="person"
              title={copy.emptyTitle}
              description={copy.emptyMessage}
            />
          ) : (
            <View className="overflow-hidden rounded-card bg-surface shadow-sm">
              {list.map((entry, index) => (
                <View
                  key={entry.id}
                  className={`flex-row items-center gap-3 px-4 py-3 ${
                    index > 0 ? 'border-t border-border' : ''
                  }`}
                >
                  <View className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-container-low">
                    <Icon
                      name={entry.type === 'business' ? 'storefront' : 'person'}
                      size={18}
                      color={colors.primary}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <VemtapText variant="labelMd" numberOfLines={1}>
                      {entry.name}
                    </VemtapText>
                    <VemtapText variant="caption" tone="secondary">
                      {`${entry.type === 'business' ? copy.typeBusiness : copy.typeCustomer} • ${copy.joined(formatShortDate(entry.joinedAt))}`}
                    </VemtapText>
                  </View>
                </View>
              ))}
            </View>
          )}
        </PageScroll>
      )}
    </SafeAreaView>
  );
}
