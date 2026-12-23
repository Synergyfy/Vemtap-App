import React, { useMemo, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import QRCode from 'react-native-qrcode-svg';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { ApiError } from '@api/ApiError';
import {
  businessClustersApi,
  clusterKinds,
  type BusinessClusterKind,
  type BusinessClusterMember,
} from '@api/businessClustersApi';
import { BottomSheet } from '@components/shared/BottomSheet';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { Input } from '@components/ui/Input';
import { VemtapText } from '@components/ui/Text';
import { strings } from '@constants/strings';
import { BusinessPanel } from '@features/business/components/BusinessOpsPrimitives';
import {
  BusinessActionDock,
  BusinessSelectionChip,
  BusinessScreenLayout,
  BusinessStatusPill,
} from '@features/business/components/BusinessPrimitives';
import { useActiveBranch } from '@features/business/hooks/useActiveBranch';
import { useMyBusiness } from '@features/business/hooks/useBusinessDashboardData';
import { uploadBusinessImage } from '@features/business/utils/uploadBusinessMedia';
import { colors } from '@theme/colors';
import { formatPoints } from '@utils/formatters';

const copy = strings.businessClusters;
const CLUSTER_QUERY_KEY = ['business-cluster'] as const;
const MEMBERS_PAGE_SIZE = 50;

type ClusterSection = 'overview' | 'members' | 'qr';

function isClusterKind(value: string): value is BusinessClusterKind {
  return clusterKinds.some(kind => kind === value);
}

function readableError(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.message) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function clusterKindLabel(kind: string): string {
  return isClusterKind(kind) ? copy.kindLabels[kind] : kind;
}

function MemberRow({ member }: { member: BusinessClusterMember }) {
  const initials = member.businessName.trim().slice(0, 1).toUpperCase() || '•';
  return (
    <View className="flex-row items-center gap-3 rounded-card bg-surface p-3">
      {member.logoUrl ? (
        <Image
          source={{ uri: member.logoUrl }}
          accessibilityLabel={`${member.businessName} logo`}
          className="h-11 w-11 rounded-full bg-surface-container"
        />
      ) : (
        <View className="h-11 w-11 items-center justify-center rounded-full bg-primary-container">
          <VemtapText variant="labelMd" className="font-sans-semibold text-primary">
            {initials}
          </VemtapText>
        </View>
      )}
      <View className="min-w-0 flex-1 gap-0.5">
        <View className="flex-row items-center gap-1">
          <VemtapText
            variant="labelSm"
            className="min-w-0 flex-1 font-sans-semibold"
            numberOfLines={1}
          >
            {member.businessName}
          </VemtapText>
          {member.isVerified ? (
            <Icon name="verified" size={15} color={colors.primary} />
          ) : null}
        </View>
        <VemtapText variant="caption" tone="tertiary" numberOfLines={1}>
          {[member.branchName, member.category].filter(Boolean).join(' · ') ||
            copy.memberFallback}
        </VemtapText>
      </View>
      <View className="items-end gap-1">
        <VemtapText variant="caption" tone="secondary">
          {copy.memberDeals(member.dealsCount ?? 0)}
        </VemtapText>
        <BusinessStatusPill
          label={member.status === 'suspended' ? copy.suspended : copy.active}
          tone={member.status === 'suspended' ? 'warning' : 'success'}
        />
      </View>
    </View>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[45%] flex-1 gap-1 rounded-card bg-surface p-3">
      <VemtapText variant="headingSm" className="font-sans-bold text-primary">
        {value}
      </VemtapText>
      <VemtapText variant="caption" tone="tertiary" numberOfLines={2}>
        {label}
      </VemtapText>
    </View>
  );
}

function ClusterForm({
  isCreate,
  formError,
  name,
  onChangeName,
  kind,
  onChangeKind,
  radius,
  onChangeRadius,
  description,
  onChangeDescription,
  bannerUrl,
  onPickBanner,
  onClearBanner,
  isUploading,
  agreed,
  onToggleAgreed,
  onSubmit,
  isSaving,
}: {
  isCreate: boolean;
  formError: string | null;
  name: string;
  onChangeName: (value: string) => void;
  kind: BusinessClusterKind;
  onChangeKind: (value: BusinessClusterKind) => void;
  radius: string;
  onChangeRadius: (value: string) => void;
  description: string;
  onChangeDescription: (value: string) => void;
  bannerUrl: string | null;
  onPickBanner: () => void;
  onClearBanner: () => void;
  isUploading: boolean;
  agreed: boolean;
  onToggleAgreed: () => void;
  onSubmit: () => void;
  isSaving: boolean;
}) {
  return (
    <View className="gap-4 px-6 pb-6">
      {formError ? (
        <VemtapText variant="caption" className="text-error" accessibilityRole="alert">
          {formError}
        </VemtapText>
      ) : null}
      <Input
        label={copy.clusterName}
        value={name}
        onChangeText={onChangeName}
        maxLength={120}
        placeholder={copy.clusterNamePlaceholder}
      />
      <View className="gap-2">
        <VemtapText variant="labelMd" tone="secondary">
          {copy.clusterType}
        </VemtapText>
        <View className="flex-row flex-wrap gap-2">
          {clusterKinds.map(value => (
            <BusinessSelectionChip
              key={value}
              label={clusterKindLabel(value)}
              selected={kind === value}
              onPress={() => onChangeKind(value)}
            />
          ))}
        </View>
      </View>
      <Input
        label={copy.radiusLabel}
        value={radius}
        onChangeText={onChangeRadius}
        keyboardType="number-pad"
        placeholder="300"
      />
      {isCreate ? (
        <Input
          label={copy.descriptionLabel}
          value={description}
          onChangeText={onChangeDescription}
          maxLength={500}
          multiline
          numberOfLines={3}
          placeholder={copy.descriptionPlaceholder}
          fieldClassName="h-24 py-3"
        />
      ) : null}
      <View className="gap-2">
        <VemtapText variant="labelMd" tone="secondary">
          {copy.bannerLabel}
        </VemtapText>
        {bannerUrl ? (
          <Image
            source={{ uri: bannerUrl }}
            accessibilityLabel={copy.bannerLabel}
            className="h-32 w-full rounded-card bg-surface-container"
            resizeMode="cover"
          />
        ) : null}
        <View className="flex-row gap-2">
          <Button
            label={isUploading ? copy.uploading : copy.chooseBanner}
            variant="secondary"
            loading={isUploading}
            onPress={onPickBanner}
          />
          {bannerUrl ? (
            <Button label={copy.clearBanner} variant="outline" onPress={onClearBanner} />
          ) : null}
        </View>
      </View>
      {isCreate ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }}
          className="flex-row items-start gap-2 rounded-field bg-surface p-3"
          onPress={onToggleAgreed}
        >
          <Icon
            name={agreed ? 'checkCircle' : 'radioButtonUnchecked'}
            size={20}
            color={agreed ? colors.primary : colors.textSecondary}
          />
          <VemtapText variant="caption" className="min-w-0 flex-1">
            {copy.guidelines}
          </VemtapText>
        </Pressable>
      ) : null}
      <Button
        label={isCreate ? copy.createCluster : copy.saveSettings}
        loading={isSaving}
        disabled={isUploading || (isCreate && !agreed)}
        onPress={onSubmit}
      />
    </View>
  );
}

export function BusinessClustersScreen({
  onBack,
  onOpenLocations,
}: {
  onBack?: () => void;
  onOpenLocations?: () => void;
}) {
  const { activeBranchId } = useActiveBranch();
  const business = useMyBusiness();
  const queryClient = useQueryClient();
  const activeBranch = useMemo(
    () => business.data?.branches?.find(branch => branch.id === activeBranchId),
    [activeBranchId, business.data?.branches],
  );
  const [section, setSection] = useState<ClusterSection>('overview');
  const [createOpen, setCreateOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'error' | 'warning' | 'success'>('error');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<BusinessClusterKind>('mall');
  const [radius, setRadius] = useState('300');
  const [description, setDescription] = useState('');
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const mine = useQuery({
    queryKey: [...CLUSTER_QUERY_KEY, 'mine', activeBranchId],
    enabled: Boolean(activeBranchId),
    queryFn: async () => {
      if (!activeBranchId) return null;
      try {
        return await businessClustersApi.mine(activeBranchId);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    retry: false,
  });
  const detection = useQuery({
    queryKey: [...CLUSTER_QUERY_KEY, 'detect', activeBranchId],
    enabled: Boolean(activeBranchId) && mine.isSuccess && !mine.data,
    queryFn: () =>
      activeBranchId
        ? businessClustersApi.detect(activeBranchId)
        : Promise.reject(new Error(copy.branchRequired)),
    retry: false,
  });
  const cluster = mine.data;
  const members = useInfiniteQuery({
    queryKey: [...CLUSTER_QUERY_KEY, 'members', cluster?.id, activeBranchId],
    enabled: Boolean(cluster && activeBranchId && section === 'members'),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      cluster && activeBranchId
        ? businessClustersApi.members(cluster.id, {
            branchId: activeBranchId,
            page: pageParam,
            limit: MEMBERS_PAGE_SIZE,
          })
        : Promise.reject(new Error(copy.memberLoadFailed)),
    getNextPageParam: lastPage =>
      lastPage.page * lastPage.limit < lastPage.total ? lastPage.page + 1 : undefined,
    retry: false,
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: CLUSTER_QUERY_KEY });
  };
  const showError = (error: unknown, fallback: string) => {
    setNotice(readableError(error, fallback));
    setNoticeTone('error');
  };
  const showFormError = (error: unknown, fallback: string) => {
    const message = readableError(error, fallback);
    setFormError(message);
    setNotice(message);
    setNoticeTone('error');
  };
  const join = useMutation({
    mutationFn: async (clusterId: string) => {
      if (!activeBranchId) throw new Error(copy.branchRequired);
      return businessClustersApi.join(clusterId, activeBranchId);
    },
    onSuccess: async () => {
      await refresh();
      setNotice(copy.joinSuccess);
      setNoticeTone('success');
    },
    onError: error => showError(error, copy.joinFailed),
  });
  const leave = useMutation({
    mutationFn: async () => {
      if (!activeBranchId) throw new Error(copy.branchRequired);
      return businessClustersApi.leave(activeBranchId);
    },
    onSuccess: async () => {
      setLeaveOpen(false);
      await refresh();
      setSection('overview');
      setNotice(copy.leaveSuccess);
      setNoticeTone('success');
    },
    onError: error => showError(error, copy.leaveFailed),
  });
  const create = useMutation({
    mutationFn: async () => {
      if (!activeBranchId) throw new Error(copy.branchRequired);
      if (!name.trim()) throw new Error(copy.clusterNameRequired);
      if (activeBranch?.latitude == null || activeBranch.longitude == null) {
        throw new Error(copy.locationRequired);
      }
      const radiusMeters = Number(radius);
      if (!Number.isInteger(radiusMeters) || radiusMeters < 50 || radiusMeters > 15000) {
        throw new Error(copy.invalidRadius);
      }
      return businessClustersApi.propose({
        branchId: activeBranchId,
        name,
        kind,
        radiusMeters,
        latitude: activeBranch.latitude,
        longitude: activeBranch.longitude,
        ...(activeBranch.address ? { address: activeBranch.address } : {}),
        ...(activeBranch.city ? { city: activeBranch.city } : {}),
        ...(activeBranch.state ? { state: activeBranch.state } : {}),
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(bannerUrl ? { bannerImageUrl: bannerUrl } : {}),
      });
    },
    onSuccess: async () => {
      setCreateOpen(false);
      await refresh();
      setNotice(copy.proposalSuccess);
      setNoticeTone('success');
    },
    onError: error => showFormError(error, copy.createFailed),
  });
  const updateSettings = useMutation({
    mutationFn: async () => {
      if (!activeBranchId || !cluster) throw new Error(copy.branchRequired);
      const radiusMeters = Number(radius);
      if (!Number.isInteger(radiusMeters) || radiusMeters < 50 || radiusMeters > 15000) {
        throw new Error(copy.invalidRadius);
      }
      return businessClustersApi.updateSettings(cluster.id, {
        branchId: activeBranchId,
        name,
        kind,
        radiusMeters,
        bannerImageUrl: bannerUrl,
      });
    },
    onSuccess: async () => {
      setSettingsOpen(false);
      await refresh();
      setNotice(copy.settingsSuccess);
      setNoticeTone('success');
    },
    onError: error => showFormError(error, copy.settingsFailed),
  });

  const openCreate = () => {
    setName('');
    setKind('mall');
    setRadius('300');
    setDescription('');
    setBannerUrl(null);
    setAgreed(false);
    setFormError(null);
    setNotice(null);
    setCreateOpen(true);
  };
  const openSettings = () => {
    if (!cluster) return;
    setName(cluster.name);
    setKind(isClusterKind(cluster.kind) ? cluster.kind : 'mall');
    setRadius(String(cluster.radiusMeters ?? 300));
    setDescription(cluster.description ?? '');
    setBannerUrl(cluster.bannerImageUrl ?? null);
    setFormError(null);
    setNotice(null);
    setSettingsOpen(true);
  };

  const pickBanner = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setFormError(copy.photoPermission);
        setNotice(copy.photoPermission);
        setNoticeTone('warning');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 6],
        quality: 0.8,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      setIsUploading(true);
      const uploadedUrl = await uploadBusinessImage({
        fileUri: asset.uri,
        fileName: asset.fileName ?? 'cluster-banner.jpg',
        mimeType: asset.mimeType,
      });
      if (!uploadedUrl) {
        setFormError(copy.bannerUploadFailed);
        setNotice(copy.bannerUploadFailed);
        setNoticeTone('error');
        return;
      }
      setBannerUrl(uploadedUrl);
      setFormError(null);
      setNotice(null);
    } catch (error) {
      showFormError(error, copy.bannerUploadFailed);
    } finally {
      setIsUploading(false);
    }
  };

  const canEditCluster =
    cluster?.canEditBanner === true ||
    Boolean(
      cluster?.proposedByBusinessId &&
      business.data?.id &&
      cluster.proposedByBusinessId === business.data.id,
    );
  const sections: Array<{ key: ClusterSection; label: string }> = [
    { key: 'overview', label: copy.overviewTab },
    { key: 'members', label: copy.membersTab },
    { key: 'qr', label: copy.qrTab },
  ];

  return (
    <>
      <BusinessScreenLayout
        header={{
          title: copy.headerTitle,
          onBack,
          centerTitle: false,
          titleVariant: 'headingSm',
        }}
        contentContainerClassName="gap-4 pb-8"
        footer={
          cluster ? (
            <BusinessActionDock>
              <Button
                label={copy.leaveCluster}
                variant="outline"
                onPress={() => setLeaveOpen(true)}
              />
            </BusinessActionDock>
          ) : undefined
        }
      >
        {notice ? (
          <View
            className={`rounded-field p-3 ${
              noticeTone === 'success'
                ? 'bg-success-container'
                : noticeTone === 'warning'
                  ? 'bg-warning-container'
                  : 'bg-error-container'
            }`}
          >
            <VemtapText
              variant="caption"
              className={
                noticeTone === 'success'
                  ? 'text-success'
                  : noticeTone === 'warning'
                    ? 'text-warning'
                    : 'text-error'
              }
            >
              {notice}
            </VemtapText>
          </View>
        ) : null}

        {!activeBranchId ? (
          <View className="gap-3 rounded-card bg-surface p-4">
            <VemtapText variant="labelMd" className="font-sans-semibold">
              {copy.branchRequired}
            </VemtapText>
            <Button
              label={copy.openLocations}
              variant="secondary"
              onPress={onOpenLocations}
            />
          </View>
        ) : mine.isLoading ? (
          <View className="items-center gap-3 rounded-card bg-surface p-6">
            <VemtapText variant="bodyMd" tone="secondary">
              {strings.common.loading}
            </VemtapText>
          </View>
        ) : mine.isError ? (
          <View className="gap-3 rounded-card bg-surface p-4">
            <VemtapText variant="bodyMd" className="text-error">
              {readableError(mine.error, copy.clusterLoadFailed)}
            </VemtapText>
            <Button
              label={strings.common.retry}
              variant="secondary"
              onPress={() => mine.refetch()}
            />
          </View>
        ) : cluster ? (
          <View className="gap-4">
            <View className="overflow-hidden rounded-card bg-surface">
              {cluster.bannerImageUrl ? (
                <Image
                  source={{ uri: cluster.bannerImageUrl }}
                  accessibilityLabel={cluster.name}
                  className="h-40 w-full bg-surface-container"
                  resizeMode="cover"
                />
              ) : (
                <View className="h-32 items-center justify-center bg-primary-container">
                  <Icon name="storeMallDirectory" size={36} color={colors.primary} />
                </View>
              )}
              <View className="gap-2 p-4">
                <View className="flex-row items-start justify-between gap-2">
                  <View className="min-w-0 flex-1 gap-1">
                    <VemtapText variant="headingMd" className="font-sans-bold">
                      {cluster.name}
                    </VemtapText>
                    <VemtapText variant="caption" tone="secondary">
                      {[clusterKindLabel(cluster.kind), cluster.city, cluster.state]
                        .filter(Boolean)
                        .join(' · ')}
                    </VemtapText>
                  </View>
                  <BusinessStatusPill
                    label={cluster.status === 'active' ? copy.active : copy.review}
                    tone={cluster.status === 'active' ? 'success' : 'warning'}
                  />
                </View>
                {cluster.address ? (
                  <VemtapText variant="caption" tone="tertiary">
                    {cluster.address}
                  </VemtapText>
                ) : null}
              </View>
            </View>

            <View className="flex-row flex-wrap gap-2">
              {sections.map(item => (
                <BusinessSelectionChip
                  key={item.key}
                  label={item.label}
                  selected={section === item.key}
                  onPress={() => {
                    setSection(item.key);
                  }}
                />
              ))}
            </View>

            {section === 'overview' ? (
              <View className="gap-3">
                {cluster.status !== 'active' ? (
                  <View className="rounded-card bg-warning-container p-3">
                    <VemtapText variant="caption" className="text-warning">
                      {copy.pendingApproval}
                    </VemtapText>
                  </View>
                ) : null}
                <View className="flex-row flex-wrap gap-2">
                  <StatTile
                    label={copy.businessesLabel}
                    value={formatPoints(cluster.stats.totalBusinesses)}
                  />
                  <StatTile
                    label={copy.activeBusinessesLabel}
                    value={formatPoints(cluster.stats.activeBusinesses)}
                  />
                  <StatTile
                    label={copy.dealsLabel}
                    value={formatPoints(cluster.stats.totalDealsInPool)}
                  />
                  <StatTile
                    label={copy.scansLabel}
                    value={formatPoints(cluster.stats.totalScans)}
                  />
                </View>
                <BusinessPanel title={copy.membershipTitle} icon="group">
                  <VemtapText variant="caption" tone="secondary">
                    {copy.membershipPreference(cluster.membership.showcase)}
                  </VemtapText>
                  {cluster.membership.joinedAt ? (
                    <VemtapText variant="caption" tone="tertiary">
                      {copy.joinedAt(
                        new Date(cluster.membership.joinedAt).toLocaleDateString(),
                      )}
                    </VemtapText>
                  ) : null}
                </BusinessPanel>
                {canEditCluster ? (
                  <Button
                    label={copy.editSettings}
                    variant="secondary"
                    onPress={openSettings}
                  />
                ) : null}
              </View>
            ) : null}

            {section === 'members' ? (
              <View className="gap-3">
                <View className="flex-row items-center justify-between gap-2">
                  <VemtapText variant="labelMd" className="font-sans-semibold">
                    {copy.membersCount(
                      members.data?.pages[0]?.total ?? cluster.stats.totalBusinesses,
                    )}
                  </VemtapText>
                  {members.isFetching ? (
                    <VemtapText variant="caption" tone="tertiary">
                      {strings.common.loading}
                    </VemtapText>
                  ) : null}
                </View>
                {members.isError ? (
                  <View className="gap-2">
                    <VemtapText variant="caption" className="text-error">
                      {readableError(members.error, copy.memberLoadFailed)}
                    </VemtapText>
                    <Button
                      label={strings.common.retry}
                      variant="secondary"
                      onPress={() => members.refetch()}
                    />
                  </View>
                ) : null}
                {(members.data?.pages.flatMap(result => result.data) ?? []).map(
                  member => (
                    <MemberRow key={member.branchId} member={member} />
                  ),
                )}
                {members.data?.pages[0]?.total === 0 ? (
                  <VemtapText variant="caption" tone="tertiary">
                    {copy.membersEmpty}
                  </VemtapText>
                ) : null}
                {members.hasNextPage ? (
                  <Button
                    label={copy.loadMore}
                    variant="secondary"
                    loading={members.isFetchingNextPage}
                    onPress={() => members.fetchNextPage()}
                  />
                ) : null}
              </View>
            ) : null}

            {section === 'qr' ? (
              <View className="items-center gap-3 rounded-card bg-surface p-5">
                <VemtapText variant="headingSm" className="text-center font-sans-bold">
                  {copy.qrTitle}
                </VemtapText>
                {cluster.qrCode.url && cluster.qrCode.isActive ? (
                  <View className="rounded-card bg-white p-3">
                    <QRCode value={cluster.qrCode.url} size={188} />
                  </View>
                ) : (
                  <VemtapText variant="bodyMd" tone="secondary" className="text-center">
                    {copy.qrInactive}
                  </VemtapText>
                )}
                <VemtapText variant="labelMd" className="font-sans-semibold">
                  {cluster.qrCode.displayCode}
                </VemtapText>
                <VemtapText variant="caption" tone="tertiary">
                  {copy.qrScans(cluster.qrCode.scansTotal)}
                </VemtapText>
              </View>
            ) : null}
          </View>
        ) : (
          <View className="gap-4">
            <View className="gap-2 rounded-card bg-surface p-4">
              <VemtapText variant="headingMd" className="font-sans-bold">
                {detection.data?.scenario === 'detected'
                  ? copy.detectedTitle
                  : copy.noClusterTitle}
              </VemtapText>
              <VemtapText variant="bodyMd" tone="secondary">
                {detection.data?.reason ??
                  (detection.data?.scenario === 'detected'
                    ? copy.detectedBody
                    : copy.noClusterBody)}
              </VemtapText>
              {activeBranch?.address ? (
                <VemtapText variant="caption" tone="tertiary">
                  {[activeBranch.name, activeBranch.address, activeBranch.city]
                    .filter(Boolean)
                    .join(' · ')}
                </VemtapText>
              ) : null}
              {detection.isLoading ? (
                <VemtapText variant="caption" tone="tertiary">
                  {copy.detecting}
                </VemtapText>
              ) : null}
              {detection.isError ? (
                <VemtapText variant="caption" className="text-error">
                  {readableError(detection.error, copy.clusterLoadFailed)}
                </VemtapText>
              ) : null}
              {detection.data?.cluster ? (
                <View className="mt-2 gap-3 rounded-card bg-surface-container-low p-3">
                  <VemtapText variant="labelMd" className="font-sans-semibold">
                    {detection.data.cluster.name}
                  </VemtapText>
                  <VemtapText variant="caption" tone="tertiary">
                    {[detection.data.cluster.city, detection.data.cluster.state]
                      .filter(Boolean)
                      .join(' · ')}
                  </VemtapText>
                  <Button
                    label={copy.joinCluster}
                    loading={join.isPending}
                    onPress={() => join.mutate(detection.data?.cluster?.id ?? '')}
                  />
                </View>
              ) : null}
              {detection.isError ? (
                <Button
                  label={strings.common.retry}
                  variant="secondary"
                  onPress={() => detection.refetch()}
                />
              ) : null}
              <Button
                label={copy.openLocations}
                variant="outline"
                onPress={onOpenLocations}
              />
            </View>
            <BusinessPanel title={copy.createPanelTitle} icon="plus">
              <VemtapText variant="caption" tone="secondary">
                {copy.createPanelBody}
              </VemtapText>
              <Button label={copy.createCluster} onPress={openCreate} />
            </BusinessPanel>
          </View>
        )}
      </BusinessScreenLayout>

      <BottomSheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        title={copy.createCluster}
      >
        <ClusterForm
          isCreate
          formError={formError}
          name={name}
          onChangeName={setName}
          kind={kind}
          onChangeKind={setKind}
          radius={radius}
          onChangeRadius={setRadius}
          description={description}
          onChangeDescription={setDescription}
          bannerUrl={bannerUrl}
          onPickBanner={pickBanner}
          onClearBanner={() => setBannerUrl(null)}
          isUploading={isUploading}
          agreed={agreed}
          onToggleAgreed={() => setAgreed(value => !value)}
          onSubmit={() => create.mutate()}
          isSaving={create.isPending}
        />
      </BottomSheet>

      <BottomSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={copy.editSettings}
      >
        <ClusterForm
          isCreate={false}
          formError={formError}
          name={name}
          onChangeName={setName}
          kind={kind}
          onChangeKind={setKind}
          radius={radius}
          onChangeRadius={setRadius}
          description={description}
          onChangeDescription={setDescription}
          bannerUrl={bannerUrl}
          onPickBanner={pickBanner}
          onClearBanner={() => setBannerUrl(null)}
          isUploading={isUploading}
          agreed
          onToggleAgreed={() => undefined}
          onSubmit={() => updateSettings.mutate()}
          isSaving={updateSettings.isPending}
        />
      </BottomSheet>

      <BottomSheet
        visible={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title={copy.leaveTitle}
      >
        <View className="gap-3 px-6 pb-6">
          <VemtapText variant="bodyMd" tone="secondary">
            {copy.leaveBody}
          </VemtapText>
          <Button
            label={copy.leaveCluster}
            variant="destructive"
            loading={leave.isPending}
            onPress={() => leave.mutate()}
          />
          <Button
            label={strings.common.cancel}
            variant="outline"
            onPress={() => setLeaveOpen(false)}
          />
        </View>
      </BottomSheet>
    </>
  );
}
