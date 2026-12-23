import React, { useState } from 'react';
import { Linking } from 'react-native';
import { AccountSettingsSecurityScreen } from '@features/accountHub/screens/AccountSettingsSecurityScreen';
import {
  ChangePasswordSheet,
  DataRequestsSheet,
  DeleteAccountSheet,
  LinkedDevicesSheet,
  TwoFactorSetupSheet,
  shareExportedData,
} from '@features/accountHub/components/AccountSecuritySheets';
import { showToast } from '@components/shared/toast';
import {
  useLinkedDevices,
  useRevokeLinkedDevice,
} from '@features/accountHub/hooks/useLinkedDevices';
import {
  useAccountPrivacy,
  useExportAccountData,
  useTwoFactorStatus,
  useUpdateAccountPrivacy,
  useUpdateNotificationPrefs,
} from '@features/accountHub/hooks/useAccountSecuritySettings';
import { signOutSession } from '@features/auth/endSession';
import { strings } from '@constants/strings';

const copy = strings.securitySheets;

export interface ConnectedAccountSettingsScreenProps {
  onBack?: () => void;
  onOpenLocationSelect?: () => void;
}

/**
 * Live container wiring `AccountSettingsSecurityScreen` to 2FA, password/PIN
 * change, linked devices, NDPR privacy controls/export, and account deletion.
 */
export function ConnectedAccountSettingsScreen({
  onBack,
  onOpenLocationSelect,
}: ConnectedAccountSettingsScreenProps) {
  const twoFactor = useTwoFactorStatus();
  const privacy = useAccountPrivacy();
  const devices = useLinkedDevices();
  const revokeDevice = useRevokeLinkedDevice();
  const updatePrivacy = useUpdateAccountPrivacy();
  const updateNotifPrefs = useUpdateNotificationPrefs();
  const exportData = useExportAccountData();

  const [twoFactorOpen, setTwoFactorOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [dataRequestsOpen, setDataRequestsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const activeDevices = (devices.data ?? []).filter(device => !device.revokedAt);

  const handleSignOutOthers = async () => {
    const others = activeDevices.filter(device => !device.isCurrent);
    await Promise.all(
      others.map(device => revokeDevice.mutateAsync(device.id).catch(() => undefined)),
    );
    showToast(copy.signedOutOthers, 'success');
  };

  const handleSignOutAll = async () => {
    await handleSignOutOthers();
    signOutSession();
  };

  const handleDownloadData = () => {
    exportData.mutate(undefined, {
      onSuccess: async result => {
        showToast(copy.dataExportReady, 'success');
        await shareExportedData(result.fileName, result.content).catch(() => undefined);
      },
      onError: () => showToast(copy.dataExportFailed, 'error'),
    });
  };

  const saveNotifPref = (patch: Record<string, boolean>) => {
    updateNotifPrefs.mutate(patch, {
      onSuccess: () => showToast(copy.prefsUpdated, 'success'),
      onError: () => showToast(copy.prefsFailed, 'error'),
    });
  };

  const savePrivacyPref = (
    patch: Partial<{
      marketing: boolean;
      deviceAlerts: boolean;
      analytics: boolean;
      restrictProcessing: boolean;
    }>,
  ) => {
    updatePrivacy.mutate(patch, {
      onSuccess: () => showToast(copy.prefsUpdated, 'success'),
      onError: () => showToast(copy.prefsFailed, 'error'),
    });
  };

  return (
    <>
      <AccountSettingsSecurityScreen
        onBack={onBack}
        twoFactorEnabled={twoFactor.data?.enabled === true}
        smsAlertsValue={privacy.data?.deviceAlerts ?? true}
        emailNoticesValue={privacy.data?.deviceAlerts ?? true}
        personalizedDealsValue={privacy.data?.marketing ?? true}
        restrictProcessingValue={privacy.data?.restrictProcessing ?? false}
        canManageBusiness={privacy.data?.canManageBusiness ?? false}
        onTwoFactor={() => setTwoFactorOpen(true)}
        onSecurityPin={() => setPasswordOpen(true)}
        onChangePassword={() => setPasswordOpen(true)}
        onManageDevices={() => setDevicesOpen(true)}
        onSecurityAudit={() => setDevicesOpen(true)}
        onLocationPrecision={() => {
          if (onOpenLocationSelect) onOpenLocationSelect();
          else {
            Linking.openSettings().catch(() => undefined);
          }
        }}
        onDownloadData={handleDownloadData}
        onDataRequests={() => setDataRequestsOpen(true)}
        onSmsAlertsChange={value => saveNotifPref({ smsSecurity: value })}
        onEmailNoticesChange={value => savePrivacyPref({ deviceAlerts: value })}
        onPersonalizedDealsChange={value => savePrivacyPref({ marketing: value })}
        onRestrictProcessingChange={value =>
          savePrivacyPref({ restrictProcessing: value })
        }
        onSignOutAll={() => {
          handleSignOutAll().catch(() => undefined);
        }}
        onDeleteAccount={() => setDeleteOpen(true)}
      />

      <TwoFactorSetupSheet
        visible={twoFactorOpen}
        onClose={() => setTwoFactorOpen(false)}
      />
      <ChangePasswordSheet
        visible={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
      <LinkedDevicesSheet
        visible={devicesOpen}
        devices={activeDevices}
        onClose={() => setDevicesOpen(false)}
        onRevoke={id => revokeDevice.mutate(id)}
        onSignOutOthers={() => {
          handleSignOutOthers().catch(() => undefined);
        }}
      />
      <DataRequestsSheet
        visible={dataRequestsOpen}
        onClose={() => setDataRequestsOpen(false)}
      />
      <DeleteAccountSheet
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          setDeleteOpen(false);
          signOutSession();
        }}
      />
    </>
  );
}
