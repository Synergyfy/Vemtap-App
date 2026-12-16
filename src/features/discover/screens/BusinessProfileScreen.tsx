import React, { useMemo, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { cssInterop } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ContactActionGrid } from '@components/discover/ContactActionGrid';
import { DetailActionDockBar } from '@components/discover/DetailActionDockBar';
import { HoursList } from '@components/discover/HoursList';
import { ProfilePageHeader } from '@components/discover/ProfilePageHeader';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { VemtapText } from '@components/ui/Text';
import { LocationMapView } from '@components/shared/LocationMapView';
import { LoadingState } from '@components/shared/LoadingState';
import { ErrorState } from '@components/shared/ErrorState';
import { EmptyState } from '@components/shared/EmptyState';
import { useBranchCatalogue } from '@features/business/hooks/useBranchCatalogue';
import { discountLabel, priceLabels, toAmount } from '@features/deals/utils/offerMapper';
import { isOpenNow } from '@features/dealDetail/utils/openingHours';
import { useBranchOffers } from '@features/discover/hooks/useBranchOffers';
import { formatCurrency } from '@utils/formatters';
import { discountedPrice } from '@features/order/utils/productDetailMapper';
import { usePublicBusinessProfile } from '@features/discover/hooks/usePublicBusinessProfile';
import {
  useBusinessSaveStatus,
  useToggleBusinessSave,
} from '@features/accountHub/hooks/useSavedHub';
import type { LiveBusinessProfile } from '@features/discover/utils/liveBusinessMapper';
import { colors } from '@theme/colors';
import { strings } from '@constants/strings';
import type { BusinessProfileSummary } from '@features/discover/types';

cssInterop(View, { className: 'style' });
cssInterop(Pressable, { className: 'style' });
cssInterop(ScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});
cssInterop(Image, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });

export interface BusinessProfileScreenProps {
  /**
   * A bundled Discover business. Mutually exclusive with `code`, which is how a
   * real offer reaches its merchant: the live offer carries the merchant's
   * 9-character code and the profile is fetched from the public endpoint.
   */
  business?: BusinessProfileSummary;
  code?: string;
  onBack: () => void;
  onOpenDeal?: (dealId: string) => void;
  /**
   * Opens a chat with the business. Carries the active branch, because chats
   * are per branch; a summary-only profile has no branch and passes none.
   */
  onOpenInApp?: (target?: { branchId: string; businessName: string }) => void;
  /**
   * Opens a branch's service. Carries the branch uuid because availability and
   * `POST /bookings` are branch-scoped, and the two names because the service
   * payload has neither — they come from this profile, which already resolved
   * them. Only offered when the profile has branches; a bundled summary has
   * none, and there is nothing to book into.
   */
  onOpenService?: (target: {
    serviceId: string;
    branchId?: string;
    businessName?: string;
    branchName?: string;
  }) => void;
  /** Opens one of the branch's products, priced for that branch. */
  onOpenProduct?: (target: {
    productId: string;
    branchId?: string;
    businessName?: string;
    branchName?: string;
  }) => void;
  /** Opens the branch's full product list. */
  onOpenProducts?: (target: {
    branchId: string;
    businessName?: string;
    branchName?: string;
  }) => void;
  /**
   * The owner previewing their own storefront from the business app: shows a
   * notice and drops the customer-only actions (save, follow).
   */
  preview?: boolean;
}

/** Products shown on the profile before "See all". */
const PRODUCT_PREVIEW = 4;

const mapRegion = {
  latitude: 9.0765,
  longitude: 7.3986,
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
};

export function BusinessProfileScreen({
  business: bundledBusiness,
  code,
  onBack,
  onOpenDeal = () => undefined,
  onOpenInApp = () => undefined,
  onOpenService,
  onOpenProduct,
  onOpenProducts,
  preview = false,
}: BusinessProfileScreenProps) {
  const [bundledBookmarked, setBundledBookmarked] = useState(false);
  const [following, setFollowing] = useState(false);
  const [aboutExpanded, setAboutExpanded] = useState(false);

  const live = usePublicBusinessProfile(code);
  /**
   * The resolved profile wins whenever a code is present: `GET
   * /public/businesses/code/:code` is the only source carrying `branches[]`,
   * and the branch uuid is what the catalogue and booking endpoints key off.
   * The feed summary stays as the fallback while that request is in flight or
   * has failed, so a flaky response never blanks a profile the feed already
   * rendered.
   */
  const business = (
    code && live.status === 'resolved' ? live.business : bundledBusiness
  ) as LiveBusinessProfile | undefined;

  /**
   * A real merchant saves to the account (`POST /businesses/:id/save`); the
   * bundled Discover businesses have no server id and keep the local toggle.
   */
  const liveBusinessId = live.status === 'resolved' ? live.business.id : null;
  const liveSaveStatus = useBusinessSaveStatus(liveBusinessId);
  const toggleBusinessSave = useToggleBusinessSave();
  const bookmarked = liveBusinessId
    ? (liveSaveStatus.data?.isSaved ?? false)
    : bundledBookmarked;
  const toggleBookmark = () => {
    if (liveBusinessId) toggleBusinessSave.mutate(liveBusinessId);
    else setBundledBookmarked(value => !value);
  };

  /**
   * The branch this profile books into.
   *
   * Only a live profile has `branches[]` — the feed summary comes from the list
   * endpoint, which does not include them — so a bundled business has no
   * services section at all rather than a list with nowhere to book it. When
   * there is more than one, the strip lets the customer pick, defaulting to the
   * branch the merchant marked as main.
   */
  const branchOptions = useMemo(
    () => (business?.branches ?? []).filter(branch => branch.isActive !== false),
    [business],
  );
  const [pinnedBranchId, setPinnedBranchId] = useState<string | null>(null);
  const defaultBranch =
    branchOptions.find(branch => branch.isMainBranch) ?? branchOptions[0];
  const activeBranchId = branchOptions.some(branch => branch.id === pinnedBranchId)
    ? pinnedBranchId
    : defaultBranch?.id;
  const activeBranchName =
    branchOptions.find(branch => branch.id === activeBranchId)?.name ?? undefined;
  const services = useBranchCatalogue(activeBranchId ?? null, {
    itemType: 'service',
    limit: 50,
  });
  const serviceItems = services.data?.data ?? [];
  const bookableServices = serviceItems.filter(service => service.isBookable !== false);
  // The first few of the branch's products; the rest live on the products page.
  const products = useBranchCatalogue(activeBranchId ?? null, {
    itemType: 'product',
    limit: PRODUCT_PREVIEW,
  });
  const productItems = (products.data?.data ?? []).filter(
    item => item.itemType === 'product',
  );
  const branchOffers = useBranchOffers(activeBranchId ?? null);
  const offers = branchOffers.data?.data ?? [];
  const offerTotal = branchOffers.data?.total ?? offers.length;
  /** The steepest discount leads the profile's offer bar. */
  const bestOffer = offers.reduce<(typeof offers)[number] | null>(
    (best, offer) =>
      !best || (offer.discountPercent ?? 0) > (best.discountPercent ?? 0) ? offer : best,
    null,
  );

  // Loading and failure come before the page so a merchant with no data yet
  // shows an honest state rather than a blank profile.
  if (!business) {
    return (
      <SafeAreaView edges={[]} className="flex-1 bg-surface-canvas">
        {live.status === 'loading' ? (
          <LoadingState label={strings.common.loading} />
        ) : (
          <EmptyState
            icon="search"
            title={
              live.status === 'notFound' ? strings.errors.notFound : strings.errors.server
            }
            description={strings.businessProfile.unavailableBody}
            actionLabel={live.status === 'notFound' ? undefined : strings.common.retry}
            onAction={live.status === 'notFound' ? undefined : live.retry}
            className="mt-16"
          />
        )}
      </SafeAreaView>
    );
  }

  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    business.location,
  )}`;
  /**
   * The merchant's own description when there is one. The generated sentence is
   * the fallback for the bundled businesses, which have no description field.
   */
  const aboutCopy =
    business.description ??
    `Discover ${business.category.toLowerCase()} at ${business.name}. Enjoy curated offers and convenient service at ${business.location}.`;

  /**
   * A real business has no public rating source and no per-business offer count,
   * so those rows are omitted rather than rendered empty or filled with a
   * plausible number. The bundled Discover businesses keep both.
   */
  const hasRating = business.rating !== '';

  /** A real merchant's own contact details; the bundled ones are hardcoded. */
  const livePhone = business.phone ?? business.whatsappNumber;
  const openNow = isOpenNow(business.openingHours);

  /** Centre the map on the merchant when it has real coordinates. */
  const region =
    business.latitude !== undefined && business.longitude !== undefined
      ? {
          latitude: business.latitude,
          longitude: business.longitude,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        }
      : mapRegion;
  return (
    <SafeAreaView edges={[]} className="flex-1 bg-surface-canvas">
      <ProfilePageHeader
        title={strings.urbanProfile.businessProfile}
        onBack={onBack}
        // No `right` action: the save/bookmark lives on the banner image, where
        // it doubles as the design's primary action. Having it in both places
        // made the navbar one look like a different control, and it was the one
        // that silently did nothing for signed-out visitors.
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="w-full max-w-screen self-center pb-3"
      >
        {preview ? (
          <View className="flex-row items-center gap-2 bg-surface-tint px-6 py-2.5">
            <Icon name="visibility" size={16} color={colors.primary} />
            <VemtapText variant="caption" tone="brand" className="min-w-0 flex-1">
              {strings.businessEditProfile.previewBanner}
            </VemtapText>
          </View>
        ) : null}
        <View className="relative h-[210px] w-full overflow-hidden bg-surface-container">
          {/* The banner is the uploaded cover; without one the panel stays plain
              rather than repeating the logo at banner size. */}
          {business.coverUri ? (
            <Image
              source={{ uri: business.coverUri }}
              accessibilityLabel={business.imageAlt}
              className="h-full w-full"
              resizeMode="cover"
            />
          ) : null}
          <View className="absolute inset-x-0 bottom-0 h-28 bg-surface-dark/60" />
          <View className="absolute right-4 top-4 flex-row gap-2">
            {preview ? null : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.discoverFeed.bookmarkBusiness(business.name)}
                accessibilityState={{ selected: bookmarked }}
                onPress={toggleBookmark}
                className="h-10 w-10 items-center justify-center rounded-full bg-surface-canvas shadow-sm"
              >
                <Icon
                  name="bookmark"
                  size={20}
                  color={bookmarked ? colors.primary : colors.text}
                />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.urbanProfile.share}
              onPress={() => {
                Share.share({ message: business.name }).catch(() => undefined);
              }}
              className="h-10 w-10 items-center justify-center rounded-full bg-surface-canvas shadow-sm"
            >
              <Icon name="share" size={20} color={colors.text} />
            </Pressable>
          </View>
          <View className="absolute bottom-3 right-4 flex-row items-center gap-1.5 rounded-full bg-surface-dark/70 px-3 py-1">
            <View className="h-2 w-2 rounded-full bg-badge-discount-text" />
            <VemtapText variant="caption" tone="inverse">
              {business.status.label}
            </VemtapText>
          </View>
        </View>

        <View className="-mt-7 px-6">
          <View className="gap-3 rounded-2xl border border-border bg-surface-canvas p-5 shadow-md">
            <View className="flex-row items-start justify-between gap-3">
              <View className="relative -mt-10 h-16 w-16 shrink-0">
                <Image
                  source={{ uri: business.imageUri }}
                  accessibilityLabel={business.imageAlt}
                  className="h-full w-full rounded-2xl bg-surface-canvas"
                />
                <View className="absolute -bottom-1 -right-1 h-6 w-6 items-center justify-center rounded-full bg-primary-container">
                  <Icon name="check" size={15} color={colors.surface} />
                </View>
              </View>
              {preview ? null : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setFollowing(value => !value)}
                  className="flex-row items-center gap-1.5 rounded-full bg-surface-tint px-3.5 py-1.5"
                >
                  <Icon
                    name={following ? 'check' : 'plus'}
                    size={16}
                    color={following ? colors.badgeDiscountText : colors.primary}
                  />
                  <VemtapText
                    variant="labelSm"
                    tone="brand"
                    className="font-sans-semibold"
                  >
                    {following
                      ? strings.urbanProfile.following
                      : strings.urbanProfile.follow}
                  </VemtapText>
                </Pressable>
              )}
            </View>
            <VemtapText
              accessibilityRole="header"
              variant="headingLg"
              className="text-heading-lg text-text"
            >
              {business.name}
            </VemtapText>
            <VemtapText variant="bodyMd" tone="secondary">
              {business.category}
            </VemtapText>
            <View className="flex-row flex-wrap items-center gap-2">
              {hasRating ? (
                <View className="flex-row items-center gap-1 rounded-lg bg-surface-muted px-2.5 py-1">
                  <Icon name="star" size={16} color={colors.tertiary} />
                  <VemtapText variant="labelMd" className="font-sans-semibold text-text">
                    {business.rating}
                  </VemtapText>
                  <VemtapText variant="caption" tone="secondary">
                    {strings.discoverFeed.reviewCount(business.reviews)}
                  </VemtapText>
                </View>
              ) : null}
              {openNow === null ? null : (
                <View
                  className={`flex-row items-center gap-1 rounded-lg px-2.5 py-1 ${openNow ? 'bg-badge-discount-bg' : 'bg-surface-container'}`}
                >
                  <View
                    className={`h-1.5 w-1.5 rounded-full ${openNow ? 'bg-badge-discount-text' : 'bg-text-tertiary'}`}
                  />
                  <VemtapText
                    variant="labelSm"
                    className={
                      openNow ? 'text-badge-discount-text' : 'text-text-secondary'
                    }
                  >
                    {openNow
                      ? strings.urbanProfile.openNowShort
                      : strings.urbanProfile.closedNowShort}
                  </VemtapText>
                </View>
              )}
            </View>
            <View className="flex-row items-center gap-1.5">
              <Icon name="distance" size={18} color={colors.primary} />
              <VemtapText variant="labelSm" tone="secondary">
                {business.location}
              </VemtapText>
            </View>
          </View>
        </View>

        <View className="mt-4 flex-row gap-2 px-6">
          {bestOffer ? (
            <Button
              label={strings.urbanProfile.viewDeals(offerTotal)}
              size="sm"
              labelVariant="labelSm"
              className="min-w-0 flex-[1.4] shadow-sm"
              leftIcon={<Icon name="localOffer" size={16} color={colors.surface} />}
              onPress={() => onOpenDeal(bestOffer.id)}
            />
          ) : null}
          <Button
            label={strings.urbanProfile.directions}
            variant="secondary"
            size="sm"
            labelVariant="labelSm"
            fullWidth={false}
            className="min-w-0 flex-1"
            leftIcon={<Icon name="nearMe" size={16} color={colors.primary} />}
            onPress={() => {
              Linking.openURL(directionsUrl).catch(() => undefined);
            }}
          />
        </View>

        {/* Services a customer can book. The list is the branch's own active
            catalogue (`GET /public/catalogue/items/branch/:branchId`, filtered
            to `service`), and each row opens the service with the branch uuid
            availability and `POST /bookings` need. Hidden entirely when the
            profile has no branches: without one there is no slot to reserve. */}
        {branchOptions.length > 0 ? (
          <View className="mt-7 gap-3 px-6">
            <View className="flex-row items-center justify-between gap-2">
              <VemtapText variant="headingSm" className="text-text">
                {strings.bookingFlow.services}
              </VemtapText>
              <VemtapText variant="caption" tone="tertiary" numberOfLines={1}>
                {activeBranchName}
              </VemtapText>
            </View>

            {branchOptions.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="gap-2"
              >
                {branchOptions.map(branch => {
                  const isSelected = branch.id === activeBranchId;
                  return (
                    <Pressable
                      key={branch.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isSelected }}
                      onPress={() => setPinnedBranchId(branch.id)}
                      className={`rounded-full px-3 py-1.5 ${isSelected ? 'bg-primary shadow-sm' : 'border border-border bg-surface'}`}
                    >
                      <VemtapText
                        variant="caption"
                        className={isSelected ? 'text-inverse' : 'text-text-secondary'}
                      >
                        {branch.name}
                      </VemtapText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {services.isLoading ? (
              <LoadingState label={strings.bookingFlow.loadingServices} />
            ) : services.isError ? (
              <ErrorState
                title={strings.bookingFlow.servicesErrorTitle}
                description={strings.bookingFlow.servicesErrorBody}
                onRetry={() => services.refetch()}
                className="rounded-2xl border border-border bg-surface-canvas p-4"
              />
            ) : bookableServices.length === 0 ? (
              <EmptyState
                variant="contained"
                icon="spa"
                title={strings.bookingFlow.noServicesTitle}
                description={strings.bookingFlow.noServicesBody}
              />
            ) : (
              <View className="gap-2">
                {bookableServices.map(service => (
                  <Pressable
                    key={service.id}
                    accessibilityRole="button"
                    accessibilityLabel={service.name}
                    onPress={() =>
                      onOpenService?.({
                        serviceId: service.id,
                        branchId: activeBranchId ?? undefined,
                        businessName: business.name,
                        branchName: activeBranchName,
                      })
                    }
                    className="flex-row items-center justify-between gap-3 rounded-2xl border border-border bg-surface-canvas p-3.5 shadow-md active:opacity-80"
                  >
                    <View className="min-w-0 flex-1">
                      <VemtapText
                        variant="labelMd"
                        className="font-sans-semibold text-text"
                        numberOfLines={1}
                      >
                        {service.name}
                      </VemtapText>
                      <VemtapText variant="caption" tone="secondary" numberOfLines={1}>
                        {[service.duration, service.category?.name]
                          .filter(Boolean)
                          .join(' • ')}
                      </VemtapText>
                    </View>
                    <View className="shrink-0 flex-row items-center gap-2">
                      <VemtapText
                        variant="labelMd"
                        className="font-sans-bold text-primary"
                      >
                        {formatCurrency(toAmount(service.price) ?? 0)}
                      </VemtapText>
                      <Icon name="arrowForward" size={18} color={colors.textSecondary} />
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ) : null}

        {/* The branch's products, from the same public catalogue as the
            services above. Hidden until the branch actually lists one. */}
        {activeBranchId && productItems.length > 0 ? (
          <View className="mt-7 gap-3 px-6">
            <View className="flex-row items-center justify-between gap-2">
              <VemtapText variant="headingSm" className="text-text">
                {strings.businessProducts.sectionTitle}
              </VemtapText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.businessProducts.seeAll}
                onPress={() =>
                  onOpenProducts?.({
                    branchId: activeBranchId,
                    businessName: business.name,
                    branchName: activeBranchName,
                  })
                }
                hitSlop={8}
              >
                <VemtapText variant="labelMd" tone="brand" className="font-sans-medium">
                  {strings.businessProducts.seeAll}
                </VemtapText>
              </Pressable>
            </View>
            <View className="gap-2">
              {productItems.map(product => (
                <Pressable
                  key={product.id}
                  accessibilityRole="button"
                  accessibilityLabel={product.name}
                  onPress={() =>
                    onOpenProduct?.({
                      productId: product.id,
                      branchId: activeBranchId,
                      businessName: business.name,
                      branchName: activeBranchName,
                    })
                  }
                  className="flex-row items-center justify-between gap-3 rounded-2xl border border-border bg-surface-canvas p-3.5 shadow-md active:opacity-80"
                >
                  <View className="min-w-0 flex-1">
                    <VemtapText
                      variant="labelMd"
                      className="font-sans-semibold text-text"
                      numberOfLines={1}
                    >
                      {product.name}
                    </VemtapText>
                    {product.category?.name ? (
                      <VemtapText variant="caption" tone="secondary" numberOfLines={1}>
                        {product.category.name}
                      </VemtapText>
                    ) : null}
                  </View>
                  <View className="shrink-0 flex-row items-center gap-2">
                    <VemtapText variant="labelMd" className="font-sans-bold text-primary">
                      {formatCurrency(discountedPrice(product).unit)}
                    </VemtapText>
                    <Icon name="arrowForward" size={18} color={colors.textSecondary} />
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <View className="mt-6 px-6">
          <View className="rounded-2xl border border-border bg-surface-canvas p-4 shadow-md">
            <VemtapText variant="headingSm" className="text-text">
              {strings.urbanProfile.about}
            </VemtapText>
            <VemtapText
              variant="bodyMd"
              tone="secondary"
              className={`mt-1.5 ${aboutExpanded ? '' : 'line-clamp-2'}`}
            >
              {aboutCopy}
            </VemtapText>
            <Pressable
              accessibilityRole="button"
              onPress={() => setAboutExpanded(value => !value)}
              className="mt-1 flex-row items-center gap-0.5"
            >
              <VemtapText variant="labelMd" tone="brand" className="font-sans-medium">
                {aboutExpanded
                  ? strings.urbanProfile.showLess
                  : strings.urbanProfile.readMore}
              </VemtapText>
              <Icon name="expandMore" size={16} color={colors.primary} />
            </Pressable>
          </View>
        </View>

        {/* The branch's live offers. Hidden when it has none, rather than a
            heading over an empty list. */}
        {offers.length > 0 ? (
          <View className="mt-7 gap-3 px-6">
            <View className="flex-row items-center gap-2">
              <VemtapText variant="headingSm" className="text-text">
                {strings.urbanProfile.activeDeals}
              </VemtapText>
              <View className="rounded-full bg-primary px-2 py-0.5">
                <VemtapText variant="caption" tone="inverse">
                  {offerTotal}
                </VemtapText>
              </View>
            </View>
            {offers.map(offer => (
              <Pressable
                key={offer.id}
                accessibilityRole="button"
                accessibilityLabel={offer.name}
                onPress={() => onOpenDeal(offer.id)}
                className="flex-row items-center justify-between gap-3 rounded-2xl border border-border bg-surface-canvas p-3.5 shadow-md active:opacity-80"
              >
                <View className="min-w-0 flex-1">
                  <VemtapText
                    variant="labelMd"
                    className="font-sans-semibold text-text"
                    numberOfLines={1}
                  >
                    {offer.name}
                  </VemtapText>
                  <VemtapText variant="caption" tone="secondary" numberOfLines={1}>
                    {[discountLabel(offer), priceLabels(offer).price]
                      .filter(Boolean)
                      .join(' \u2022 ')}
                  </VemtapText>
                </View>
                <Icon name="offer" size={20} color={colors.primary} />
              </Pressable>
            ))}
          </View>
        ) : null}

        <View className="mt-7 px-6">
          <ContactActionGrid
            phone={livePhone ?? undefined}
            website={business.website ?? undefined}
            onInApp={() =>
              onOpenInApp(
                activeBranchId
                  ? { branchId: activeBranchId, businessName: business.name }
                  : undefined,
              )
            }
          />
        </View>
        <View className="mt-6 px-6">
          <HoursList hours={business.openingHours} />
        </View>

        <View className="mt-6 gap-3 px-6">
          <View className="rounded-2xl border border-border bg-surface-canvas p-4 shadow-md">
            <View className="flex-row gap-2">
              <Icon name="locationOn" size={20} color={colors.primary} />
              <View className="min-w-0">
                <VemtapText variant="labelMd" className="font-sans-semibold text-text">
                  {strings.urbanProfile.location}
                </VemtapText>
                <VemtapText variant="bodyMd" tone="secondary">
                  {business.location}
                </VemtapText>
              </View>
            </View>
            <LocationMapView
              region={region}
              style={styles.map}
              scrollEnabled={false}
              zoomEnabled={false}
            />
            <Button
              label={strings.urbanProfile.openNavigation}
              variant="secondary"
              leftIcon={<Icon name="nearMe" size={18} color={colors.primary} />}
              onPress={() => {
                Linking.openURL(directionsUrl).catch(() => undefined);
              }}
            />
          </View>
        </View>

        {/* No public business-rating endpoint, so a real merchant has no rating to
            show. Omitting the whole section is honest; rendering "★ " with no
            number would not be. */}
        {hasRating ? (
          <View className="mt-6 gap-3 px-6">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <VemtapText variant="headingSm" className="text-text">
                  {strings.urbanProfile.reviewsTitle}
                </VemtapText>
                <VemtapText variant="caption" tone="tertiary">
                  ★ {business.rating} {strings.discoverFeed.reviewCount(business.reviews)}
                </VemtapText>
              </View>
              <Pressable accessibilityRole="button">
                <VemtapText variant="labelMd" tone="brand" className="font-sans-semibold">
                  {strings.urbanProfile.seeAllReviews(business.reviews)}
                </VemtapText>
              </Pressable>
            </View>
            <View className="flex-row items-center justify-between rounded-2xl border border-border bg-surface-canvas p-4 shadow-md">
              <View className="flex-row items-center gap-3">
                <VemtapText className="font-sans-bold text-heading-md text-text">
                  {business.rating}
                </VemtapText>
                <View>
                  <View className="flex-row">
                    {[1, 2, 3, 4, 5].map(star => (
                      <Icon key={star} name="star" size={18} color={colors.tertiary} />
                    ))}
                  </View>
                  <VemtapText variant="caption" tone="secondary">
                    {strings.urbanProfile.verifiedOrders(business.reviews)}
                  </VemtapText>
                </View>
              </View>
              <Icon name="verified" size={28} color={colors.outline} />
            </View>
          </View>
        ) : null}
      </ScrollView>
      {bestOffer ? (
        <DetailActionDockBar
          eyebrow={bestOffer.name}
          value={discountLabel(bestOffer)}
          action={strings.urbanProfile.claimDeal}
          onAction={() => onOpenDeal(bestOffer.id)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  map: { height: 144 },
});
