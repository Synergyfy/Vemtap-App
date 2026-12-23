import React, { useCallback, useState } from 'react';
import { Clipboard, ScrollView, View } from 'react-native';
import { cssInterop } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RegistrationHeader } from '@components/auth/RegistrationHeader';
import { Button } from '@components/ui/Button';
import { Input } from '@components/ui/Input';
import { VemtapText } from '@components/ui/Text';
import { showToast } from '@components/shared/toast';
import { strings } from '@constants/strings';
import { setPendingReferralCode } from '@features/auth/referralCapture';
import { QrScannerView } from '@features/scan/components/QrScannerView';
import { parseVemtapQr, type ParsedVemtapQr } from '@features/scan/utils/qrLinkParser';

cssInterop(View, { className: 'style' });
cssInterop(ScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});
cssInterop(SafeAreaView, { className: 'style' });

const copy = strings.scanQr;

export interface ScanScreenProps {
  onBack?: () => void;
  onResolved: (target: Exclude<ParsedVemtapQr, { kind: 'unsupported' }>) => void;
}

/**
 * Customer QR scanner (`ScanScreen`): scans merchant, deal, product, branch,
 * gift, or referral QR codes via camera, gallery image, or pasted link/code.
 */
export function ScanScreen({ onBack, onResolved }: ScanScreenProps) {
  const [manualValue, setManualValue] = useState('');
  const [resetKey, setResetKey] = useState(0);

  const handleCode = useCallback(
    (raw: string) => {
      const parsed = parseVemtapQr(raw);
      if (parsed.kind === 'unsupported') {
        showToast(copy.notVemtapCode, 'info');
        setResetKey(value => value + 1);
        return;
      }
      if (parsed.kind === 'referral') {
        Clipboard.setString(parsed.code);
        setPendingReferralCode(parsed.code).catch(() => undefined);
        showToast(copy.referralCodeToast(parsed.code), 'success');
        onResolved(parsed);
        return;
      }
      showToast(copy.opening, 'success');
      onResolved(parsed);
    },
    [onResolved],
  );

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <RegistrationHeader title={copy.title} onBack={() => onBack?.()} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-6 px-6 pb-10 pt-4"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center gap-2">
          <VemtapText variant="headingSm" className="text-center font-sans-semibold">
            {copy.promptTitle}
          </VemtapText>
        </View>

        <QrScannerView onScanned={handleCode} resetKey={resetKey} />

        <View className="gap-3 rounded-card bg-surface p-4 shadow-sm">
          <Input
            label={copy.manualTitle}
            value={manualValue}
            onChangeText={setManualValue}
            placeholder={copy.manualPlaceholder}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel={copy.manualTitle}
          />
          <Button
            label={copy.manualOpen}
            size="sm"
            disabled={!manualValue.trim()}
            onPress={() => handleCode(manualValue)}
          />
        </View>

        <VemtapText variant="caption" tone="tertiary" className="text-center">
          {copy.privacyNote}
        </VemtapText>
      </ScrollView>
    </SafeAreaView>
  );
}
