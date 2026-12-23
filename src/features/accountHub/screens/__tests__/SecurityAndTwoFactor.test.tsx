import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TwoFactorChallengeScreen } from '@features/auth/screens/TwoFactorChallengeScreen';
import { ConnectedAccountSettingsScreen } from '@features/accountHub/screens/ConnectedAccountSettingsScreen';
import { TwoFactorChallengeError } from '@api/authApi';
import { strings } from '@constants/strings';
import { useVerifyTwoFactorChallenge } from '@features/auth/hooks/useLogin';
import {
  useAccountPrivacy,
  useDataRequests,
  useExportAccountData,
  useRequestRectification,
  useTwoFactorStatus,
  useUpdateAccountPrivacy,
  useUpdateNotificationPrefs,
} from '@features/accountHub/hooks/useAccountSecuritySettings';
import {
  useLinkedDevices,
  useRevokeLinkedDevice,
} from '@features/accountHub/hooks/useLinkedDevices';

const mockGoBack = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ goBack: mockGoBack, navigate: jest.fn() }),
  useRoute: () => ({
    params: {
      challengeToken: 'tok-2fa-1',
      email: 'ada@vemtap.com',
      expiresAt: '2026-12-17T12:00:00.000Z',
    },
  }),
}));

jest.mock('@features/auth/hooks/useLogin', () => ({
  useLogin: jest.fn(),
  useVerifyTwoFactorChallenge: jest.fn(),
}));

jest.mock('@features/accountHub/hooks/useAccountSecuritySettings', () => ({
  securityKeys: {
    twoFactor: ['account', 'two-factor'],
    privacy: ['account', 'privacy'],
    dataRequests: ['account', 'privacy', 'requests'],
  },
  useTwoFactorStatus: jest.fn(),
  useSetupTwoFactor: jest.fn(() => ({ mutateAsync: jest.fn(), isPending: false })),
  useConfirmTwoFactor: jest.fn(() => ({ mutateAsync: jest.fn(), isPending: false })),
  useReplaceTwoFactor: jest.fn(() => ({ mutateAsync: jest.fn(), isPending: false })),
  useDisableTwoFactor: jest.fn(() => ({ mutateAsync: jest.fn(), isPending: false })),
  useRegenerateRecoveryCodes: jest.fn(() => ({
    mutateAsync: jest.fn(),
    isPending: false,
  })),
  useChangePassword: jest.fn(() => ({ mutate: jest.fn(), isPending: false })),
  useAccountPrivacy: jest.fn(),
  useUpdateAccountPrivacy: jest.fn(),
  useUpdateNotificationPrefs: jest.fn(),
  useExportAccountData: jest.fn(),
  useDataRequests: jest.fn(),
  useRequestRectification: jest.fn(() => ({ mutate: jest.fn(), isPending: false })),
  useDeleteAccount: jest.fn(() => ({ mutate: jest.fn(), isPending: false })),
}));

jest.mock('@features/accountHub/hooks/useLinkedDevices', () => ({
  linkedDeviceKeys: { all: ['me', 'linked-devices'] },
  useLinkedDevices: jest.fn(),
  useRevokeLinkedDevice: jest.fn(),
}));

jest.mock('react-native-qrcode-svg', () => {
  const { View } = jest.requireActual('react-native');
  const MockQRCode = ({ value }: { value?: string }) => (
    <View testID="2fa-qr" accessibilityLabel={value} />
  );
  MockQRCode.displayName = 'MockQRCode';
  return MockQRCode;
});

const mockVerify = useVerifyTwoFactorChallenge as jest.Mock;
const mockTwoFactorStatus = useTwoFactorStatus as jest.Mock;
const mockPrivacy = useAccountPrivacy as jest.Mock;
const mockUpdatePrivacy = useUpdateAccountPrivacy as jest.Mock;
const mockUpdateNotif = useUpdateNotificationPrefs as jest.Mock;
const mockExport = useExportAccountData as jest.Mock;
const mockDataRequests = useDataRequests as jest.Mock;
const mockRequestRectification = useRequestRectification as jest.Mock;
const mockDevices = useLinkedDevices as jest.Mock;
const mockRevoke = useRevokeLinkedDevice as jest.Mock;

describe('Phase 2B: TwoFactorChallengeScreen and ConnectedAccountSettingsScreen', () => {
  beforeEach(() => {
    mockTwoFactorStatus.mockReturnValue({
      data: {
        enabled: true,
        required: false,
        recoveryCodesRemaining: 5,
        enabledAt: null,
        recoveryCodesUpdatedAt: null,
        pendingSetup: false,
      },
      isLoading: false,
    });
    mockPrivacy.mockReturnValue({
      data: {
        restrictProcessing: false,
        analytics: true,
        marketing: true,
        deviceAlerts: true,
        canManageBusiness: false,
      },
    });
    mockUpdatePrivacy.mockReturnValue({ mutate: jest.fn(), isPending: false });
    mockUpdateNotif.mockReturnValue({ mutate: jest.fn(), isPending: false });
    mockExport.mockReturnValue({ mutate: jest.fn(), isPending: false });
    mockDataRequests.mockReturnValue({
      data: { data: [], total: 0 },
      isLoading: false,
      refetch: jest.fn(),
    });
    mockRequestRectification.mockReturnValue({ mutate: jest.fn(), isPending: false });
    mockDevices.mockReturnValue({
      data: [
        {
          id: 'dev-1',
          deviceName: 'Pixel 8',
          platform: 'android',
          lastActiveAt: null,
          revokedAt: null,
          createdAt: null,
          isCurrent: true,
        },
      ],
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    mockRevoke.mockReturnValue({
      mutate: jest.fn(),
      mutateAsync: jest.fn(),
      isPending: false,
    });
  });

  it('constructs TwoFactorChallengeError cleanly', () => {
    const err = new TwoFactorChallengeError(
      'tok-1',
      'ada@vemtap.com',
      null,
      '2FA needed',
    );
    expect(err.challengeToken).toBe('tok-1');
    expect(err.email).toBe('ada@vemtap.com');
    expect(err.message).toBe('2FA needed');
  });

  it('submits 6-digit authenticator or recovery code on TwoFactorChallengeScreen', async () => {
    const mutate = jest.fn();
    mockVerify.mockReturnValue({ mutate, isPending: false, isError: false, error: null });
    const copy = strings.twoFactorChallenge;
    const view = await render(<TwoFactorChallengeScreen />);

    await fireEvent.changeText(view.getByLabelText(copy.codeLabel), '123456');
    await fireEvent.press(view.getByText(copy.submit));
    expect(mutate).toHaveBeenCalledWith({
      challengeToken: 'tok-2fa-1',
      code: '123456',
    });

    await fireEvent.press(view.getByText(copy.useRecovery));
    await fireEvent.changeText(
      view.getByLabelText(copy.recoveryLabel),
      'ABCD-EFGH-1234-5678',
    );
    await fireEvent.press(view.getByText(copy.submit));
    expect(mutate).toHaveBeenCalledWith({
      challengeToken: 'tok-2fa-1',
      recoveryCode: 'ABCD-EFGH-1234-5678',
    });
  });

  it('wires 2FA sheet, privacy toggles, and data export on ConnectedAccountSettingsScreen', async () => {
    const exportMutate = jest.fn();
    const privacyMutate = jest.fn();
    mockExport.mockReturnValue({ mutate: exportMutate, isPending: false });
    mockUpdatePrivacy.mockReturnValue({ mutate: privacyMutate, isPending: false });

    const view = await render(<ConnectedAccountSettingsScreen />);
    const secCopy = strings.accountSettingsSecurity;

    expect(view.getByText(secCopy.twoFactor)).toBeTruthy();
    expect(view.getByText(secCopy.twoFactorEnabled)).toBeTruthy();

    await fireEvent.press(view.getByText(secCopy.download));
    expect(exportMutate).toHaveBeenCalled();

    await fireEvent(view.getByLabelText(secCopy.personalized), 'valueChange', false);
    expect(privacyMutate).toHaveBeenCalledWith({ marketing: false }, expect.any(Object));

    await fireEvent.press(view.getByText(secCopy.twoFactor));
    expect(view.getByText(strings.securitySheets.replace2fa)).toBeTruthy();
  });
});
