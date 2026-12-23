import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { cssInterop } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DealsGridCard } from '@components/deals/DealsGridCard';
import { DealsListCard } from '@components/deals/DealsListCard';
import { FeaturedDealOfDayCard } from '@components/deals/FeaturedDealOfDayCard';
import { DealsResultsRow } from '@components/deals/DealsResultsRow';
import { HomeSearchBar } from '@components/home/HomeSearchBar';
import { TwoColumnGrid } from '@components/shared/TwoColumnGrid';
import { Button } from '@components/ui/Button';
import type { DealsViewMode } from '@components/home/ViewToggle';
import { VemtapText } from '@components/ui/Text';
import { Icon } from '@components/ui/Icon';
import { colors } from '@theme/colors';
import { strings } from '@constants/strings';
import {
  usePublicOffersFeed,
  useDealEngagement,
} from '@features/deals/hooks/usePublicOffers';
import { useDealReaction } from '@features/deals/hooks/useDealEngagementActions';
import type { DealListItem, FeaturedDealOfDay } from '@features/deals/types';
import { DealCommentsSheet } from '@features/dealDetail/components/DealCommentsSheet';
import { useConsumerTargeting } from '@features/home/hooks/useConsumerTargeting';
import { usePullToRefresh } from '@hooks/usePullToRefresh';
import { useSearch } from '@features/search/hooks/usePublicSearch';
import { SearchResults } from '@features/search/components/SearchResults';

/** The Deals feed names its own section; the standard variant keeps the greeting. */
function isFeaturedTitle(variant: 'featured' | 'standard'): string | undefined {
  return variant === 'featured' ? strings.deals.caption : undefined;
}

cssInterop(View, { className: 'style' });
cssInterop(ScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});
cssInterop(SafeAreaView, { className: 'style' });

export interface DealsDiscoveryScreenProps {
  variant?: 'featured' | 'standard';
  onOpenFilters: () => void;
  onOpenDeal: (dealId: string) => void;
  /** Opens the shared district-selection page behind the navbar district name. */
  onOpenLocationSelect?: () => void;
  onUseCurrentLocation?: () => void;
  onOpenNotifications?: () => void;
  onOpenScan?: () => void;
  onOpenAccount?: () => void;
}

/**
 * Featured variant: vemtap_deals_discovery_grid_view_featured_deal_location_header
 * Standard variant:  vemtap_deals_discovery_grid_view_location_header_filter_icon
 */
/**
 * One list row: real engagement counts and a real like toggle, both scoped to
 * this deal's id and cached per offerId.
 */
function DealsListRow({
  deal,
  onOpenComments,
  onOpenDetail,
}: {
  deal: DealListItem;
  onOpenComments: (id: string) => void;
  onOpenDetail: (id: string) => void;
}) {
  const { data } = useDealEngagement(deal.id);
  const reaction = useDealReaction(deal.id);
  const enriched = useMemo(
    () =>
      data ? { ...deal, likes: data.likesCount, comments: data.reviewsCount } : deal,
    [data, deal],
  );

  return (
    <DealsListCard
      deal={enriched}
      liked={reaction.liked}
      onToggleLike={reaction.toggle}
      onOpenComments={onOpenComments}
      onOpenDetail={onOpenDetail}
    />
  );
}

/** The featured card, wired to the same real like toggle as the rows. */
function FeaturedDealCard({
  deal,
  onOpenComments,
  onOpenDetail,
}: {
  deal: FeaturedDealOfDay;
  onOpenComments: (id: string) => void;
  onOpenDetail: (id: string) => void;
}) {
  const { data } = useDealEngagement(deal.id);
  const reaction = useDealReaction(deal.id);
  const enriched = useMemo(
    () =>
      data ? { ...deal, likes: data.likesCount, comments: data.reviewsCount } : deal,
    [data, deal],
  );
  return (
    <FeaturedDealOfDayCard
      deal={enriched}
      liked={reaction.liked}
      onToggleLike={reaction.toggle}
      onOpenComments={onOpenComments}
      onOpenDetail={onOpenDetail}
    />
  );
}

/** The offers feed (all pages), per-deal engagement, and the bell badge. */
const DEALS_REFRESH_KEYS = [['offers'], ['notifications']];

export function DealsDiscoveryScreen({
  variant = 'featured',
  onOpenFilters,
  onOpenDeal,
  onOpenLocationSelect,
  onUseCurrentLocation,
  onOpenNotifications,
  onOpenScan,
  onOpenAccount,
}: DealsDiscoveryScreenProps) {
  const [viewMode, setViewMode] = useState<DealsViewMode>('grid');
  // Same search hook as Home, so both feeds share one debounce, one request
  // shape and one empty state.
  const search = useSearch();
  const {
    feed: { featured: featuredDealOfDay, list: dealsList, grid: dealsGrid },
    isLoading,
    isError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = usePublicOffersFeed();
  const [commentsDealId, setCommentsDealId] = useState<string | null>(null);

  const openComments = useCallback((id: string) => setCommentsDealId(id), []);

  // Only the cards that expose a comment count can open the sheet; the grid
  // card has no engagement row, so it is not a source here.
  const commentsDeal = useMemo(() => {
    if (commentsDealId === featuredDealOfDay?.id) {
      return featuredDealOfDay;
    }
    return dealsList.find(deal => deal.id === commentsDealId) ?? null;
  }, [commentsDealId, dealsList, featuredDealOfDay]);
  // Same navbar, same targeting behaviour as Home — only the overline differs.
  const refresh = usePullToRefresh(DEALS_REFRESH_KEYS);
  const targeting = useConsumerTargeting({
    title: isFeaturedTitle(variant),
    onOpenLocationSelect: onOpenLocationSelect ?? (() => undefined),
    onUseCurrentLocation,
    onPressScan: onOpenScan,
    onPressNotifications: onOpenNotifications,
    onPressAvatar: onOpenAccount,
  });

  const openFilters = useCallback(() => {
    onOpenFilters();
  }, [onOpenFilters]);

  const isFeatured = variant === 'featured';
  const feedCount = viewMode === 'list' ? dealsList.length : dealsGrid.length;
  const isEmpty = !isLoading && !isError && dealsList.length === 0;

  return targeting.renderChrome(
    <>
      <ScrollView
        contentContainerClassName="px-6 pb-16 pt-4 gap-4"
        showsVerticalScrollIndicator={false}
        refreshControl={refresh.refreshControl}
      >
        <HomeSearchBar
          variant={isFeatured ? 'outlined' : 'default'}
          placeholder={
            isFeatured
              ? strings.deals.searchPlaceholderDots
              : strings.home.searchPlaceholder
          }
          filterLabel={isFeatured ? strings.deals.filters : strings.home.filter}
          onFilterPress={openFilters}
          value={search.query}
          onChangeText={search.setQuery}
        />

        {search.active ? (
          <SearchResults search={search} onOpenDeal={onOpenDeal} />
        ) : (
          <>
            {isFeatured ? (
              <View className="flex-col gap-2">
                <View className="flex-row items-center justify-between">
                  <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
                    <Icon name="fire" size={18} color={colors.primary} />
                    <VemtapText className="font-sans-bold text-label-sm uppercase tracking-wider text-text-secondary">
                      {strings.deals.featuredEyebrow}
                    </VemtapText>
                  </View>
                  {featuredDealOfDay?.specialPromo ? (
                    <View className="rounded-full bg-badge-discount-bg px-2 py-0.5">
                      <VemtapText className="font-sans-bold text-caption text-badge-discount-text">
                        {featuredDealOfDay.specialPromo}
                      </VemtapText>
                    </View>
                  ) : null}
                </View>
                {featuredDealOfDay ? (
                  <FeaturedDealCard
                    deal={featuredDealOfDay}
                    onOpenComments={openComments}
                    onOpenDetail={onOpenDeal}
                  />
                ) : null}
              </View>
            ) : null}

            {isError ? (
              <View className="rounded-2xl bg-surface-container-low p-4">
                <VemtapText tone="error" accessibilityRole="alert">
                  {strings.common.error}
                </VemtapText>
              </View>
            ) : null}

            {isEmpty ? (
              <View className="rounded-2xl bg-surface-container-low px-4 py-8">
                <VemtapText className="text-text-primary text-center text-heading-sm">
                  {strings.featuredDeals.emptyTitle}
                </VemtapText>
                <VemtapText className="mt-1 text-center text-caption text-text-secondary">
                  {strings.featuredDeals.emptyBody}
                </VemtapText>
              </View>
            ) : null}

            <View className="flex-col gap-3">
              <DealsResultsRow
                mode={viewMode}
                onChangeMode={setViewMode}
                variant={variant}
                count={feedCount}
                countLabel={
                  isFeatured && viewMode === 'list'
                    ? strings.deals.dealsInFound(18)
                    : undefined
                }
              />

              {viewMode === 'list' ? (
                <View className="flex-col gap-4">
                  {dealsList.map(deal => (
                    <DealsListRow
                      key={deal.id}
                      deal={deal}
                      onOpenComments={openComments}
                      onOpenDetail={onOpenDeal}
                    />
                  ))}
                </View>
              ) : (
                <TwoColumnGrid
                  items={dealsGrid}
                  keyExtractor={deal => deal.id}
                  renderItem={deal => (
                    <DealsGridCard deal={deal} onOpenDetail={onOpenDeal} />
                  )}
                />
              )}

              {hasNextPage ? (
                <Button
                  label={
                    isFetchingNextPage
                      ? strings.deals.loadingMore
                      : strings.deals.loadMore
                  }
                  variant="secondary"
                  loading={isFetchingNextPage}
                  onPress={() => fetchNextPage()}
                />
              ) : null}
            </View>
          </>
        )}
      </ScrollView>
      <DealCommentsSheet
        visible={commentsDeal !== null}
        onClose={() => setCommentsDealId(null)}
        dealTitle={commentsDeal?.title ?? ''}
        merchant={commentsDeal?.merchant ?? ''}
        commentCount={commentsDeal?.comments ?? 0}
        offerId={commentsDeal?.id ?? ''}
      />
    </>,
  );
}
