import React, { useCallback, useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { cssInterop } from 'nativewind';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { Input } from '@components/ui/Input';
import { VemtapText } from '@components/ui/Text';
import { LoadingState } from '@components/shared/LoadingState';
import { strings } from '@constants/strings';
import { ApiError } from '@api/ApiError';
import {
  BusinessScreenLayout,
  BusinessStatusPill,
} from '@features/business/components/BusinessPrimitives';
import { BusinessPanel } from '@features/business/components/BusinessOpsPrimitives';
import {
  useLookupVoucher,
  useRedeemVoucher,
} from '@features/business/hooks/useVoucherRedeem';
import { QrScannerView } from '@features/scan/components/QrScannerView';
import { parseVemtapQr } from '@features/scan/utils/qrLinkParser';
import { formatCurrency, formatShortDate } from '@utils/formatters';
import { colors } from '@theme/colors';

cssInterop(View, { className: 'style' });
cssInterop(Image, { className: 'style' });

const copy = strings.voucherRedeem;

export interface VoucherRedeemScreenProps {
  initialClaimId?: string;
  onBack?: () => void;
  onDone?: () => void;
}

/**
 * Merchant-side voucher lookup and redemption screen. Accepts an initial
 * `claimId` from a QR scan/deep link or lets staff scan/enter a voucher code.
 */
export function VoucherRedeemScreen({
  initialClaimId,
  onBack,
  onDone,
}: VoucherRedeemScreenProps) {
  const [queryId, setQueryId] = useState<string | null>(initialClaimId?.trim() || null);
  const [codeInput, setCodeInput] = useState(initialClaimId?.trim() ?? '');
  const [scanning, setScanning] = useState(false);
  const [redeemed, setRedeemed] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);

  useEffect(() => {
    const next = initialClaimId?.trim() || null;
    setQueryId(next);
    if (next) setCodeInput(next);
    setRedeemed(false);
    setRedeemError(null);
  }, [initialClaimId]);

  const lookup = useLookupVoucher(queryId);
  const redeemMutation = useRedeemVoucher();

  const submitLookup = useCallback((value: string) => {
    const parsed = parseVemtapQr(value);
    const resolved = parsed.kind === 'voucher' ? parsed.claimIdOrCode : value.trim();
    if (!resolved) return;
    setScanning(false);
    setRedeemed(false);
    setRedeemError(null);
    setCodeInput(resolved);
    setQueryId(resolved);
  }, []);

  const handleRedeem = useCallback(() => {
    if (!lookup.data || redeemMutation.isPending) return;
    setRedeemError(null);
    redeemMutation.mutate(lookup.data.claimCode, {
      onSuccess: () => setRedeemed(true),
      onError: error =>
        setRedeemError(
          error instanceof ApiError && error.message ? error.message : copy.redeemFailed,
        ),
    });
  }, [lookup.data, redeemMutation]);

  const voucher = lookup.data;
  const effectiveStatus = redeemed ? 'REDEEMED' : voucher?.status;
  const lookupError = lookup.isError
    ? lookup.error instanceof ApiError && lookup.error.message
      ? lookup.error.message
      : copy.lookupFailed
    : null;

  return (
    <BusinessScreenLayout
      header={{
        title: copy.title,
        onBack,
      }}
      contentContainerClassName="pb-10"
    >
      <BusinessPanel className="gap-3">
        <View className="gap-1">
          <VemtapText variant="labelMd" className="font-sans-semibold">
            {copy.lookupTitle}
          </VemtapText>
          <VemtapText variant="caption" tone="secondary">
            {copy.lookupSubtitle}
          </VemtapText>
        </View>

        <Button
          label={scanning ? copy.closeScanner : copy.scanCta}
          variant="secondary"
          size="sm"
          onPress={() => setScanning(value => !value)}
          leftIcon={<Icon name="qrCodeScanner" size={18} color={colors.primary} />}
        />

        {scanning ? <QrScannerView onScanned={submitLookup} /> : null}

        <Input
          label={copy.codeLabel}
          value={codeInput}
          onChangeText={setCodeInput}
          placeholder={copy.codePlaceholder}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel={copy.codeLabel}
        />

        <Button
          label={copy.lookupCta}
          size="sm"
          disabled={!codeInput.trim() || lookup.isFetching}
          loading={lookup.isFetching}
          onPress={() => submitLookup(codeInput)}
        />
      </BusinessPanel>

      {lookup.isLoading ? <LoadingState label={copy.loading} /> : null}

      {lookupError ? (
        <BusinessPanel className="flex-row items-center gap-2 border border-error/30 bg-error-container/30">
          <Icon name="info" size={18} color={colors.error} />
          <VemtapText variant="labelSm" tone="error" className="min-w-0 flex-1">
            {lookupError}
          </VemtapText>
        </BusinessPanel>
      ) : null}

      {voucher ? (
        <BusinessPanel className="gap-3">
          {voucher.offerImage ? (
            <Image
              source={{ uri: voucher.offerImage }}
              className="h-40 w-full rounded-xl bg-surface-container-low"
              resizeMode="cover"
              accessibilityLabel={voucher.offerName}
            />
          ) : null}

          <View className="flex-row items-start justify-between gap-2">
            <View className="min-w-0 flex-1 gap-0.5">
              <VemtapText variant="labelMd" className="font-sans-semibold">
                {voucher.offerName}
              </VemtapText>
              <VemtapText variant="bodyMd" tone="secondary">
                {voucher.customerName}
              </VemtapText>
            </View>
            {effectiveStatus ? (
              <BusinessStatusPill
                label={copy.statusLabels[effectiveStatus] ?? effectiveStatus}
                tone={
                  effectiveStatus === 'ACTIVE'
                    ? 'success'
                    : effectiveStatus === 'REDEEMED'
                      ? 'brand'
                      : 'warning'
                }
              />
            ) : null}
          </View>

          <View className="flex-row flex-wrap gap-4 border-t border-border pt-3">
            <View className="min-w-[130px] flex-1 gap-0.5">
              <VemtapText variant="caption" tone="tertiary">
                {copy.voucherCode}
              </VemtapText>
              <VemtapText variant="labelSm" className="font-sans-semibold">
                {voucher.claimCode}
              </VemtapText>
            </View>
            <View className="min-w-[110px] flex-1 gap-0.5">
              <VemtapText variant="caption" tone="tertiary">
                {copy.customerPays}
              </VemtapText>
              <VemtapText variant="labelSm" className="font-sans-semibold">
                {formatCurrency(voucher.calculatedPrice)}
              </VemtapText>
            </View>
            <View className="min-w-[110px] flex-1 gap-0.5">
              <VemtapText variant="caption" tone="tertiary">
                {copy.expires}
              </VemtapText>
              <VemtapText variant="labelSm" className="font-sans-semibold">
                {formatShortDate(voucher.expiresAt)}
              </VemtapText>
            </View>
          </View>

          {redeemed ? (
            <View
              accessibilityRole="alert"
              className="flex-row items-center gap-2 rounded-xl bg-badge-discount-bg p-3"
            >
              <Icon name="checkCircle" size={18} color={colors.badgeDiscountText} />
              <VemtapText variant="labelSm" tone="success" className="font-sans-semibold">
                {copy.redeemedBanner}
              </VemtapText>
            </View>
          ) : null}

          {redeemError ? (
            <VemtapText variant="labelSm" tone="error" accessibilityRole="alert">
              {redeemError}
            </VemtapText>
          ) : null}

          {effectiveStatus === 'ACTIVE' ? (
            <Button
              label={redeemMutation.isPending ? copy.redeeming : copy.redeemCta}
              loading={redeemMutation.isPending}
              disabled={redeemMutation.isPending}
              onPress={handleRedeem}
            />
          ) : null}
        </BusinessPanel>
      ) : null}

      {onDone ? (
        <Button label={copy.done} variant="secondary" size="sm" onPress={onDone} />
      ) : null}
    </BusinessScreenLayout>
  );
}
