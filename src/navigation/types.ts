import type { NavigatorScreenParams } from '@react-navigation/native';
import type { BusinessProfileSummary } from '@features/discover/types';
import type { GeoCoords } from '@constants/locations';
import type { IdentityIdType } from '@api/verificationApi';
import type { BillingPeriod } from '@api/subscriptionsApi';

export type { BusinessProfileSummary } from '@features/discover/types';

/**
 * The customer personal flow: a plain pushed stack, not a bottom-tab shell.
 *
 * These screens used to live in a five-tab personal hub with its own bottom
 * navigation (Home · My Deals · Messages · Orders · More). The hub is only ever
 * entered from the Account screen, so the second bar only offered a way to
 * wander into a sibling tab with no route back to the origin. Each entry now
 * pushes one page onto this stack, and its back button pops to Account.
 */
export type PersonalHubParamList = {
  /** The overview also accepts a deep link so deal/booking details stay in this stack. */
  PersonalHome:
    | {
        deepLink?:
          | { screen: 'PersonalClaimedDealPass'; dealId?: string }
          | { screen: 'PersonalBookingDetail'; bookingId?: string };
      }
    | undefined;
  PersonalMyDeals: undefined;
  PersonalMessages: undefined;
  PersonalOrders: undefined;
  PersonalMore: undefined;
  PersonalActivity: undefined;
  PersonalRewards: undefined;
  PersonalReferrals: undefined;
  PersonalAddresses: undefined;
  PersonalSavings: undefined;
  PersonalSaved: undefined;
  PersonalNotifications: undefined;
  PersonalSettings: undefined;
  PersonalEditProfile: undefined;
  PersonalHelpCentre: undefined;
  PersonalClaimedDealPass: { claimId?: string; dealId?: string } | undefined;
  PersonalOrderDetail: { orderId?: string } | undefined;
  PersonalBookingDetail: { bookingId?: string } | undefined;
  PersonalConversation:
    | {
        threadId?: string;
        claimId?: string;
        /** A new chat with a branch the customer has not messaged yet. */
        branchId?: string;
        businessName?: string;
      }
    | undefined;
};

/**
 * Bottom-tab shell for the business-facing app (Overview · Orders · Messages ·
 * Business · More). Each tab owns a stack, so the bottom navigation is the only
 * chrome — detail pages are pushed, never given their own footer.
 */
/**
 * Every screen pushed inside a business tab stack. These deliberately differ
 * from the tab names: a tab and its own root screen sharing a name makes
 * `navigate()` ambiguous, which breaks the Orders <-> Bookings switcher.
 */
export type BusinessStackParamList = {
  BusinessOverviewHome: undefined;
  BusinessOrdersHome: undefined;
  BusinessMessagesHome: undefined;
  BusinessHubHome: undefined;
  BusinessMoreHome: undefined;
  BusinessOrderDetail: { orderId?: string } | undefined;
  /** A booking's own detail; bookings are not orders and 404 on the order screen. */
  BusinessBookingDetail: { bookingId?: string } | undefined;
  BusinessBookings: undefined;
  BusinessPosOrders: undefined;
  /**
   * Business management destinations. Each maps 1:1 to a Stitch screen; the
   * screens that have several design treatments take an optional `layout`.
   */
  BusinessProfilePreview: undefined;
  BusinessEditProfile: undefined;
  /** The owner's own public storefront, as customers see it. */
  BusinessStorefrontPreview: undefined;
  BusinessManagementHub: undefined;
  CentralDealsManagement: { layout?: 'hero' | 'compact' | 'discovery' } | undefined;
  /**
   * Each numbered Stitch design gets its own destination so it has a real back
   * stack entry, while the screen component stays shared (no forked variants).
   * `central_deals_management_1/2/3`.
   */
  DealsFlashRadar: { layout?: 'compact' } | undefined;
  CampaignsDealsManagement: { layout?: 'discovery' } | undefined;
  /** One deal across its branches; `dealGroupId` is the shared group (or offer) id. */
  DealDetailsPerformance: { dealGroupId?: string } | undefined;
  /** Claims and redemptions; opened pre-filtered from a deal or a branch scope. */
  DealRedemptionLedger:
    { dealGroupId?: string; dealName?: string; branchId?: string } | undefined;
  /**
   * The full create-deal wizard, reachable from the hub (Central Deals →
   * Create Deal) so deals collect name/items/discount before launch. Shared
   * with the onboarding `BusinessSetup` stack via the draft store.
   */
  CreateDealStep1: undefined;
  CreateDealStep2: undefined;
  CreateDealStep3: undefined;
  CreateDealStep4: undefined;
  /** Hub product flow after basics & media: pricing → branches → review. */
  ProductPricing: undefined;
  ProductAvailability: undefined;
  ProductReview: undefined;
  ProductImport: undefined;
  CentralCatalogue: { layout?: 'directory' | 'businessHub' } | undefined;
  /** `central_products_services_catalogue_2` — the business-hub treatment. */
  BusinessHubCatalogue: { layout?: 'businessHub' } | undefined;
  ServicesCategories: undefined;
  AddProductBasicsMedia: undefined;
  /** Hub-side service wizard — mirrors the setup stack's service steps. */
  AddServiceBasics: undefined;
  AddServiceDurationPricing: undefined;
  AddServiceAvailabilityRules: undefined;
  ReviewServiceSummary: undefined;
  LocationsBranches: undefined;
  WuseBranchDetails: { branchId?: string } | undefined;
  CustomerCrmDirectory: undefined;
  CustomerProfileDossier: { customerId?: string } | undefined;
  LoyaltyProgramme: undefined;
  LoyaltyRewards: undefined;
  StaffDirectory: undefined;
  InviteStaff: undefined;
  /** Analytics & intelligence surfaces (More hub → Analytics & Intelligence). */
  BusinessCustomerIntelligence: undefined;
  BusinessPerformanceAnalytics: undefined;
  BranchComparison: undefined;
  /** `source` opens on deal reviews or product comments; deals by default. */
  BusinessReviewsReputation: { source?: 'deals' | 'products' } | undefined;
  /** Customer-facing table surfaces, reached from the POS register. */
  CustomerDisplayOrder: { tillId?: string } | undefined;
  CustomerDisplayPayment: { tillId?: string } | undefined;
  CustomerDisplayRating: { tillId?: string; saleId?: string } | undefined;
  SplitTheBill: undefined;
  DigitalEReceipt: { saleId?: string } | undefined;
  /** Account, trust & support surfaces (More hub). */
  /** One chat surface for every thread on the Messages hub. */
  BusinessConversation: { threadId: string } | undefined;
  BusinessNotifications: undefined;
  BusinessSubscriptionBilling: undefined;
  EnterpriseEnquiry: undefined;
  BusinessVerificationTrust: undefined;
  BusinessSupportHelp: undefined;
  BusinessSettings: undefined;
  SwitchToCustomer: undefined;
  /** Growth surfaces (More hub → Marketing & Growth). */
  CampaignsHub: undefined;
  CustomerSegments: undefined;
  BoostEngine: undefined;
  /**
   * VEMTAP Intelligence — the five analytics surfaces share one chrome
   * (`BusinessAnalyticsShell`) and swap content by route.
   */
  BusinessAnalytics: undefined;
  CustomersAnalytics: undefined;
  DealsAnalytics: undefined;
  LocationsAnalytics: undefined;
  PosAnalytics: undefined;
  AnalyticsExportReport: undefined;
  /** Boost wizard (three sequential steps) and its analytics/wallet siblings. */
  BoostGoalAudience:
    { goalId?: string; audienceScope?: string; radiusKm?: string } | undefined;
  BoostBudgetSchedule:
    | {
        goalId?: string;
        audienceScope?: string;
        radiusKm?: string;
        placements?: string[];
      }
    | undefined;
  BoostPreviewPayment:
    { budget?: number; days?: number; dayparting?: boolean } | undefined;
  /**
   * Performance of one boost or promotion campaign. Without an `id` it opens
   * the most recent one of that `kind` (default `boost`).
   */
  BoostPerformance: { kind?: 'boost' | 'promotion'; id?: string } | undefined;
  BoostWallet: undefined;
  /** Create Campaign wizard — one stack entry per step, per AGENTS rule 21. */
  /**
   * Create Campaign wizard. The choices live in `campaignDraftStore` (so any
   * step can save a draft and the review launches it), not in route params.
   */
  CampaignCreateObjective: undefined;
  CampaignCreateContent: undefined;
  CampaignCreateAudience: undefined;
  CampaignCreateSchedule: undefined;
  CampaignCreateBudget: undefined;
  CampaignReviewLaunch: undefined;
  /** Segment surfaces. `SegmentActions` is the shared BottomSheet owner. */
  SegmentActions: { segmentId?: string; segmentName?: string } | undefined;
  /** New segment, or `segmentId` to edit a saved one's rules. */
  CreateCustomSegment: { segmentId?: string } | undefined;
  SegmentAudienceDetails: { segmentId?: string } | undefined;
  /** QR & storefront discovery surfaces (More hub → QR & Storefront Discovery). */
  BusinessQr: undefined;
  LocationQr: undefined;
  VoucherRedeem: { claimId?: string } | undefined;
  BusinessDiscoveryFeed: undefined;
  StoreOrdering: undefined;
  /** Business Network surfaces (More hub → Business Network). */
  BusinessNetworkIntroHub: undefined;
  MyBusinessNetwork: undefined;
  NetworkMilestones: undefined;
  BusinessNetworkInfo: undefined;
  MyReferrals: undefined;
  ReferralDetail: { referralId?: string } | undefined;
  BusinessNetworkDashboard: undefined;
  BusinessClusters: undefined;
  /** `business_more_hub_3` — the operations-dense More hub variant. */
  BusinessMoreHubOperations: undefined;
  /** `pos_home_offline_mode_active` — POS home with the local till offline. */
  PosHomeOfflineMode: undefined;
  /** POS sale flow: branch routing, catalog, cart, tender, receipt, settings. */
  PosBranchTillSwitcher: undefined;
  PosHomeSalesOperations: undefined;
  PosNewSaleCatalog: undefined;
  PosCurrentSaleCart: { ticketId?: string } | undefined;
  PosTenderCheckout: undefined;
  PosSaleCompleted: { saleId?: string; clientRef?: string } | undefined;
  PosReceiptCustomization: undefined;
  /** Customer lookup + dossier, and the till catalogue / shift stock editors. */
  PosCustomerLookupActive: { customerId?: string } | undefined;
  PosCustomerLookupList: undefined;
  PosCustomerLookupLoyalty: { customerId?: string } | undefined;
  PosCustomerDossier: { customerId?: string } | undefined;
  PosProductsInventory: undefined;
  PosProductShiftStockStatus: { itemId?: string } | undefined;
  /** Shift/receipt ledgers, transaction detail, and the offline + sync surfaces. */
  PosTransactionsLedgerShift: undefined;
  PosTransactionsLedgerReceipts: undefined;
  PosTransactionDetails: { receiptId?: string } | undefined;
  PosOfflineCheckoutTerminal: undefined;
  PosOfflineBufferQueue: undefined;
  PosSyncReconciliation: undefined;
  /** Guest-facing public POS menu, cart and live tracking, plus the KDS stream. */
  PublicPosOrderMenu: { branchId?: string; tableNumber?: string } | undefined;
  PublicPosCartReview: { branchId?: string; tableNumber?: string } | undefined;
  PublicPosOrderTracking: { trackingToken?: string } | undefined;
  MerchantPosKitchenStream: undefined;
  /** Owner-only register configuration: settings hub, hardware, tax, security. */
  PosGeneralSettings: undefined;
  PaymentHardwareSetup: undefined;
  TaxesSurcharges: undefined;
  StaffPermissionsPasscodes: undefined;
};

/**
 * The five bottom-tab destinations. Each accepts nested
 * `NavigatorScreenParams<BusinessStackParamList>` so a sibling tab can switch
 * tab and push a screen in a single `navigate()` call. Referencing the stack
 * list (rather than the combined list) keeps the types from being circular.
 */
export type BusinessTabRootParamList = {
  BusinessOverview: NavigatorScreenParams<BusinessStackParamList> | undefined;
  BusinessOrders: NavigatorScreenParams<BusinessStackParamList> | undefined;
  BusinessMessages: NavigatorScreenParams<BusinessStackParamList> | undefined;
  BusinessHub: NavigatorScreenParams<BusinessStackParamList> | undefined;
  BusinessMore: NavigatorScreenParams<BusinessStackParamList> | undefined;
};

export type BusinessTabParamList = BusinessTabRootParamList & BusinessStackParamList;

export type BusinessSetupStackParamList = {
  BusinessSetupGate: undefined;
  BusinessIntroduction: undefined;
  BusinessProfileBasicInfo: undefined;
  BusinessProfileBranding: undefined;
  BusinessProfileContactChannels: undefined;
  /**
   * Create vs confirm is chosen from the session, not a param. `fromGate`
   * means the owner arrived from the wizard's entry gate, so success resets
   * to BusinessIntroduction instead of continuing to BusinessLocation.
   */
  BusinessAccountCredentials: { fromGate?: boolean; ref?: string } | undefined;
  BusinessAccountOtp: { fromGate?: boolean } | undefined;
  BusinessAccountResetPin: { fromGate?: boolean } | undefined;
  BusinessLocation: undefined;
  BusinessLocations: undefined;
  /** `branchId` edits that branch; omitted adds a new one. */
  AddBranchLocation: { branchId?: string } | undefined;
  AddProductsOrServices: undefined;
  AddServiceBasics: undefined;
  AddServiceDurationPricing: undefined;
  AddServiceAvailabilityRules: undefined;
  ReviewServiceSummary: undefined;
  ServicePublished: undefined;
  AddProductLocationPricing: undefined;
  AddProductBasics: undefined;
  AddProductPricingVariants: undefined;
  AddProductBranchAvailability: undefined;
  ReviewProductSummary: undefined;
  ProductPublished: undefined;
  ProductMakeDeal: undefined;
  CreateDealAutoImported: undefined;
  CreateDealStep1: undefined;
  CreateDealStep2: undefined;
  CreateDealStep3: undefined;
  CreateDealStep4: undefined;
  BusinessQrReady: undefined;
  VerifyYourBusiness: undefined;
  VerifyYourIdentity: undefined;
  IdVerification: { idType: IdentityIdType } | undefined;
  IdVerificationSuccess: undefined;
  IdVerificationNeedsReview: undefined;
  BusinessRegistration: undefined;
  CacVerification: undefined;
  UnregisteredBusiness: undefined;
  CacVerificationSuccess: undefined;
  VerificationInProgress: undefined;
  YouReVerified: undefined;
  BusinessVerificationStatusCenter: undefined;
  FreeTrialConfirmation: { planId?: string } | undefined;
  BusinessPlanTrialOverview: undefined;
  TrialActiveStatus: undefined;
  SubscribeNowPayment: { planId?: string } | undefined;
  PaymentSuccessVemtapGrowth:
    | {
        planId: string;
        billingPeriod: BillingPeriod;
        reference?: string;
        pending?: boolean;
      }
    | undefined;
  TrialEndingRenewGrowth: undefined;
  TrialExpiredReactivate: undefined;
  VemtapAddOns: undefined;
};

export type RootStackParamList = {
  AuthStack: undefined;
  AppStack: NavigatorScreenParams<AppStackParamList> | undefined;
  Onboarding: undefined;
  LocationPermission: undefined;
  DealDetail: { dealId: string };
  BusinessSetup: NavigatorScreenParams<BusinessSetupStackParamList> | undefined;
  BusinessTabs: NavigatorScreenParams<BusinessTabParamList> | undefined;
};

export type AuthStackParamList = {
  Welcome: undefined;
  StartVemtap: undefined;
  SignIn: undefined;
  TwoFactorChallenge: {
    challengeToken: string;
    email?: string;
    expiresAt?: string;
  };
  Register: { ref?: string } | undefined;
  VerifyEmail: { email: string; referralCode?: string };
  ProfileSetup: { email: string; code: string; referralCode?: string };
  ForgotPin: undefined;
  LocationPermission: undefined;
  ManualLocationSearch: undefined;
  LocationConfirmation: {
    area?: string;
    /** GPS position the district was snapped from; absent for a manual pick. */
    coords?: GeoCoords;
  };
  DiscoveringNearbyDeals: undefined;
};

/**
 * One customer booking, carried across the schedule → checkout → confirmed
 * screens.
 *
 * Only `branchId`/`itemId`/`date`/`time`/`notes` are what `POST /bookings`
 * accepts, so those are the fields that actually reach the server. The
 * remaining three are display context the entry point already had (a saved
 * row's merchant, a profile's branch name) and that nothing else can fetch —
 * `GET /public/catalogue/items/:id` returns the item alone, with no branch or
 * business attached. They are never used to compute a price or a slot.
 */
export type BookingDraft = {
  /** Catalogue item uuid — `CreateBookingDto.itemId`. */
  itemId?: string;
  /** Branch uuid the slot belongs to; required to book. */
  branchId?: string;
  /** `YYYY-MM-DD`; empty until the date strip picks one. */
  date: string;
  /** `HH:mm` on the server's 30-minute grid; empty until a slot is picked. */
  time: string;
  notes: string;
  businessName?: string;
  branchName?: string;
};

export interface OrderDraftLine {
  itemId: string;
  name: string;
  image?: string | null;
  /** The price the app showed; the server re-prices every line. */
  unitPrice: number;
  quantity: number;
}

/** A pickup order at one branch: one product from its page, or a reorder. */
export interface OrderDraft {
  branchId: string;
  businessName?: string;
  branchName?: string;
  items: OrderDraftLine[];
  instructions: string;
}

export type AppStackParamList = {
  Tabs: NavigatorScreenParams<MainTabParamList> | undefined;
  /**
   * District selection, shared by the Home and Deals navbars. It lives on the
   * root stack so both consumer tabs reach one registration by bubbling,
   * rather than each tab declaring its own copy (AGENTS rule 21). It renders the
   * same component the signup flow registers as `ManualLocationSearch`.
   */
  LocationSelect: { currentArea?: string } | undefined;
  Profile: undefined;
  Settings: undefined;
  DealDetail: { dealId: string };
  DealTermsConditions: { dealId: string };
  HowToClaim: { dealId: string };
  DealClaimedSuccess: {
    dealId: string;
    /**
     * The claim code the API issued. Absent for the app's fictional deals, which
     * have no server-side claim — the success screen then omits the code rather
     * than showing a placeholder.
     */
    claimCode?: string;
  };
  GiftDealSentSuccess: {
    dealId: string;
    recipient: {
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
    };
  };
  DealFilters: undefined;
  ScanQr: undefined;
  /**
   * A catalogue product, by uuid. `branchId` prices it for that branch; the two
   * names are display context from the list that opened it, since the item
   * payload carries neither.
   */
  ProductDetail: {
    productId: string;
    branchId?: string;
    businessName?: string;
    branchName?: string;
  };
  /** A branch's products, opened from a live business profile. */
  BusinessProducts: {
    branchId: string;
    businessName?: string;
    branchName?: string;
  };
  /** A pickup order for one product at one branch, built on ProductDetail. */
  OrderCheckout: { draft?: OrderDraft } | undefined;
  /** The order the server just created; `total` is the server's figure. */
  OrderPlaced:
    | {
        orderId: string;
        orderNumber: string;
        total: number;
        itemCount: number;
        businessName?: string;
        branchName?: string;
      }
    | undefined;
  /**
   * One catalogue service.
   *
   * `serviceId` is the item uuid (`GET /public/catalogue/items/:id` runs it
   * through ParseUUIDPipe, so the bundled Glow & Serenity mock ids resolve to
   * a 400 rather than a profile). `branchId` is what makes the screen bookable
   * — availability and `POST /bookings` are both branch-scoped — and the two
   * names are display context carried from the list that opened it, since the
   * item payload has neither.
   */
  ServiceDetail: {
    serviceId: string;
    branchId?: string;
    businessName?: string;
    branchName?: string;
  };
  ScheduleAppointment: { draft?: BookingDraft } | undefined;
  BookingCheckout: { draft?: BookingDraft } | undefined;
  /** `bookingId` is the uuid of the booking the checkout just created. */
  BookingConfirmed: { draft?: BookingDraft; bookingId?: string } | undefined;
};

export type HomeStackParamList = {
  HomeFeed: undefined;
  DealsDiscovery: undefined;
  /** "See All" on the Home Featured Deals section. */
  HomeFeaturedDeals: { area?: string; radiusKm?: number } | undefined;
};

export type DiscoverStackParamList = {
  DiscoverHome: undefined;
  BusinessProfile:
    | {
        /** Fictional Discover business, resolved from the bundled data. */
        business: BusinessProfileSummary;
      }
    | {
        /**
         * A real merchant's 9-character code, as carried by a live offer. The
         * profile is then fetched from `GET /public/businesses/code/:code`
         * instead of read from the bundled summaries.
         */
        code: string;
      };
};

export type AccountStackParamList = {
  AccountHome: undefined;
  /**
   * The personal flow is a nested stack inside the Account tab, not a root
   * sibling. Mounting it here is what keeps the consumer bottom navigation
   * (Home · Deals · Business · Account) visible on every personal page.
   */
  PersonalHub: NavigatorScreenParams<PersonalHubParamList> | undefined;
  AccountDashboard: undefined;
  MyDeals: undefined;
  OrdersBookings: undefined;
  Messages: undefined;
  More: undefined;
  HelpCentre: undefined;
  Activity: undefined;
  Rewards: undefined;
  SavingsHistory: undefined;
  AccountSettings: undefined;
  EditProfile: undefined;
  ClaimedDealPass: { claimId?: string; dealId?: string } | undefined;
  OrderDetail: { orderId?: string } | undefined;
  BookingDetail: { bookingId?: string } | undefined;
  Conversation: { threadId?: string; claimId?: string } | undefined;
};

export type MainTabParamList = {
  Home: NavigatorScreenParams<HomeStackParamList> | undefined;
  Deals: undefined;
  Discover: NavigatorScreenParams<DiscoverStackParamList> | undefined;
  Saved: undefined;
  Account: NavigatorScreenParams<AccountStackParamList> | undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
