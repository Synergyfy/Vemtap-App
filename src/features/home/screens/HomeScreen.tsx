import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { cssInterop } from 'nativewind';
import { HomeSearchBar } from '@components/home/HomeSearchBar';
import { LiveNearbyListCard, useEnriched } from '@components/home/LiveNearbyListCard';
import { CategoryChips } from '@components/home/CategoryChips';
import { SectionHeader } from '@components/home/SectionHeader';
import { FeaturedDealsRail } from '@components/home/FeaturedDealsRail';
import { NearbyDealGridCard } from '@components/home/NearbyDealGridCard';
import { TrendingDealCard } from '@components/home/TrendingDealCard';
import { BusinessRow } from '@components/home/BusinessRow';
import { PopularProductCard } from '@components/home/PopularProductCard';
import { EnrollmentPrompt } from '@components/home/EnrollmentPrompt';
import { TwoColumnGrid } from '@components/shared/TwoColumnGrid';
import { ViewToggle, type DealsViewMode } from '@components/home/ViewToggle';
import { DealCommentsSheet } from '@features/dealDetail/components/DealCommentsSheet';
import { DealShareSheet } from '@features/dealDetail/components/DealShareSheet';
import { strings } from '@constants/strings';
import type { IconName } from '@components/ui/Icon';
import { useConsumerTargeting } from '@features/home/hooks/useConsumerTargeting';
import { usePullToRefresh } from '@hooks/usePullToRefresh';
import { useHomeDeals } from '@features/home/hooks/useHomeDeals';
import { useNearbyBusinesses } from '@features/home/hooks/useNearbyBusinesses';
import { useNearbyProducts } from '@features/home/hooks/useNearbyProducts';
import { useSearch, chipSearchTerm } from '@features/search/hooks/usePublicSearch';
import { SearchResults } from '@features/search/components/SearchResults';
import type { FeaturedDeal, NearbyDeal, TrendingDeal } from '@features/home/types/feed';
import { LoadingState } from '@components/shared/LoadingState';
import { sponsoredTracker } from '@services/sponsoredTracker';
import { useTopOnlyBounce } from '@hooks/useTopOnlyBounce';
import { EmptyState } from '@components/shared/EmptyState';

cssInterop(View, { className: 'style' });
cssInterop(Pressable, { className: 'style' });
cssInterop(ScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});

export interface HomeScreenProps {
  onOpenDiscover?: () => void;
  onOpenDeal?: (dealId: string) => void;
  onOpenBusinessSetup?: () => void;
  /** Deals tab — the full deal list behind the Featured and Trending sections. */
  onOpenDealsTab?: () => void;
  /** Discover tab — the browse surface behind the Businesses and Products sections. */
  onOpenDiscoverTab?: () => void;
  /** Featured Deals screen behind the Featured section's "See All" link. */
  onOpenFeaturedDeals?: () => void;
  /** Location-selection page behind the navbar district name. */
  onOpenLocationSelect?: () => void;
  /** Shared deals filter sheet behind the search bar's filter icon. */
  onOpenFilters?: () => void;
  /** Bell action on the shared navbar; owned by the tab shell. */
  onOpenNotifications?: () => void;
  /** QR scanner action on the shared navbar; owned by the tab shell. */
  onOpenScan?: () => void;
  /** Avatar action on the shared navbar. */
  onOpenAccount?: () => void;
  /** Manual district search behind the sheet's "Or Select / Search District" row. */
  onSearchArea?: () => void;
  /** Device-location request behind the sheet's auto-detect row. */
  onUseCurrentLocation?: () => void;
  /** Opens a product from the "Popular near you" grid. */
  onOpenProduct?: (productId: string) => void;
}

/**
 * One treatment for "this section has nothing yet", shared by every Home
 * section. Each of them used to render a bare header over no content when its
 * data was missing, which read as a broken screen rather than an empty one.
 */
function SectionEmpty({
  icon,
  title,
  description,
}: {
  icon: IconName;
  title: string;
  description: string;
}) {
  return (
    <EmptyState variant="contained" icon={icon} title={title} description={description} />
  );
}

function LiveNearbyGridCard({
  deal,
  onOpenDetail,
}: {
  deal: NearbyDeal;
  onOpenDetail: (id: string) => void;
}) {
  const { deal: enriched, liked, toggleLike } = useEnriched(deal);

  return (
    <NearbyDealGridCard
      deal={{ ...enriched, liked }}
      onToggleLike={toggleLike}
      onOpenDetail={onOpenDetail}
    />
  );
}

function LiveTrendingCard({
  deal,
  onOpenComments,
  onOpenDetail,
}: {
  deal: TrendingDeal;
  onOpenComments: (id: string) => void;
  onOpenDetail: (id: string) => void;
}) {
  const { deal: enriched, liked, toggleLike } = useEnriched(deal);

  return (
    <TrendingDealCard
      deal={{ ...enriched, liked }}
      onToggleLike={toggleLike}
      onOpenComments={onOpenComments}
      onOpenDetail={onOpenDetail}
    />
  );
}

/** Every query Home renders: deals feeds, nearby businesses/products, bell badge. */
const HOME_REFRESH_KEYS = [['offers'], ['businesses'], ['products'], ['notifications']];

export function HomeScreen({
  onOpenDiscover,
  onOpenDeal,
  onOpenBusinessSetup,
  onOpenFilters,
  onOpenDealsTab,
  onOpenDiscoverTab,
  onOpenFeaturedDeals,
  onOpenLocationSelect,
  onOpenNotifications,
  onOpenScan,
  onOpenAccount,
  onSearchArea,
  onUseCurrentLocation,
  onOpenProduct,
}: HomeScreenProps) {
  const [viewMode, setViewMode] = useState<DealsViewMode>('list');
  // One search state serves the bar and the chips below it, so typing and
  // picking a category drive the same request rather than two filters.
  const search = useSearch();
  const { setQuery } = search;
  const allChip = strings.home.categories[0];
  // The active chip mirrors the query: empty input means "All", a term matching
  // a chip lights it up, and anything else lights none of them.
  const activeChip = useMemo(() => {
    const typed = search.query.trim().toLowerCase();
    if (typed === '') return allChip;
    return (
      strings.home.categories.find(
        category => chipSearchTerm(category).toLowerCase() === typed,
      ) ?? ''
    );
  }, [search.query, allChip]);

  const selectChip = useCallback(
    (category: string) => {
      setQuery(category === allChip ? '' : chipSearchTerm(category));
    },
    [setQuery, allChip],
  );
  const [commentsDealId, setCommentsDealId] = useState<string | null>(null);
  const [shareDealId, setShareDealId] = useState<string | null>(null);

  // Real offers, filtered to the active district. The previous version of this
  // screen kept its own copy of the seed data and flipped `liked` in local
  // state, so every card on Home pointed at an id the API has never heard of:
  // likes could not reach the server and tapping a card opened whatever
  // `resolveDeal` fell back to.
  const {
    featured,
    nearby: nearbyDeals,
    trending,
    isLoading,
    isError,
    refetch,
  } = useHomeDeals();

  // Real businesses from the public discovery list. This section used to render
  // the bundled Discover businesses under a "Businesses Around You" heading,
  // which read as live data but was the same fiction as the old deal rows.
  const { data: nearbyBusinesses } = useNearbyBusinesses();
  const { data: nearbyProducts } = useNearbyProducts();

  const openDeal = useCallback((dealId: string) => onOpenDeal?.(dealId), [onOpenDeal]);

  // Promoted cards report their views and taps (the boost's analytics).
  const trackFeatured = useCallback((deal: FeaturedDeal, type: 'impression' | 'tap') => {
    if (deal.campaignId) {
      sponsoredTracker.track({ campaignId: deal.campaignId, offerId: deal.id, type });
    }
  }, []);
  const openFeatured = useCallback(
    (dealId: string) => {
      const deal = featured.find(entry => entry.id === dealId);
      if (deal) trackFeatured(deal, 'tap');
      openDeal(dealId);
    },
    [featured, openDeal, trackFeatured],
  );
  const viewFeatured = useCallback(
    (deal: FeaturedDeal) => trackFeatured(deal, 'impression'),
    [trackFeatured],
  );

  const openComments = useCallback((dealId: string) => setCommentsDealId(dealId), []);

  const openShare = useCallback((dealId: string) => setShareDealId(dealId), []);

  const allDeals = useMemo(() => [...featured, ...nearbyDeals], [featured, nearbyDeals]);

  const shareDeal = useMemo(
    () => [...allDeals, ...trending].find(deal => deal.id === shareDealId) ?? null,
    [allDeals, trending, shareDealId],
  );

  // Same navbar + targeting behaviour as the Deals feed — one owner, so the two
  // bars can never disagree about the active district or radius.
  const refresh = usePullToRefresh(HOME_REFRESH_KEYS);
  // No dragging past the last card; bounce stays at the top for pull-to-refresh.
  const topOnlyBounce = useTopOnlyBounce();
  const targeting = useConsumerTargeting({
    onOpenLocationSelect: onOpenLocationSelect ?? (() => onSearchArea?.()),
    onUseCurrentLocation,
    onPressScan: onOpenScan,
    onPressNotifications: onOpenNotifications,
    onPressAvatar: onOpenAccount,
  });

  const commentsDeal = useMemo(
    () => [...allDeals, ...trending].find(deal => deal.id === commentsDealId) ?? null,
    [allDeals, trending, commentsDealId],
  );

  return targeting.renderChrome(
    <>
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pb-8 pt-4 gap-6"
        showsVerticalScrollIndicator={false}
        // The navbar and tab bar already own the safe areas; iOS must not add
        // its own insets on top, or the feed scrolls past its last card.
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        refreshControl={refresh.refreshControl}
        {...topOnlyBounce}
      >
        <View className="gap-4">
          {/* Same shared filter page the Deals feed opens, so the two feeds
              cannot drift into separate filtering behaviour. */}
          <HomeSearchBar
            filterLabel={strings.home.filter}
            onFilterPress={onOpenFilters}
            value={search.query}
            onChangeText={search.setQuery}
          />
          <CategoryChips
            categories={strings.home.categories}
            activeCategory={activeChip}
            onChangeCategory={selectChip}
            horizontalGutter={false}
          />
        </View>

        {/* Results replace the sections while a query is typed. The spec has no
            search-results page, so this is a state of this screen rather than a
            screen of its own. */}
        {search.active ? (
          <SearchResults search={search} onOpenDeal={openDeal} />
        ) : (
          <>
            <View className="flex-col gap-3.5">
              <SectionHeader
                title={strings.home.featured}
                badge={strings.home.promoted}
                seeAllLabel={strings.home.seeAll}
                onSeeAll={onOpenFeaturedDeals}
              />
              {isLoading && featured.length === 0 ? (
                <LoadingState label={strings.common.loading} />
              ) : null}
              {featured.length > 0 ? (
                <FeaturedDealsRail
                  deals={featured}
                  onOpenComments={openComments}
                  onShare={openShare}
                  onOpenDetail={openFeatured}
                  onVisibleChange={viewFeatured}
                />
              ) : !isLoading ? (
                <SectionEmpty
                  icon="localOffer"
                  title={strings.home.emptyFeaturedTitle}
                  description={strings.home.emptyFeaturedBody}
                />
              ) : null}
            </View>

            <View className="flex-col gap-3.5">
              <SectionHeader
                title={strings.home.dealsNearYou}
                seeAllLabel={strings.home.seeAll}
                onSeeAll={onOpenDiscover}
              >
                <ViewToggle
                  mode={viewMode}
                  onChange={setViewMode}
                  listLabel={strings.home.listView}
                  gridLabel={strings.home.gridView}
                />
              </SectionHeader>

              {nearbyDeals.length === 0 ? (
                <SectionEmpty
                  icon="nearMe"
                  title={strings.featuredDeals.emptyTitle}
                  description={strings.featuredDeals.emptyBody}
                />
              ) : viewMode === 'list' ? (
                <View className="flex-col gap-3.5">
                  {nearbyDeals.map(deal => (
                    <LiveNearbyListCard
                      key={deal.id}
                      deal={deal}
                      onOpenComments={openComments}
                      onShare={openShare}
                      onOpenDetail={openDeal}
                    />
                  ))}
                </View>
              ) : (
                <TwoColumnGrid
                  items={nearbyDeals}
                  keyExtractor={deal => deal.id}
                  renderItem={deal => (
                    <LiveNearbyGridCard deal={deal} onOpenDetail={openDeal} />
                  )}
                />
              )}
            </View>

            <View className="flex-col gap-3.5">
              <SectionHeader
                title={strings.home.trending}
                emoji="🔥"
                seeAllLabel={strings.home.seeAll}
                onSeeAll={onOpenDealsTab}
              />
              {trending.length === 0 ? (
                <SectionEmpty
                  icon="fire"
                  title={strings.home.emptyTrendingTitle}
                  description={strings.home.emptyTrendingBody}
                />
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  className="-mx-6 grow-0"
                  contentContainerClassName="px-6 gap-3.5 pb-2"
                >
                  {trending.map(deal => (
                    <LiveTrendingCard
                      key={deal.id}
                      deal={deal}
                      onOpenComments={openComments}
                      onOpenDetail={openDeal}
                    />
                  ))}
                </ScrollView>
              )}
            </View>

            <View className="flex-col gap-3.5">
              <SectionHeader
                title={strings.home.businessesAround}
                seeAllLabel={strings.home.seeAll}
                onSeeAll={onOpenDiscoverTab}
              />
              {nearbyBusinesses?.length ? (
                <View className="flex-col gap-3">
                  {nearbyBusinesses.map(business => (
                    <BusinessRow key={business.id} business={business} />
                  ))}
                </View>
              ) : (
                <SectionEmpty
                  icon="storefront"
                  title={strings.home.noBusinessesTitle}
                  description={strings.home.noBusinessesBody}
                />
              )}
            </View>

            <View className="flex-col gap-3.5">
              <SectionHeader
                title={strings.home.popularNearYou}
                seeAllLabel={strings.home.seeAll}
                onSeeAll={onOpenDiscoverTab}
              />
              {nearbyProducts?.length ? (
                <TwoColumnGrid
                  items={nearbyProducts}
                  keyExtractor={product => product.id}
                  renderItem={product => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={product.title}
                      onPress={() => onOpenProduct?.(product.id)}
                      className="active:opacity-80"
                    >
                      <PopularProductCard product={product} />
                    </Pressable>
                  )}
                />
              ) : (
                <SectionEmpty
                  icon="shoppingBag"
                  title={strings.home.emptyProductsTitle}
                  description={strings.home.emptyProductsBody}
                />
              )}
            </View>

            {isError ? (
              <EmptyState
                variant="contained"
                icon="cloudOff"
                title={strings.common.error}
                actionLabel={strings.common.retry}
                onAction={refetch}
              />
            ) : null}

            <EnrollmentPrompt onOpenBusinessSetup={onOpenBusinessSetup} />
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
      {shareDeal ? (
        <DealShareSheet
          visible
          onClose={() => setShareDealId(null)}
          deal={{
            id: shareDeal.id,
            image: shareDeal.image,
            merchant: shareDeal.merchant,
            title: shareDeal.title,
            price: shareDeal.price,
            priceWas: shareDeal.priceWas,
            save: `Save ${shareDeal.priceWas}`,
            badge: shareDeal.badge,
          }}
          shareUrl={`https://vemtap.com/deals/${shareDeal.id}`}
        />
      ) : null}
    </>,
  );
}
