import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { Input } from '@components/ui/Input';
import { VemtapText } from '@components/ui/Text';
import { colors } from '@theme/colors';
import {
  BusinessCheckRow,
  BusinessHeaderDots,
  BusinessProductImage,
  BusinessProgress,
  BusinessScreenLayout,
  BusinessSectionHeading,
  BusinessStatusPill,
  BusinessSwitchRow,
  BusinessTextArea,
  SetupCard,
} from '@features/business/components/BusinessPrimitives';
import { LoadingSkeletonList } from '@components/shared/LoadingState';
import { useBusinessBranches } from '@features/business/hooks/useCatalogueMutations';

export type ProductLocationPricingValue = {
  productName: string;
  category: string;
  description: string;
  selectedBranchIds: string[];
  pricingMode: 'uniform' | 'branch';
  inStock: boolean;
};

export interface AddProductLocationPricingScreenProps {
  onBack: () => void;
  onSave?: (value: ProductLocationPricingValue) => void;
  onDiscard?: () => void;
  onChangePhoto?: () => void;
  /** Values already in the draft (`catalogueDraftStore`). */
  initialValue?: Partial<ProductLocationPricingValue>;
  /** The product's cover photo, once uploaded. */
  image?: string;
  uploadingPhoto?: boolean;
}

export function AddProductLocationPricingScreen({
  onBack,
  onSave,
  onDiscard,
  onChangePhoto,
  initialValue,
  image,
  uploadingPhoto = false,
}: AddProductLocationPricingScreenProps) {
  const [productName, setProductName] = useState<string>(initialValue?.productName ?? '');
  const [category, setCategory] = useState<string>(initialValue?.category ?? '');
  const [description, setDescription] = useState<string>(initialValue?.description ?? '');
  const [selectedOverride, setSelectedOverride] = useState<string[] | null>(
    initialValue?.selectedBranchIds?.length ? initialValue.selectedBranchIds : null,
  );
  const [pricingMode, setPricingMode] = useState<'uniform' | 'branch'>(
    initialValue?.pricingMode ?? 'branch',
  );
  const [inStock, setInStock] = useState(initialValue?.inStock ?? true);

  // Live branches only: the picker shows a loader until they arrive, so a tap
  // or "continue" can never submit a placeholder id the API does not know.
  // The first two branches are preselected until the owner overrides it.
  const branchesQuery = useBusinessBranches();
  const defaultBranchIds = useMemo<string[]>(
    () => (branchesQuery.data ?? []).slice(0, 2).map(branch => branch.id),
    [branchesQuery.data],
  );
  const selectedBranchIds = selectedOverride ?? defaultBranchIds;
  const shownBranches = (branchesQuery.data ?? []).map(branch => ({
    id: branch.id,
    name: branch.name,
    address: branch.address ?? '',
  }));

  const toggleBranch = (id: string) => {
    setSelectedOverride(current => {
      const base = current ?? defaultBranchIds;
      return base.includes(id)
        ? base.filter((branchId: string) => branchId !== id)
        : [...base, id];
    });
  };

  const save = () => {
    onSave?.({
      productName,
      category,
      description,
      selectedBranchIds,
      pricingMode,
      inStock,
    });
  };

  return (
    <BusinessScreenLayout
      header={{
        title: 'Location Details',
        onBack,
        accessory: <BusinessHeaderDots activeCount={1} />,
      }}
      contentContainerClassName="gap-5 pb-8"
    >
      <View className="gap-4">
        <View className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <VemtapText className="min-w-0 flex-1 font-sans-semibold text-label-sm uppercase tracking-wide text-primary">
              Step 3 of 4 • New Product
            </VemtapText>
            <BusinessStatusPill label="Draft Auto-saved" tone="success" />
          </View>
          <BusinessProgress label="" percent={75} />
        </View>
        <View className="gap-1">
          <VemtapText
            accessibilityRole="header"
            variant="headingSm"
            className="text-heading-sm"
          >
            Add Product
          </VemtapText>
          <VemtapText tone="secondary">
            Define product details, select branch availability, and configure
            location-specific pricing.
          </VemtapText>
        </View>
      </View>

      <SetupCard>
        <View className="flex-row items-center justify-between gap-3">
          <BusinessSectionHeading
            title="General Details"
            titleVariant="labelMd"
            icon="dining"
          />
          <VemtapText variant="caption" tone="tertiary">
            Core Item
          </VemtapText>
        </View>
        <View className="flex-row items-center gap-4 rounded-lg bg-surface-subtle p-3">
          <View className="h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-container shadow-sm">
            {image ? (
              <BusinessProductImage
                source={{ uri: image }}
                alt={productName || 'Product photo'}
                className="h-full w-full"
              />
            ) : (
              <Icon name="camera" size={24} color={colors.textTertiary} />
            )}
          </View>
          <View className="min-w-0 flex-1">
            <VemtapText variant="labelMd" numberOfLines={1}>
              {image ? 'Cover photo added' : 'No photo yet'}
            </VemtapText>
            <VemtapText variant="caption" tone="secondary">
              {image ? 'Shown on the product card' : 'Add a clear photo of the product'}
            </VemtapText>
            <Button
              label={uploadingPhoto ? 'Uploading…' : image ? 'Change Photo' : 'Add Photo'}
              labelVariant="labelSm"
              variant="secondary"
              size="sm"
              fullWidth={false}
              disabled={uploadingPhoto}
              className="mb-2 mt-1 min-h-9 self-start rounded-md border-0 bg-surface-container-high px-3"
              leftIcon={<Icon name="camera" size={16} color={colors.primary} />}
              onPress={onChangePhoto}
            />
          </View>
        </View>
        <View className="gap-3.5">
          <Input
            label="Product Name"
            value={productName}
            onChangeText={setProductName}
            accessibilityLabel="Product Name"
            containerClassName="gap-1.5"
            className="bg-surface-subtle"
            fieldClassName="bg-surface-subtle"
          />
          <Input
            label="Category"
            value={category}
            onChangeText={setCategory}
            placeholder="e.g. Grills, Drinks, Skincare"
            accessibilityLabel="Category"
            containerClassName="gap-1.5"
            className="bg-surface-subtle"
            fieldClassName="bg-surface-subtle"
          />
          <BusinessTextArea
            label="Description"
            value={description}
            onChangeText={setDescription}
            accessibilityLabel="Description"
            counter="118 / 200"
            minHeight={112}
          />
        </View>
      </SetupCard>

      <SetupCard>
        <BusinessSectionHeading
          title="Where is this product available?"
          titleVariant="labelMd"
          icon="storefront"
          subtitle="Select which branches stock or prepare this item."
        />
        <View className="gap-2.5">
          {branchesQuery.isLoading ? <LoadingSkeletonList rows={2} /> : null}
          {shownBranches.map(branch => (
            <BusinessCheckRow
              key={branch.id}
              title={branch.name}
              subtitle={branch.address}
              selected={selectedBranchIds.includes(branch.id)}
              onPress={() => toggleBranch(branch.id)}
            />
          ))}
        </View>
      </SetupCard>

      <SetupCard>
        <View className="gap-1">
          <BusinessSectionHeading
            title="Pricing Configuration"
            titleVariant="labelMd"
            icon="payments"
            trailing={
              <BusinessStatusPill label="Per-Branch Mode" tone="brandHigh" icon="tune" />
            }
          />
          <VemtapText variant="caption" tone="secondary">
            Adapt retail menu costs to distinct regional supply or delivery overheads.
          </VemtapText>
        </View>
        <View className="gap-2.5">
          <BusinessCheckRow
            type="radio"
            title="Use the same price at all selected locations"
            selected={pricingMode === 'uniform'}
            onPress={() => setPricingMode('uniform')}
          />
          <BusinessCheckRow
            type="radio"
            title="Set different prices per location"
            subtitle="Recommended for varying logistics, logistics surcharges, or mall tenant rents."
            selected={pricingMode === 'branch'}
            onPress={() => setPricingMode('branch')}
          />
        </View>
      </SetupCard>

      <SetupCard>
        <BusinessSwitchRow
          icon="inventory"
          title="In Stock & Ready for Orders"
          subtitle="Enables immediate customer purchasing across selected stores"
          value={inStock}
          onValueChange={setInStock}
          activeTone="success"
        />
      </SetupCard>

      <View className="gap-3 pt-2">
        <Button
          label="Save Product & Availability"
          labelVariant="labelMd"
          className="shadow-lg"
          rightIcon={<Icon name="arrowForward" size={20} color={colors.surface} />}
          onPress={save}
        />
        <Button
          label="Cancel and Discard Changes"
          labelVariant="labelMd"
          variant="ghost"
          className="min-h-11"
          onPress={onDiscard}
        />
      </View>
    </BusinessScreenLayout>
  );
}
