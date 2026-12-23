import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { cssInterop } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RegistrationHeader } from '@components/auth/RegistrationHeader';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { Input } from '@components/ui/Input';
import { VemtapText } from '@components/ui/Text';
import { strings } from '@constants/strings';
import { colors } from '@theme/colors';
import { useVerifyTwoFactorChallenge } from '@features/auth/hooks/useLogin';
import type { AuthStackParamList } from '@navigation/types';

cssInterop(View, { className: 'style' });
cssInterop(ScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});
cssInterop(SafeAreaView, { className: 'style' });
cssInterop(Pressable, { className: 'style' });

type Nav = NativeStackNavigationProp<AuthStackParamList, 'TwoFactorChallenge'>;
type Rt = RouteProp<AuthStackParamList, 'TwoFactorChallenge'>;

const copy = strings.twoFactorChallenge;

export function TwoFactorChallengeScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Rt>();
  const verify = useVerifyTwoFactorChallenge();

  const [recoveryMode, setRecoveryMode] = useState(false);
  const [code, setCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const submit = () => {
    if (verify.isPending) return;
    if (!recoveryMode && !/^\d{6}$/.test(code.trim())) {
      setValidationError(copy.codeRequired);
      return;
    }
    if (recoveryMode && recoveryCode.trim().length < 8) {
      setValidationError(copy.recoveryRequired);
      return;
    }
    setValidationError(null);
    verify.mutate({
      challengeToken: params.challengeToken,
      ...(recoveryMode ? { recoveryCode: recoveryCode.trim() } : { code: code.trim() }),
    });
  };

  const errorMessage =
    validationError ??
    (verify.isError ? (verify.error as Error).message || copy.failed : null);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <RegistrationHeader title={copy.title} onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerClassName="gap-5 px-screen pb-8 pt-6"
        keyboardShouldPersistTaps="handled"
      >
        <View className="items-center gap-3">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-surface-tint-blue">
            <Icon name="verifiedUser" size={28} color={colors.primary} />
          </View>
          <VemtapText variant="headingMd" className="text-center">
            {copy.title}
          </VemtapText>
          <VemtapText tone="secondary" className="text-center">
            {copy.subtitle}
          </VemtapText>
          {params.email ? (
            <VemtapText variant="caption" tone="tertiary" className="text-center">
              {copy.signingInAs(params.email)}
            </VemtapText>
          ) : null}
        </View>

        {errorMessage ? (
          <View
            accessibilityRole="alert"
            className="rounded-xl bg-error-container px-4 py-3"
          >
            <VemtapText variant="labelSm" tone="error">
              {errorMessage}
            </VemtapText>
          </View>
        ) : null}

        {recoveryMode ? (
          <Input
            label={copy.recoveryLabel}
            value={recoveryCode}
            onChangeText={setRecoveryCode}
            placeholder={copy.recoveryPlaceholder}
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel={copy.recoveryLabel}
          />
        ) : (
          <Input
            label={copy.codeLabel}
            value={code}
            onChangeText={value => setCode(value.replace(/\D/g, '').slice(0, 6))}
            placeholder={copy.codePlaceholder}
            keyboardType="number-pad"
            maxLength={6}
            accessibilityLabel={copy.codeLabel}
          />
        )}

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setRecoveryMode(value => !value);
            setValidationError(null);
          }}
          className="self-start py-1"
        >
          <VemtapText variant="labelSm" tone="brand" className="font-sans-semibold">
            {recoveryMode ? copy.useAuthenticator : copy.useRecovery}
          </VemtapText>
        </Pressable>

        <Button
          label={verify.isPending ? copy.submitting : copy.submit}
          loading={verify.isPending}
          disabled={verify.isPending}
          onPress={submit}
        />

        <VemtapText variant="caption" tone="tertiary" className="text-center">
          {params.expiresAt
            ? copy.expiresAt(
                new Date(params.expiresAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              )
            : copy.shortLived}
        </VemtapText>
      </ScrollView>
    </SafeAreaView>
  );
}
