import React, { useState } from 'react';
import { Clipboard, Pressable, ScrollView, Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { BottomSheet } from '@components/shared/BottomSheet';
import { showToast } from '@components/shared/toast';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { Input } from '@components/ui/Input';
import { VemtapText } from '@components/ui/Text';
import { ApiError } from '@api/ApiError';
import type { TwoFactorSetup } from '@api/authApi';
import type { LinkedDevice } from '@api/linkedDevicesApi';
import {
  useChangePassword,
  useConfirmTwoFactor,
  useDataRequests,
  useDeleteAccount,
  useDisableTwoFactor,
  useRegenerateRecoveryCodes,
  useReplaceTwoFactor,
  useRequestRectification,
  useSetupTwoFactor,
  useTwoFactorStatus,
} from '@features/accountHub/hooks/useAccountSecuritySettings';
import { formatWhen } from '@utils/formatters';
import { strings } from '@constants/strings';
import { colors } from '@theme/colors';

const copy = strings.securitySheets;

function apiMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.message) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

type TwoFactorMode = 'enable' | 'replace' | 'disable' | 'regenerate';
type TwoFactorStep = 'overview' | 'reauth' | 'scan' | 'recovery';

export function TwoFactorSetupSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const status = useTwoFactorStatus(visible);
  const setup2fa = useSetupTwoFactor();
  const confirm2fa = useConfirmTwoFactor();
  const replace2fa = useReplaceTwoFactor();
  const disable2fa = useDisableTwoFactor();
  const regen2fa = useRegenerateRecoveryCodes();

  const [mode, setMode] = useState<TwoFactorMode>('enable');
  const [step, setStep] = useState<TwoFactorStep>('overview');
  const [currentPassword, setCurrentPassword] = useState('');
  const [existingCode, setExistingCode] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [confirmCode, setConfirmCode] = useState('');
  const [setupData, setSetupData] = useState<TwoFactorSetup | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enabled = status.data?.enabled === true;
  const required = status.data?.required === true;
  const busy =
    setup2fa.isPending ||
    confirm2fa.isPending ||
    replace2fa.isPending ||
    disable2fa.isPending ||
    regen2fa.isPending;

  const resetAndClose = () => {
    if (busy) return;
    setStep('overview');
    setCurrentPassword('');
    setExistingCode('');
    setRecoveryInput('');
    setUseRecovery(false);
    setConfirmCode('');
    setSetupData(null);
    setRecoveryCodes([]);
    setAcknowledged(false);
    setError(null);
    onClose();
  };

  const startMode = (next: TwoFactorMode) => {
    setMode(next);
    setStep('reauth');
    setError(null);
    setCurrentPassword('');
    setExistingCode('');
    setRecoveryInput('');
    setUseRecovery(false);
    setConfirmCode('');
  };

  const submitReauth = async () => {
    setError(null);
    const pwd = currentPassword.trim() || undefined;
    const factor = useRecovery
      ? { recoveryCode: recoveryInput.trim() }
      : { code: existingCode.trim() };
    const existingFactor = useRecovery
      ? { existingRecoveryCode: recoveryInput.trim() }
      : { existingCode: existingCode.trim() };

    try {
      if (mode === 'enable') {
        const res = await setup2fa.mutateAsync({ currentPassword: pwd });
        setSetupData(res);
        setStep('scan');
        return;
      }
      if (mode === 'replace') {
        const res = await replace2fa.mutateAsync({
          currentPassword: pwd,
          ...existingFactor,
        });
        setSetupData(res);
        setStep('scan');
        return;
      }
      if (mode === 'disable') {
        await disable2fa.mutateAsync({ currentPassword: pwd, ...factor });
        showToast(copy.twoFactorUpdated, 'success');
        resetAndClose();
        return;
      }
      const res = await regen2fa.mutateAsync({ currentPassword: pwd, ...factor });
      setRecoveryCodes(res.recoveryCodes);
      setAcknowledged(false);
      setStep('recovery');
    } catch (cause) {
      setError(apiMessage(cause, strings.twoFactorChallenge.failed));
    }
  };

  const submitConfirm = async () => {
    if (!/^\d{6}$/.test(confirmCode.trim())) {
      setError(strings.twoFactorChallenge.codeRequired);
      return;
    }
    setError(null);
    try {
      const res = await confirm2fa.mutateAsync(confirmCode.trim());
      setRecoveryCodes(res.recoveryCodes);
      setAcknowledged(false);
      setStep('recovery');
      showToast(copy.twoFactorUpdated, 'success');
    } catch (cause) {
      setError(apiMessage(cause, strings.twoFactorChallenge.failed));
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={resetAndClose}
      title={copy.twoFactorTitle}
      titleVariant="headingXl"
      titleClassName="text-heading-xl text-text"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-6 pb-8"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {step === 'overview' ? (
          <>
            <View className="flex-row flex-wrap items-center gap-2">
              <View
                className={`rounded-full px-2.5 py-1 ${
                  enabled ? 'bg-badge-discount-bg' : 'bg-surface-container'
                }`}
              >
                <VemtapText
                  variant="caption"
                  tone={enabled ? 'success' : 'secondary'}
                  className="font-sans-semibold"
                >
                  {enabled ? copy.twoFactorEnabledBadge : copy.twoFactorOffBadge}
                </VemtapText>
              </View>
              {required ? (
                <View className="rounded-full bg-surface-tint-blue px-2.5 py-1">
                  <VemtapText
                    variant="caption"
                    tone="brand"
                    className="font-sans-semibold"
                  >
                    {copy.twoFactorRequiredBadge}
                  </VemtapText>
                </View>
              ) : null}
            </View>

            <VemtapText variant="bodyMd" tone="secondary">
              {enabled ? copy.twoFactorIntroEnabled : copy.twoFactorIntroOff}
            </VemtapText>

            {enabled ? (
              <>
                <VemtapText variant="caption" tone="tertiary">
                  {copy.recoveryRemaining(status.data?.recoveryCodesRemaining ?? 0)}
                </VemtapText>
                <Button
                  label={copy.replace2fa}
                  variant="secondary"
                  size="sm"
                  onPress={() => startMode('replace')}
                />
                <Button
                  label={copy.regenerateCodes}
                  variant="secondary"
                  size="sm"
                  onPress={() => startMode('regenerate')}
                />
                {!required ? (
                  <Button
                    label={copy.disable2fa}
                    variant="ghost"
                    size="sm"
                    labelClassName="text-error"
                    onPress={() => startMode('disable')}
                  />
                ) : null}
              </>
            ) : (
              <Button label={copy.enable2fa} onPress={() => startMode('enable')} />
            )}
          </>
        ) : null}

        {step === 'reauth' ? (
          <>
            <Input
              label={copy.currentPinLabel}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder={copy.currentPinPlaceholder}
              secureTextEntry
              accessibilityLabel={copy.currentPinLabel}
            />
            {mode !== 'enable' ? (
              <>
                {useRecovery ? (
                  <Input
                    label={copy.existingRecoveryLabel}
                    value={recoveryInput}
                    onChangeText={setRecoveryInput}
                    placeholder={strings.twoFactorChallenge.recoveryPlaceholder}
                    autoCapitalize="characters"
                    accessibilityLabel={copy.existingRecoveryLabel}
                  />
                ) : (
                  <Input
                    label={copy.existingCodeLabel}
                    value={existingCode}
                    onChangeText={value =>
                      setExistingCode(value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="000000"
                    keyboardType="number-pad"
                    maxLength={6}
                    accessibilityLabel={copy.existingCodeLabel}
                  />
                )}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setUseRecovery(value => !value)}
                  className="self-start"
                >
                  <VemtapText
                    variant="labelSm"
                    tone="brand"
                    className="font-sans-semibold"
                  >
                    {useRecovery ? copy.useCodeInstead : copy.useRecoveryInstead}
                  </VemtapText>
                </Pressable>
              </>
            ) : null}
            {error ? (
              <VemtapText variant="labelSm" tone="error" accessibilityRole="alert">
                {error}
              </VemtapText>
            ) : null}
            <Button
              label={copy.continue}
              loading={busy}
              disabled={busy}
              onPress={() => {
                submitReauth().catch(() => undefined);
              }}
            />
          </>
        ) : null}

        {step === 'scan' && setupData ? (
          <>
            <VemtapText variant="labelMd" className="font-sans-semibold">
              {copy.scanTitle}
            </VemtapText>
            <VemtapText variant="caption" tone="secondary">
              {copy.scanBody}
            </VemtapText>
            {setupData.otpauthUrl ? (
              <View className="items-center self-center rounded-2xl border border-border bg-surface p-3">
                <QRCode
                  value={setupData.otpauthUrl}
                  size={164}
                  backgroundColor={colors.surface}
                  color={colors.text}
                />
              </View>
            ) : null}
            <View className="flex-row items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle p-3">
              <View className="min-w-0 flex-1">
                <VemtapText variant="caption" tone="tertiary">
                  {copy.secretKeyLabel}
                </VemtapText>
                <VemtapText
                  variant="labelSm"
                  className="font-sans-semibold"
                  numberOfLines={1}
                >
                  {setupData.secret}
                </VemtapText>
              </View>
              <Button
                label={copy.copyKey}
                variant="secondary"
                size="sm"
                fullWidth={false}
                onPress={() => {
                  Clipboard.setString(setupData.secret);
                  showToast(copy.keyCopied, 'success');
                }}
              />
            </View>
            <Input
              label={copy.confirmCodeLabel}
              value={confirmCode}
              onChangeText={value => setConfirmCode(value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              keyboardType="number-pad"
              maxLength={6}
              accessibilityLabel={copy.confirmCodeLabel}
            />
            {error ? (
              <VemtapText variant="labelSm" tone="error" accessibilityRole="alert">
                {error}
              </VemtapText>
            ) : null}
            <Button
              label={copy.confirmCta}
              loading={confirm2fa.isPending}
              disabled={confirm2fa.isPending}
              onPress={() => {
                submitConfirm().catch(() => undefined);
              }}
            />
          </>
        ) : null}

        {step === 'recovery' ? (
          <>
            <VemtapText variant="labelMd" className="font-sans-semibold">
              {copy.recoveryTitle}
            </VemtapText>
            <VemtapText variant="caption" tone="secondary">
              {copy.recoveryBody}
            </VemtapText>
            <View className="gap-1.5 rounded-xl border border-border bg-surface-subtle p-3">
              {recoveryCodes.map(item => (
                <VemtapText key={item} variant="labelSm" className="font-sans-semibold">
                  {item}
                </VemtapText>
              ))}
            </View>
            <Button
              label={copy.copyCodes}
              variant="secondary"
              size="sm"
              onPress={() => {
                Clipboard.setString(recoveryCodes.join('\n'));
                showToast(copy.codesCopied, 'success');
              }}
            />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: acknowledged }}
              onPress={() => setAcknowledged(value => !value)}
              className="flex-row items-center gap-2 py-1"
            >
              <Icon
                name={acknowledged ? 'checkCircle' : 'radioButtonUnchecked'}
                size={22}
                color={acknowledged ? colors.primary : colors.textTertiary}
              />
              <VemtapText variant="bodyMd">{copy.acknowledgeSaved}</VemtapText>
            </Pressable>
            <Button label={copy.done} disabled={!acknowledged} onPress={resetAndClose} />
          </>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}

export function ChangePasswordSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const changePassword = useChangePassword();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const resetAndClose = () => {
    if (changePassword.isPending) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    onClose();
  };

  const submit = () => {
    if (newPassword.trim().length < 6) {
      setError(copy.passwordTooShort);
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setError(copy.passwordMismatch);
      return;
    }
    setError(null);
    changePassword.mutate(
      {
        currentPassword: currentPassword.trim(),
        newPassword: newPassword.trim(),
      },
      {
        onSuccess: () => {
          showToast(copy.passwordChanged, 'success');
          resetAndClose();
        },
        onError: cause => setError(apiMessage(cause, copy.passwordChangeFailed)),
      },
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={resetAndClose}
      title={copy.changePinTitle}
      titleVariant="headingXl"
      titleClassName="text-heading-xl text-text"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-6 pb-8"
        keyboardShouldPersistTaps="handled"
      >
        <Input
          label={copy.currentPasswordLabel}
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
          accessibilityLabel={copy.currentPasswordLabel}
        />
        <Input
          label={copy.newPasswordLabel}
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
          accessibilityLabel={copy.newPasswordLabel}
        />
        <Input
          label={copy.confirmPasswordLabel}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          accessibilityLabel={copy.confirmPasswordLabel}
        />
        {error ? (
          <VemtapText variant="labelSm" tone="error" accessibilityRole="alert">
            {error}
          </VemtapText>
        ) : null}
        <View className="flex-row justify-end gap-2">
          <Button
            label={copy.cancel}
            variant="ghost"
            size="sm"
            fullWidth={false}
            onPress={resetAndClose}
          />
          <Button
            label={copy.save}
            size="sm"
            fullWidth={false}
            loading={changePassword.isPending}
            disabled={changePassword.isPending}
            onPress={submit}
          />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

export function LinkedDevicesSheet({
  visible,
  devices,
  onClose,
  onRevoke,
  onSignOutOthers,
}: {
  visible: boolean;
  devices: LinkedDevice[];
  onClose: () => void;
  onRevoke: (id: string) => void;
  onSignOutOthers: () => void;
}) {
  const others = devices.filter(device => !device.isCurrent);
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={copy.devicesTitle}
      titleVariant="headingXl"
      titleClassName="text-heading-xl text-text"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3 px-6 pb-8"
        showsVerticalScrollIndicator={false}
      >
        <VemtapText variant="caption" tone="secondary">
          {copy.devicesSubtitle}
        </VemtapText>
        {devices.map(device => (
          <View
            key={device.id}
            className="flex-row items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3"
          >
            <View className="min-w-0 flex-1">
              <VemtapText
                variant="labelMd"
                className="font-sans-semibold"
                numberOfLines={1}
              >
                {device.deviceName}
              </VemtapText>
              <VemtapText variant="caption" tone="secondary" numberOfLines={1}>
                {[
                  device.platform,
                  device.lastActiveAt ? formatWhen(device.lastActiveAt) : '',
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </VemtapText>
            </View>
            {device.isCurrent ? (
              <View className="rounded-full bg-badge-discount-bg px-2 py-0.5">
                <VemtapText variant="micro" tone="success">
                  {strings.accountSettingsSecurity.activeNow}
                </VemtapText>
              </View>
            ) : (
              <Button
                label={strings.accountSettingsSecurity.signOutDevice}
                variant="ghost"
                size="sm"
                fullWidth={false}
                labelClassName="text-error"
                onPress={() => onRevoke(device.id)}
              />
            )}
          </View>
        ))}
        {others.length > 0 ? (
          <Button
            label={copy.signOutOthers}
            variant="secondary"
            size="sm"
            onPress={onSignOutOthers}
          />
        ) : null}
        <Button label={copy.close} variant="ghost" size="sm" onPress={onClose} />
      </ScrollView>
    </BottomSheet>
  );
}

export function DataRequestsSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const requests = useDataRequests(visible);
  const rectify = useRequestRectification();
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const value = details.trim();
    if (!value) {
      setError(copy.dataRequestRequired);
      return;
    }
    setError(null);
    rectify.mutate(value, {
      onSuccess: () => {
        showToast(copy.dataRequestSubmitted, 'success');
        setDetails('');
        requests.refetch();
      },
      onError: cause => setError(apiMessage(cause, copy.dataRequestFailed)),
    });
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={copy.dataRequestTitle}
      titleVariant="headingXl"
      titleClassName="text-heading-xl text-text"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-6 pb-8"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <VemtapText variant="caption" tone="secondary">
          {copy.dataRequestBody}
        </VemtapText>
        <Input
          label={copy.dataRequestDetailsLabel}
          value={details}
          onChangeText={setDetails}
          placeholder={copy.dataRequestDetailsPlaceholder}
          accessibilityLabel={copy.dataRequestDetailsLabel}
          multiline
          numberOfLines={4}
          fieldClassName="h-auto min-h-[104px]"
          className="min-h-[104px]"
          error={error ?? undefined}
        />
        <Button
          label={copy.dataRequestSubmit}
          loading={rectify.isPending}
          disabled={rectify.isPending}
          onPress={submit}
        />
        <View className="gap-2">
          {requests.isLoading ? (
            <VemtapText variant="caption" tone="secondary">
              {strings.accountSettingsSecurity.devicesLoading}
            </VemtapText>
          ) : requests.data?.data.length ? (
            requests.data.data.map(request => (
              <View
                key={request.id}
                className="flex-row items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3"
              >
                <View className="min-w-0 flex-1">
                  <VemtapText variant="labelMd" numberOfLines={1}>
                    {copy.dataRequestReference(request.reference, request.status)}
                  </VemtapText>
                  <VemtapText variant="caption" tone="secondary" numberOfLines={2}>
                    {request.details ?? copy.dataRequestDetailsLabel}
                  </VemtapText>
                </View>
                <VemtapText variant="micro" tone="secondary">
                  {formatWhen(request.createdAt)}
                </VemtapText>
              </View>
            ))
          ) : (
            <VemtapText variant="caption" tone="secondary">
              {copy.dataRequestNoRows}
            </VemtapText>
          )}
        </View>
        <Button label={copy.close} variant="ghost" size="sm" onPress={onClose} />
      </ScrollView>
    </BottomSheet>
  );
}

export function DeleteAccountSheet({
  visible,
  onClose,
  onDeleted,
}: {
  visible: boolean;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const deleteAccount = useDeleteAccount();
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (deleteAccount.isPending) return;
    setError(null);
    deleteAccount.mutate(feedback.trim() ? { feedback: feedback.trim() } : {}, {
      onSuccess: () => {
        showToast(copy.deleteSuccess, 'success');
        onDeleted();
      },
      onError: cause => setError(apiMessage(cause, copy.deleteFailed)),
    });
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={() => {
        if (!deleteAccount.isPending) onClose();
      }}
      title={copy.deleteTitle}
      titleVariant="headingXl"
      titleClassName="text-heading-xl text-text"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-6 pb-8"
        keyboardShouldPersistTaps="handled"
      >
        <VemtapText variant="bodyMd" tone="secondary">
          {copy.deleteWarning}
        </VemtapText>
        <Input
          value={feedback}
          onChangeText={setFeedback}
          placeholder={copy.deleteReasonPlaceholder}
          maxLength={300}
        />
        {error ? (
          <VemtapText variant="labelSm" tone="error" accessibilityRole="alert">
            {error}
          </VemtapText>
        ) : null}
        <View className="flex-row justify-end gap-2">
          <Button
            label={copy.cancel}
            variant="ghost"
            size="sm"
            fullWidth={false}
            onPress={onClose}
          />
          <Button
            label={copy.deleteConfirmText}
            size="sm"
            fullWidth={false}
            loading={deleteAccount.isPending}
            disabled={deleteAccount.isPending}
            onPress={submit}
          />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

/** Shares an exported NDPR JSON data payload via the system share sheet. */
export async function shareExportedData(
  fileName: string,
  content: string,
): Promise<void> {
  await Share.share({
    title: fileName,
    message: content,
  });
}
