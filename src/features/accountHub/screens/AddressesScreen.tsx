import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AccountHeader,
  PageScroll,
} from '@features/accountHub/components/AccountScreensPrimitives';
import { AddressEditorSheet } from '@features/accountHub/components/AddressEditorSheet';
import { EmptyState } from '@components/shared/EmptyState';
import { ErrorState } from '@components/shared/ErrorState';
import { LoadingState } from '@components/shared/LoadingState';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { VemtapText } from '@components/ui/Text';
import { showToast } from '@components/shared/toast';
import { strings } from '@constants/strings';
import {
  useAddresses,
  useCreateAddress,
  useDeleteAddress,
  useSetDefaultAddress,
  useUpdateAddress,
} from '@features/accountHub/hooks/useAddresses';
import type { AddressInput, SavedAddress } from '@api/addressesApi';
import { colors } from '@theme/colors';

const copy = strings.accountScreens.addresses;

function addressIcon(address: SavedAddress) {
  const label = address.label.toLowerCase();
  if (label === copy.labels.home.toLowerCase()) return 'home' as const;
  if (label === copy.labels.office.toLowerCase()) return 'briefcase' as const;
  return 'mapPin' as const;
}

export interface AddressesScreenProps {
  onBack?: () => void;
}

export function AddressesScreen({ onBack }: AddressesScreenProps) {
  const addresses = useAddresses();
  const createAddress = useCreateAddress();
  const updateAddress = useUpdateAddress();
  const setDefaultAddress = useSetDefaultAddress();
  const deleteAddress = useDeleteAddress();

  const [editing, setEditing] = useState<SavedAddress | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const busy = createAddress.isPending || updateAddress.isPending;

  const openCreate = () => {
    setEditing(null);
    setSheetOpen(true);
  };

  const openEdit = (address: SavedAddress) => {
    setEditing(address);
    setSheetOpen(true);
  };

  const closeEditor = () => {
    if (busy) return;
    setSheetOpen(false);
    setEditing(null);
  };

  const saveAddress = (input: AddressInput) => {
    if (editing) {
      updateAddress.mutate(
        { id: editing.id, input },
        {
          onSuccess: () => {
            showToast(copy.updated, 'success');
            setSheetOpen(false);
            setEditing(null);
          },
          onError: () => showToast(copy.updateFailed, 'error'),
        },
      );
      return;
    }
    createAddress.mutate(input, {
      onSuccess: () => {
        showToast(copy.saved, 'success');
        setSheetOpen(false);
      },
      onError: () => showToast(copy.saveFailed, 'error'),
    });
  };

  const makeDefault = (address: SavedAddress) => {
    setDefaultAddress.mutate(address.id, {
      onSuccess: () => showToast(copy.defaultChanged(address.label), 'success'),
      onError: () => showToast(copy.defaultFailed, 'error'),
    });
  };

  const confirmRemove = (address: SavedAddress) => {
    Alert.alert(copy.deleteTitle, copy.deleteBody(address.label), [
      { text: copy.cancel, style: 'cancel' },
      {
        text: copy.remove,
        style: 'destructive',
        onPress: () =>
          deleteAddress.mutate(address.id, {
            onSuccess: () => showToast(copy.removed, 'success'),
            onError: () => showToast(copy.removeFailed, 'error'),
          }),
      },
    ]);
  };

  const items = addresses.data ?? [];

  return (
    <SafeAreaView edges={[]} className="flex-1 bg-background">
      <AccountHeader title={copy.title} onBack={onBack} />
      {addresses.isLoading ? (
        <LoadingState label={copy.loading} className="flex-1" />
      ) : addresses.isError ? (
        <ErrorState
          title={copy.errorTitle}
          description={copy.errorBody}
          onRetry={() => addresses.refetch()}
        />
      ) : (
        <PageScroll>
          <VemtapText variant="bodyMd" tone="secondary">
            {copy.subtitle}
          </VemtapText>
          {items.length === 0 ? (
            <EmptyState
              icon="mapPin"
              title={copy.emptyTitle}
              description={copy.emptyBody}
              actionLabel={copy.add}
              onAction={openCreate}
            />
          ) : (
            <>
              {items.map(address => (
                <View
                  key={address.id}
                  className="gap-3 rounded-card bg-surface p-4 shadow-sm"
                >
                  <View className="flex-row items-start gap-3">
                    <View className="h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tint-blue">
                      <Icon
                        name={addressIcon(address)}
                        size={20}
                        color={colors.primary}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <View className="flex-row items-center gap-2">
                        <VemtapText
                          variant="labelMd"
                          className="shrink font-sans-semibold"
                          numberOfLines={1}
                        >
                          {address.label}
                        </VemtapText>
                        {address.isDefault ? (
                          <View className="shrink-0 rounded-full bg-badge-discount-bg px-2 py-0.5">
                            <VemtapText variant="micro" tone="success">
                              {copy.defaultBadge}
                            </VemtapText>
                          </View>
                        ) : null}
                      </View>
                      <VemtapText variant="bodyMd" tone="secondary">
                        {address.line}
                      </VemtapText>
                      {address.area ? (
                        <VemtapText variant="caption" tone="tertiary">
                          {address.area}
                        </VemtapText>
                      ) : null}
                      {address.notes ? (
                        <VemtapText variant="caption" tone="tertiary">
                          {address.notes}
                        </VemtapText>
                      ) : null}
                    </View>
                  </View>
                  <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
                    {!address.isDefault ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={copy.setDefaultA11y(address.label)}
                        onPress={() => makeDefault(address)}
                        className="rounded-field px-2 py-1.5 active:bg-surface-container"
                      >
                        <VemtapText variant="labelSm" tone="brand">
                          {copy.setDefault}
                        </VemtapText>
                      </Pressable>
                    ) : null}
                    <View className="flex-1" />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={copy.editA11y(address.label)}
                      onPress={() => openEdit(address)}
                      className="flex-row items-center gap-1 rounded-field px-2 py-1.5 active:bg-surface-container"
                    >
                      <Icon name="edit" size={16} color={colors.primary} />
                      <VemtapText variant="labelSm" tone="brand">
                        {copy.edit}
                      </VemtapText>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={copy.deleteA11y(address.label)}
                      onPress={() => confirmRemove(address)}
                      className="flex-row items-center gap-1 rounded-field px-2 py-1.5 active:bg-surface-container"
                    >
                      <Icon name="delete" size={16} color={colors.error} />
                      <VemtapText variant="labelSm" tone="error">
                        {copy.delete}
                      </VemtapText>
                    </Pressable>
                  </View>
                </View>
              ))}
              <Button
                label={copy.add}
                variant="secondary"
                onPress={openCreate}
                leftIcon={<Icon name="plus" size={18} color={colors.primary} />}
              />
            </>
          )}
        </PageScroll>
      )}
      <AddressEditorSheet
        visible={sheetOpen}
        initial={editing}
        busy={busy}
        onClose={closeEditor}
        onSave={saveAddress}
      />
    </SafeAreaView>
  );
}
