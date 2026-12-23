import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Share,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  storeOrderingApi,
  type StoreOrder,
  type StoreOrderingSettings,
  type StoreOrderStatus,
  type StoreQr,
} from '@api/storeOrderingApi';
import { ApiError } from '@api/ApiError';
import { Button } from '@components/ui/Button';
import { VemtapText } from '@components/ui/Text';
import { strings } from '@constants/strings';
import { colors } from '@theme/colors';
import {
  BusinessScreenLayout,
  BusinessStatusPill,
} from '@features/business/components/BusinessPrimitives';
import {
  BusinessAnalyticsNav,
  BusinessMetricGrid,
} from '@features/business/components/BusinessAnalyticsPrimitives';
import { BusinessPanel } from '@features/business/components/BusinessOpsPrimitives';
import { useActiveBranch } from '@features/business/hooks/useActiveBranch';
import { useTeamMembers } from '@features/business/hooks/useTeam';
import { useBusinessNavigation } from '@navigation/useBusinessNavigation';

const copy = strings.storeOrdering;

type Tab = 'dashboard' | 'qr' | 'settings';

function formatMoney(value: number) {
  return `₦${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function statusLabel(status: StoreOrderStatus) {
  return copy.statuses[status] ?? status;
}

export function StoreOrderingScreen() {
  const navigation = useBusinessNavigation();
  const queryClient = useQueryClient();
  const { activeBranchId, branches, setActiveBranch } = useActiveBranch();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [status, setStatus] = useState<StoreOrderStatus | undefined>();
  const [selectedOrder, setSelectedOrder] = useState<StoreOrder | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<StoreOrderingSettings | null>(null);
  const [qrName, setQrName] = useState('');
  const [qrBranchId, setQrBranchId] = useState('');
  const [qrType, setQrType] = useState<'store' | 'section' | 'table' | 'product'>(
    'table',
  );

  const summary = useQuery({
    queryKey: ['store-ordering', 'summary', activeBranchId],
    queryFn: () => storeOrderingApi.summary(activeBranchId ?? undefined),
  });
  const orders = useQuery({
    queryKey: ['store-ordering', 'orders', activeBranchId, status],
    queryFn: () =>
      storeOrderingApi.listOrders({
        ...(activeBranchId ? { branchId: activeBranchId } : {}),
        ...(status ? { status } : {}),
        limit: 100,
      }),
  });
  const qrCodes = useQuery({
    queryKey: ['store-ordering', 'qr-codes'],
    queryFn: () => storeOrderingApi.qrCodes(),
  });
  const settings = useQuery({
    queryKey: ['store-ordering', 'settings'],
    queryFn: () => storeOrderingApi.settings(),
  });
  const team = useTeamMembers({ allBranches: true });

  useEffect(() => {
    if (settings.data && !draft) setDraft(settings.data);
  }, [draft, settings.data]);
  useEffect(() => {
    if (!qrBranchId && activeBranchId) setQrBranchId(activeBranchId);
  }, [activeBranchId, qrBranchId]);

  const invalidate = () => {
    queryClient
      .invalidateQueries({ queryKey: ['store-ordering'] })
      .catch(() => undefined);
  };

  const updateStatus = useMutation({
    mutationFn: ({
      id,
      next,
      note,
    }: {
      id: string;
      next: StoreOrderStatus;
      note?: string;
    }) => storeOrderingApi.updateStatus(id, next, note),
    onSuccess: () => {
      invalidate();
      setNotice(copy.orderUpdated);
    },
  });
  const assign = useMutation({
    mutationFn: ({ id, staffUserId }: { id: string; staffUserId: string }) =>
      storeOrderingApi.assign(id, staffUserId),
    onSuccess: () => {
      invalidate();
      setNotice(copy.assigned);
    },
  });
  const recordPayment = useMutation({
    mutationFn: (id: string) =>
      storeOrderingApi.recordPayment(id, { method: 'cash', markCompleted: false }),
    onSuccess: () => {
      invalidate();
      setNotice(copy.paymentRecorded);
    },
  });
  const collect = useMutation({
    mutationFn: (id: string) => storeOrderingApi.collect(id),
    onSuccess: () => {
      invalidate();
      setNotice(copy.orderCompleted);
    },
  });
  const saveSettings = useMutation({
    mutationFn: (value: StoreOrderingSettings) => storeOrderingApi.updateSettings(value),
    onSuccess: value => {
      setDraft(value);
      invalidate();
      setNotice(copy.settingsSaved);
    },
  });
  const createQr = useMutation({
    mutationFn: () =>
      storeOrderingApi.createQr({
        branchId: qrBranchId,
        name: qrName.trim(),
        type: qrType,
      }),
    onSuccess: () => {
      setQrName('');
      invalidate();
      setNotice(copy.qrCreated);
    },
  });
  const updateQr = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      storeOrderingApi.updateQr(id, { isActive }),
    onSuccess: () => {
      invalidate();
      setNotice(copy.qrUpdated);
    },
  });

  const tabs = [
    { key: 'dashboard', label: copy.dashboardTab, icon: 'insights' as const },
    { key: 'qr', label: copy.qrTab, icon: 'qrCodeScanner' as const },
    { key: 'settings', label: copy.settingsTab, icon: 'tune' as const },
  ];
  const list = orders.data?.data ?? [];
  const activeBranchName =
    branches.find(branch => branch.id === activeBranchId)?.name ??
    copy.activeBranchFallback;

  const nextStatus = (order: StoreOrder): StoreOrderStatus | null => {
    if (order.status === 'new') return 'accepted';
    if (order.status === 'accepted') return 'preparing';
    if (order.status === 'preparing') return 'ready';
    if (order.status === 'ready') return 'awaiting-payment';
    if (order.status === 'awaiting-payment') return 'paid';
    return null;
  };

  const mutationError =
    updateStatus.error ||
    assign.error ||
    recordPayment.error ||
    collect.error ||
    saveSettings.error ||
    createQr.error ||
    updateQr.error;

  return (
    <BusinessScreenLayout
      header={{
        title: copy.headerTitle,
        subtitle: activeBranchName,
        onBack: navigation.goBack,
        titleVariant: 'headingSm',
        centerTitle: false,
      }}
      contentContainerClassName="pb-8"
    >
      <BusinessAnalyticsNav
        tabs={tabs}
        value={tab}
        onChange={value => setTab(value as Tab)}
        activeMarker="icon"
        className="-mx-6"
      />

      {branches.length > 1 ? (
        <View className="mt-3 flex-row flex-wrap gap-2">
          {branches.map(branch => (
            <Pressable
              key={branch.id}
              accessibilityRole="button"
              accessibilityState={{ selected: branch.id === activeBranchId }}
              onPress={() => setActiveBranch(branch.id)}
              className={`rounded-full px-3 py-2 ${
                branch.id === activeBranchId ? 'bg-primary' : 'bg-surface-container'
              }`}
            >
              <VemtapText
                variant="caption"
                className={
                  branch.id === activeBranchId
                    ? 'font-sans-semibold text-surface'
                    : 'text-text-secondary'
                }
              >
                {branch.name}
              </VemtapText>
            </Pressable>
          ))}
        </View>
      ) : null}

      {mutationError ? (
        <View className="mt-3 rounded-field border border-error bg-error-container p-3">
          <VemtapText variant="caption" className="text-error">
            {mutationError instanceof ApiError
              ? mutationError.message
              : copy.requestFailed}
          </VemtapText>
        </View>
      ) : null}
      {notice ? (
        <View className="mt-3 rounded-field border border-border-active bg-surface-tint p-3">
          <VemtapText variant="caption" className="text-primary">
            {notice}
          </VemtapText>
        </View>
      ) : null}

      {tab === 'dashboard' ? (
        <View className="mt-3 gap-3">
          {summary.isPending ? (
            <View className="items-center py-6">
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : summary.isError ? (
            <View className="rounded-card border border-error bg-surface p-4">
              <VemtapText variant="caption" className="text-error">
                {copy.loadFailed}
              </VemtapText>
            </View>
          ) : summary.data ? (
            <BusinessPanel title={copy.summaryTitle} icon="storefront">
              <BusinessMetricGrid
                columns={2}
                variant="bare"
                cells={[
                  {
                    label: copy.newOrders,
                    value: String(summary.data.newOrders),
                    icon: 'bolt',
                  },
                  {
                    label: copy.preparing,
                    value: String(summary.data.preparing),
                    icon: 'sync',
                  },
                  {
                    label: copy.readyForPickup,
                    value: String(summary.data.readyForPickup),
                    icon: 'checkCircle',
                  },
                  {
                    label: copy.awaitingCollection,
                    value: String(summary.data.awaitingCollection),
                    icon: 'payments',
                  },
                  {
                    label: copy.completedToday,
                    value: String(summary.data.completedToday),
                    icon: 'taskAlt',
                  },
                  {
                    label: copy.revenueToday,
                    value: formatMoney(summary.data.totalRevenueToday),
                    icon: 'accountCash',
                  },
                ]}
              />
            </BusinessPanel>
          ) : null}

          <View className="flex-row flex-wrap gap-2">
            {[undefined, 'new', 'preparing', 'ready', 'completed'].map(value => (
              <Pressable
                key={value ?? 'all'}
                accessibilityRole="button"
                accessibilityState={{ selected: status === value }}
                onPress={() =>
                  setStatus(
                    value === 'preparing'
                      ? 'preparing'
                      : (value as StoreOrderStatus | undefined),
                  )
                }
                className={`rounded-full px-3 py-2 ${
                  status === value ? 'bg-primary' : 'bg-surface-container'
                }`}
              >
                <VemtapText
                  variant="caption"
                  className={
                    status === value
                      ? 'font-sans-semibold text-surface'
                      : 'text-text-secondary'
                  }
                >
                  {value ? statusLabel(value as StoreOrderStatus) : copy.allOrders}
                </VemtapText>
              </Pressable>
            ))}
          </View>

          {orders.isPending ? (
            <View className="items-center py-6">
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : list.length === 0 ? (
            <BusinessPanel title={copy.noOrdersTitle} icon="receipt">
              <VemtapText variant="caption" tone="secondary">
                {copy.noOrdersBody}
              </VemtapText>
            </BusinessPanel>
          ) : (
            list.map(order => (
              <Pressable
                key={order.id}
                accessibilityRole="button"
                onPress={() =>
                  setSelectedOrder(selectedOrder?.id === order.id ? null : order)
                }
                className="gap-2 rounded-card bg-surface p-4 shadow-sm"
              >
                <View className="flex-row items-start justify-between gap-2">
                  <View className="min-w-0 flex-1 gap-0.5">
                    <VemtapText variant="labelMd" className="font-sans-semibold">
                      {order.orderRef}
                    </VemtapText>
                    <VemtapText variant="caption" tone="secondary">
                      {order.customerName}
                    </VemtapText>
                  </View>
                  <BusinessStatusPill label={statusLabel(order.status)} tone="brand" />
                </View>
                <VemtapText variant="caption" tone="secondary">
                  {order.items.map(item => `${item.qty} × ${item.name}`).join(', ')}
                </VemtapText>
                <View className="flex-row items-center justify-between">
                  <VemtapText variant="caption" tone="tertiary">
                    {order.placementDetails || order.branchName}
                  </VemtapText>
                  <VemtapText variant="labelSm" className="font-sans-bold">
                    {formatMoney(order.confirmedTotal)}
                  </VemtapText>
                </View>
                {selectedOrder?.id === order.id ? (
                  <View className="mt-1 gap-2 border-t border-border pt-3">
                    {team.data?.length ? (
                      <View className="flex-row flex-wrap gap-2">
                        {team.data.map(member => (
                          <Pressable
                            key={member.id}
                            accessibilityRole="button"
                            onPress={() =>
                              assign.mutate({
                                id: order.id,
                                staffUserId: member.id,
                              })
                            }
                            className="rounded-full bg-surface-container px-3 py-2"
                          >
                            <VemtapText variant="caption">
                              {member.firstName || member.email}
                            </VemtapText>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                    {nextStatus(order) ? (
                      <Button
                        label={copy.nextAction(order.status)}
                        loading={updateStatus.isPending}
                        onPress={() =>
                          updateStatus.mutate({
                            id: order.id,
                            next: nextStatus(order)!,
                          })
                        }
                      />
                    ) : null}
                    {order.status === 'ready' || order.status === 'awaiting-payment' ? (
                      <Button
                        label={copy.recordCashPayment}
                        variant="secondary"
                        loading={recordPayment.isPending}
                        onPress={() => recordPayment.mutate(order.id)}
                      />
                    ) : null}
                    {order.status === 'ready' ||
                    order.status === 'awaiting-payment' ||
                    order.status === 'paid' ? (
                      <Button
                        label={copy.collectOrder}
                        variant="outline"
                        loading={collect.isPending}
                        onPress={() => collect.mutate(order.id)}
                      />
                    ) : null}
                  </View>
                ) : null}
              </Pressable>
            ))
          )}
        </View>
      ) : null}

      {tab === 'qr' ? (
        <View className="mt-3 gap-3">
          <BusinessPanel title={copy.createQrTitle} icon="qrCodeScanner">
            <VemtapText variant="caption" tone="secondary">
              {copy.createQrBody}
            </VemtapText>
            <TextInput
              accessibilityLabel={copy.qrName}
              value={qrName}
              onChangeText={setQrName}
              placeholder={copy.qrNamePlaceholder}
              className="min-h-12 rounded-field border border-border bg-surface px-3"
            />
            <View className="flex-row flex-wrap gap-2">
              {branches.map(branch => (
                <Pressable
                  key={branch.id}
                  accessibilityRole="button"
                  onPress={() => setQrBranchId(branch.id)}
                  className={`rounded-full px-3 py-2 ${
                    qrBranchId === branch.id ? 'bg-primary' : 'bg-surface-container'
                  }`}
                >
                  <VemtapText
                    variant="caption"
                    className={
                      qrBranchId === branch.id
                        ? 'font-sans-semibold text-surface'
                        : 'text-text-secondary'
                    }
                  >
                    {branch.name}
                  </VemtapText>
                </Pressable>
              ))}
            </View>
            <View className="flex-row flex-wrap gap-2">
              {(['store', 'section', 'table', 'product'] as const).map(type => (
                <Pressable
                  key={type}
                  accessibilityRole="button"
                  onPress={() => setQrType(type)}
                  className={`rounded-full px-3 py-2 ${
                    qrType === type ? 'bg-primary' : 'bg-surface-container'
                  }`}
                >
                  <VemtapText
                    variant="caption"
                    className={
                      qrType === type
                        ? 'font-sans-semibold text-surface'
                        : 'text-text-secondary'
                    }
                  >
                    {copy.qrTypes[type]}
                  </VemtapText>
                </Pressable>
              ))}
            </View>
            <Button
              label={copy.createQr}
              loading={createQr.isPending}
              disabled={!qrName.trim() || !qrBranchId}
              onPress={() => createQr.mutate()}
            />
          </BusinessPanel>

          {qrCodes.isPending ? (
            <View className="items-center py-6">
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : (
            (qrCodes.data ?? []).map(qr => (
              <StoreQrCard
                key={qr.id}
                qr={qr}
                onToggle={() => updateQr.mutate({ id: qr.id, isActive: !qr.active })}
              />
            ))
          )}
        </View>
      ) : null}

      {tab === 'settings' && draft ? (
        <View className="mt-3 gap-3">
          <BusinessPanel title={copy.settingsTitle} icon="tune">
            <SettingToggle
              label={copy.storeOrderingEnabled}
              value={draft.enabled}
              onChange={enabled => setDraft({ ...draft, enabled })}
            />
            <SettingToggle
              label={copy.usePosForCompletion}
              value={draft.usePosForCompletion}
              onChange={usePosForCompletion =>
                setDraft({ ...draft, usePosForCompletion })
              }
            />
            <SettingToggle
              label={copy.guestOrdering}
              value={draft.guestOrderingAllowed}
              onChange={guestOrderingAllowed =>
                setDraft({ ...draft, guestOrderingAllowed })
              }
            />
            <SettingToggle
              label={copy.allowSubstitutions}
              value={draft.allowSubstitutions}
              onChange={allowSubstitutions => setDraft({ ...draft, allowSubstitutions })}
            />
            <View className="gap-1">
              <VemtapText variant="labelSm" className="font-sans-semibold">
                {copy.prepMinutes}
              </VemtapText>
              <TextInput
                accessibilityLabel={copy.prepMinutes}
                value={String(draft.defaultPrepMinutes)}
                onChangeText={value =>
                  setDraft({
                    ...draft,
                    defaultPrepMinutes: Math.max(1, Math.min(240, Number(value) || 1)),
                  })
                }
                keyboardType="number-pad"
                className="min-h-12 rounded-field border border-border bg-surface px-3"
              />
            </View>
            <View className="gap-1">
              <VemtapText variant="labelSm" className="font-sans-semibold">
                {copy.pickupInstructions}
              </VemtapText>
              <TextInput
                accessibilityLabel={copy.pickupInstructions}
                value={draft.pickupInstructions}
                onChangeText={pickupInstructions =>
                  setDraft({ ...draft, pickupInstructions })
                }
                multiline
                className="min-h-24 rounded-field border border-border bg-surface px-3 py-3"
              />
            </View>
            {branches.length ? (
              <View className="gap-2">
                <VemtapText variant="labelSm" className="font-sans-semibold">
                  {copy.activeBranches}
                </VemtapText>
                {branches.map(branch => (
                  <SettingToggle
                    key={branch.id}
                    label={branch.name}
                    value={draft.activeBranches[branch.id] !== false}
                    onChange={enabled =>
                      setDraft({
                        ...draft,
                        activeBranches: {
                          ...draft.activeBranches,
                          [branch.id]: enabled,
                        },
                      })
                    }
                  />
                ))}
              </View>
            ) : null}
            <VemtapText variant="labelSm" className="font-sans-semibold">
              {copy.paymentMethods}
            </VemtapText>
            {draft.paymentMethods.map(method => (
              <SettingToggle
                key={method.id}
                label={method.label}
                value={method.enabled}
                onChange={enabled =>
                  setDraft({
                    ...draft,
                    paymentMethods: draft.paymentMethods.map(item =>
                      item.id === method.id ? { ...item, enabled } : item,
                    ),
                  })
                }
              />
            ))}
            <Button
              label={copy.saveSettings}
              loading={saveSettings.isPending}
              onPress={() => saveSettings.mutate(draft)}
            />
          </BusinessPanel>
        </View>
      ) : null}
    </BusinessScreenLayout>
  );
}

function SettingToggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View className="flex-row items-center justify-between gap-3 rounded-field bg-surface-subtle p-3">
      <VemtapText variant="caption" className="min-w-0 flex-1">
        {label}
      </VemtapText>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.surfaceContainerHigh, true: colors.primary }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

function StoreQrCard({ qr, onToggle }: { qr: StoreQr; onToggle: () => void }) {
  return (
    <View className="gap-2 rounded-card bg-surface p-4 shadow-sm">
      <View className="flex-row items-start justify-between gap-2">
        <View className="min-w-0 flex-1">
          <VemtapText variant="labelMd" className="font-sans-semibold">
            {qr.name}
          </VemtapText>
          <VemtapText variant="caption" tone="secondary" numberOfLines={1}>
            {qr.branchName} · {qr.code}
          </VemtapText>
        </View>
        <BusinessStatusPill
          label={qr.active ? copy.qrActive : copy.qrPaused}
          tone={qr.active ? 'success' : 'neutral'}
        />
      </View>
      <View className="flex-row flex-wrap gap-2">
        <VemtapText variant="caption" tone="tertiary">
          {copy.qrScans(qr.scansCount)}
        </VemtapText>
        <VemtapText variant="caption" tone="tertiary">
          {copy.qrOrders(qr.ordersCount)}
        </VemtapText>
        <VemtapText variant="caption" tone="tertiary">
          {copy.qrRevenue(formatMoney(qr.revenueGenerated))}
        </VemtapText>
      </View>
      <View className="flex-row gap-2">
        <Button
          label={copy.shareQr}
          variant="secondary"
          size="sm"
          fullWidth={false}
          onPress={() => Share.share({ title: qr.name, message: qr.destinationUrl })}
        />
        <Button
          label={qr.active ? copy.pauseQr : copy.resumeQr}
          variant="outline"
          size="sm"
          fullWidth={false}
          onPress={onToggle}
        />
      </View>
    </View>
  );
}
