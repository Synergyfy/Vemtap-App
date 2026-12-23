import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { cssInterop } from 'nativewind';
import {
  CameraView,
  scanFromURLAsync,
  useCameraPermissions,
  type BarcodeScanningResult,
} from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { VemtapText } from '@components/ui/Text';
import { showToast } from '@components/shared/toast';
import { strings } from '@constants/strings';
import { colors } from '@theme/colors';

cssInterop(View, { className: 'style' });
cssInterop(Pressable, { className: 'style' });

const copy = strings.scanQr;

export interface QrScannerViewProps {
  /** Called once per detected QR value until `resetKey` changes or scanning resumes. */
  onScanned: (rawValue: string) => void;
  /** Incrementing or changing `resetKey` unlocks the scanner after handling a code. */
  resetKey?: number;
  /** Optional status hint shown under the frame. */
  hint?: string;
}

/**
 * Reusable live QR camera viewfinder with torch toggle and gallery-photo QR
 * fallback. Shared between customer `ScanScreen` and merchant `VoucherRedeemScreen`.
 */
export function QrScannerView({
  onScanned,
  resetKey = 0,
  hint = copy.scanningHint,
}: QrScannerViewProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const lockedRef = useRef(false);

  useEffect(() => {
    lockedRef.current = false;
  }, [resetKey]);

  const handleBarcode = useCallback(
    (result: BarcodeScanningResult) => {
      if (lockedRef.current) return;
      const raw = result.data?.trim();
      if (!raw) return;
      lockedRef.current = true;
      onScanned(raw);
    },
    [onScanned],
  );

  const pickImage = useCallback(async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const matches = await scanFromURLAsync(result.assets[0].uri, ['qr']);
      const value = matches[0]?.data?.trim();
      if (!value) {
        showToast(copy.noQrInPhoto, 'info');
        return;
      }
      onScanned(value);
    } catch {
      showToast(copy.photoFailed, 'error');
    }
  }, [onScanned]);

  const granted = permission?.granted === true;
  const canAskAgain = permission?.canAskAgain !== false;

  return (
    <View className="items-center gap-4">
      <View className="relative h-64 w-64 overflow-hidden rounded-3xl bg-surface-dark">
        {granted ? (
          <CameraView
            style={{ width: '100%', height: '100%' }}
            facing="back"
            enableTorch={torchOn}
            barcodeScannerSettings={{
              barcodeTypes: ['qr', 'code128', 'code39', 'ean13', 'ean8', 'upc_a'],
            }}
            onBarcodeScanned={handleBarcode}
          />
        ) : (
          <View className="flex-1 items-center justify-center gap-3 p-5">
            <Icon name="qrCodeScanner" size={44} color={colors.surface} />
            <VemtapText
              variant="labelMd"
              className="text-center font-sans-semibold text-surface"
            >
              {copy.permissionTitle}
            </VemtapText>
            <VemtapText variant="caption" className="text-center text-surface/80">
              {copy.permissionBody}
            </VemtapText>
          </View>
        )}
        <View
          pointerEvents="none"
          className="absolute inset-0 rounded-3xl border-2 border-surface/25"
        />
        <View
          pointerEvents="none"
          className="absolute left-0 top-0 h-10 w-10 rounded-tl-3xl border-l-4 border-t-4 border-primary"
        />
        <View
          pointerEvents="none"
          className="absolute right-0 top-0 h-10 w-10 rounded-tr-3xl border-r-4 border-t-4 border-primary"
        />
        <View
          pointerEvents="none"
          className="absolute bottom-0 left-0 h-10 w-10 rounded-bl-3xl border-b-4 border-l-4 border-primary"
        />
        <View
          pointerEvents="none"
          className="absolute bottom-0 right-0 h-10 w-10 rounded-br-3xl border-b-4 border-r-4 border-primary"
        />
        {granted ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.torchLabel}
            onPress={() => setTorchOn(value => !value)}
            className="absolute right-3 top-3 h-10 w-10 items-center justify-center rounded-full bg-surface-dark/70"
          >
            <Icon
              name={torchOn ? 'bolt' : 'lightbulb'}
              size={18}
              color={torchOn ? colors.warning : colors.surface}
            />
          </Pressable>
        ) : null}
      </View>

      <VemtapText
        variant="caption"
        tone="secondary"
        className="max-w-[280px] text-center"
      >
        {hint}
      </VemtapText>

      <View className="w-full max-w-[300px] gap-2">
        {!granted ? (
          <Button
            label={canAskAgain ? copy.allowCamera : copy.openSettings}
            size="sm"
            onPress={() => {
              if (canAskAgain) {
                void requestPermission();
              } else {
                void Linking.openSettings();
              }
            }}
            leftIcon={<Icon name="camera" size={18} color={colors.surface} />}
          />
        ) : null}
        <Button
          label={copy.chooseGallery}
          variant="secondary"
          size="sm"
          onPress={() => void pickImage()}
          leftIcon={<Icon name="photoLibrary" size={18} color={colors.primary} />}
        />
      </View>
    </View>
  );
}
