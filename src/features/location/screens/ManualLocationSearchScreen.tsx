import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { cssInterop } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { VemtapText } from '@components/ui/Text';
import { Button } from '@components/ui/Button';
import { Avatar } from '@components/ui/Avatar';
import { Icon } from '@components/ui/Icon';
import { SearchClearButton } from '@components/ui/SearchClearButton';
import { LocationMapView } from '@components/shared/LocationMapView';
import { colors } from '@theme/colors';
import { navbarBottomShadow } from '@theme/shadows';
import { strings } from '@constants/strings';
import { useCurrentUserDisplay } from '@hooks/useCurrentUserDisplay';
import { AREA_OPTIONS, areaCoords, type GeoCoords } from '@constants/locations';
import { nearestArea } from '@utils/geo';
import { requestCurrentLocation } from '@features/location/utils/currentLocation';
import { geocodingApi, type GeocodedSuggestion } from '@api/geocodingApi';
import { IS_API_CONFIGURED } from '@constants/config';
import type { AuthStackParamList } from '@navigation/types';

cssInterop(View, { className: 'style' });
cssInterop(ScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});
cssInterop(SafeAreaView, { className: 'style' });
cssInterop(Pressable, { className: 'style' });
cssInterop(TextInput, { className: 'style' });

type Nav = NativeStackNavigationProp<AuthStackParamList, 'ManualLocationSearch'>;

export interface ManualLocationSearchScreenProps {
  /**
   * Applies the chosen district and leaves the screen. Supplied by the signed-in
   * home flow; when omitted the screen falls back to its own navigator and
   * continues into the signup confirmation step. One component, two shells —
   * the area list and validation cannot drift between them (AGENTS rule 17).
   *
   * `coords` is present only when the district came from a GPS reading, so the
   * host can tell a real position from a hand-picked district and store them
   * accordingly.
   */
  onSelected?: (area: string, coords?: GeoCoords) => void;
  onBack?: () => void;
  /** Suggested district to preselect. */
  initialArea?: string;
}

/**
 * Conversion of stitch_vemtap_design_system/5._manual_location_search/code.html
 */
export function ManualLocationSearchScreen({
  onSelected,
  onBack,
  initialArea = 'Apo',
}: ManualLocationSearchScreenProps = {}) {
  const display = useCurrentUserDisplay();
  const navigation = useNavigation<Nav>();
  const [query, setQuery] = useState(initialArea);
  const [selected, setSelected] = useState(initialArea);
  /** Set when the GPS attempt fails; the district list stays usable throughout. */
  const [locationError, setLocationError] = useState(false);
  const [suggestions, setSuggestions] = useState<GeocodedSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<GeocodedSuggestion | null>(null);
  const [searchError, setSearchError] = useState(false);

  useEffect(() => {
    const text = query.trim();
    if (!IS_API_CONFIGURED) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    if (text.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    if (selectedPlace && text === selectedPlace.label) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    let ignore = false;
    setSearching(true);
    setSearchError(false);
    const timer = setTimeout(() => {
      geocodingApi
        .suggestions(text)
        .then(rows => {
          if (!ignore) setSuggestions(rows);
        })
        .catch(() => {
          if (!ignore) setSearchError(true);
        })
        .finally(() => {
          if (!ignore) setSearching(false);
        });
    }, 350);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [query, selectedPlace]);

  const goBack = useMemo(
    () => onBack ?? (() => navigation.goBack()),
    [navigation, onBack],
  );
  const applyArea = useMemo(
    () =>
      onSelected ??
      ((area: string, coords?: GeoCoords) =>
        navigation.navigate('LocationConfirmation', { area, coords })),
    [navigation, onSelected],
  );

  const onClear = useCallback(() => {
    setSelectedPlace(null);
    setQuery('');
  }, []);

  const onUseCurrent = useCallback(async () => {
    setLocationError(false);

    const result = await requestCurrentLocation();
    if (!result.ok) {
      setLocationError(true);
      return;
    }

    let named = null;
    try {
      if (!IS_API_CONFIGURED) throw new Error('api-not-configured');
      named = await geocodingApi.reverse(result.coords.latitude, result.coords.longitude);
    } catch {
      named = null;
    }
    const area = named?.district || named?.city || nearestArea(result.coords);
    setSelected(area);
    setQuery(area);
    applyArea(area, result.coords);
  }, [applyArea]);

  const onContinue = useCallback(async () => {
    if (!IS_API_CONFIGURED) {
      applyArea(selected);
      return;
    }
    if (selectedPlace) {
      applyArea(
        selectedPlace.district ||
          selectedPlace.addressLine ||
          selectedPlace.city ||
          selectedPlace.label,
        { latitude: selectedPlace.lat, longitude: selectedPlace.lng },
      );
      return;
    }

    const text = query.trim();
    if (text) {
      try {
        const point = await geocodingApi.search(text);
        if (point) {
          applyArea(
            point.district || point.addressLine || point.city || point.label || text,
            { latitude: point.lat, longitude: point.lng },
          );
          return;
        }
        setSearchError(true);
        return;
      } catch {
        setSearchError(true);
        return;
      }
    }
    applyArea(selected);
  }, [applyArea, query, selected, selectedPlace]);

  const ctaLabel = useMemo(
    () =>
      strings.auth.manualContinueWith(
        selectedPlace?.district ||
          selectedPlace?.addressLine ||
          selectedPlace?.city ||
          selected ||
          query.trim(),
      ),
    [query, selected, selectedPlace],
  );

  const mapRegion = useMemo(
    () =>
      selectedPlace
        ? {
            latitude: selectedPlace.lat,
            longitude: selectedPlace.lng,
            latitudeDelta: 0.04,
            longitudeDelta: 0.04,
          }
        : areaCoords(selected),
    [selected, selectedPlace],
  );

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom']}>
      {/* Header */}
      <View
        className="flex-row items-center justify-between bg-surface px-6 pb-3 pt-2"
        style={navbarBottomShadow}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.common.goBack}
          hitSlop={8}
          className="-ml-2 h-11 w-11 items-center justify-center rounded-full active:bg-surface-container-low"
          onPress={goBack}
        >
          <Icon name="backIos" size={22} color={colors.surfaceDark} />
        </Pressable>
        <VemtapText
          accessibilityRole="header"
          variant="headingSm"
          className="max-w-[200px] text-center"
          numberOfLines={1}
        >
          {strings.auth.manualHeader}
        </VemtapText>
        <Avatar uri={display.avatar} name={display.fullName} size="sm" tone="brand" />
      </View>

      <ScrollView
        contentContainerClassName="flex-grow px-6 pb-4 pt-2"
        keyboardShouldPersistTaps="handled"
      >
        {/* Context */}
        <View className="mb-6 gap-1">
          <View className="flex-row items-center gap-1 self-start rounded-full bg-surface-container-high px-2 py-0.5">
            <Icon name="nearMe" size={16} color={colors.primary} />
            <VemtapText className="font-sans-medium text-label-sm text-primary">
              {strings.auth.manualChip}
            </VemtapText>
          </View>
          <VemtapText
            variant="headingXl"
            accessibilityRole="header"
            className="text-heading-xl"
          >
            {strings.auth.manualTitle}
          </VemtapText>
          <VemtapText tone="secondary">{strings.auth.manualSubtitle}</VemtapText>
        </View>

        {/* Search */}
        <View className="mb-4 h-[54px] flex-row items-center gap-2 rounded-xl bg-surface-canvas px-4 shadow-sm">
          <Icon name="search" size={22} color={colors.primary} />
          <TextInput
            value={query}
            onChangeText={value => {
              setSelectedPlace(null);
              setQuery(value);
            }}
            placeholder={strings.auth.manualSearchPlaceholder}
            placeholderTextColor={colors.textTertiary}
            className="h-full flex-1 text-body-md text-text"
            accessibilityLabel={strings.auth.manualSearchPlaceholder}
          />
          {query.length > 0 ? <SearchClearButton onClear={onClear} /> : null}
        </View>

        {/* Live map preview of the selected area (structure from HTML) */}
        <View className="relative mb-6 h-24 overflow-hidden rounded-xl bg-surface-container shadow-sm">
          <LocationMapView
            region={mapRegion}
            style={StyleSheet.absoluteFill}
            scrollEnabled={false}
            zoomEnabled={false}
          />
          <LinearGradient
            colors={['transparent', 'rgba(20, 27, 43, 0.2)', 'rgba(20, 27, 43, 0.75)']}
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View
            className="absolute inset-x-0 bottom-0 flex-row items-end justify-between p-3"
            pointerEvents="none"
          >
            <View className="flex-row items-center gap-1.5">
              <Icon name="explore" size={18} color={colors.primary} />
              <VemtapText className="font-sans-semibold text-label-sm text-white">
                {strings.auth.manualMapCaption}
              </VemtapText>
            </View>
            <View className="rounded-full bg-badge-discount-bg px-2 py-0.5">
              <VemtapText className="font-sans-semibold text-caption text-badge-discount-text">
                {strings.auth.manualOffersBadge}
              </VemtapText>
            </View>
          </View>
        </View>

        {/* Use current location */}
        <Pressable
          accessibilityRole="button"
          className="mb-6 w-full flex-row items-center gap-3 rounded-xl bg-surface-container-low p-3 active:scale-[0.99]"
          onPress={onUseCurrent}
        >
          <View className="h-10 w-10 items-center justify-center rounded-full bg-primary/20 shadow-sm">
            <Icon name="myLocation" size={20} color={colors.primary} />
          </View>
          <View className="min-w-0 flex-1">
            <VemtapText className="text-button-md text-text">
              {strings.auth.manualUseCurrent}
            </VemtapText>
            <VemtapText
              numberOfLines={1}
              accessibilityRole={locationError ? 'alert' : undefined}
              className={`text-caption ${
                locationError ? 'text-error' : 'text-text-secondary'
              }`}
            >
              {locationError
                ? strings.auth.manualUseCurrentError
                : strings.auth.manualUseCurrentSub}
            </VemtapText>
          </View>
          <Icon name="forward" size={20} color={colors.outline ?? '#727786'} />
        </Pressable>

        {/* Suggestions */}
        <View className="mb-2 flex-row items-center justify-between">
          <VemtapText className="font-sans-semibold text-label-sm uppercase tracking-wider text-text-tertiary">
            {strings.auth.manualSuggested}
          </VemtapText>
          <VemtapText className="font-sans-medium text-caption text-primary">
            {strings.auth.manualRegion}
          </VemtapText>
        </View>

        <View
          className="gap-2"
          accessibilityRole="radiogroup"
          accessibilityLabel={strings.auth.manualSuggested}
        >
          {searching ? (
            <VemtapText className="py-3 text-center text-caption text-text-tertiary">
              {strings.auth.manualSearching}
            </VemtapText>
          ) : suggestions.length > 0 ? (
            suggestions.map(place => {
              const label =
                place.label ||
                [place.addressLine, place.district, place.city]
                  .filter(Boolean)
                  .join(', ');
              const isSelected = selectedPlace?.id === place.id;
              return (
                <Pressable
                  key={place.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  className={`flex-row items-center justify-between rounded-xl p-3 active:scale-[0.99] ${
                    isSelected
                      ? 'border-[1.5px] border-primary bg-surface-tint'
                      : 'border-[1.5px] border-transparent bg-surface-canvas shadow-sm'
                  }`}
                  onPress={() => {
                    setSelectedPlace(place);
                    setSelected(
                      place.district || place.addressLine || place.city || place.label,
                    );
                    setQuery(place.label);
                  }}
                >
                  <View className="min-w-0 flex-1 flex-row items-center gap-3">
                    <View
                      className={`h-9 w-9 items-center justify-center rounded-full ${
                        isSelected ? 'bg-primary' : 'bg-surface-container'
                      }`}
                    >
                      <Icon
                        name="locationOn"
                        size={18}
                        color={isSelected ? '#FFFFFF' : (colors.secondary ?? '#4A5E88')}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <VemtapText
                        className={
                          isSelected
                            ? 'font-sans-semibold text-heading-sm text-primary'
                            : 'text-button-md text-text'
                        }
                        numberOfLines={2}
                      >
                        {label}
                      </VemtapText>
                      {place.state ? (
                        <VemtapText
                          numberOfLines={1}
                          className="text-caption text-text-secondary"
                        >
                          {place.state}
                        </VemtapText>
                      ) : null}
                    </View>
                  </View>
                  {isSelected ? (
                    <View className="h-6 w-6 items-center justify-center rounded-full bg-primary">
                      <Icon name="check" size={16} color="#FFFFFF" />
                    </View>
                  ) : null}
                </Pressable>
              );
            })
          ) : searchError ? (
            <VemtapText className="py-3 text-center text-caption text-error">
              {strings.auth.manualNoMatches}
            </VemtapText>
          ) : (
            AREA_OPTIONS.map(area => {
              const isSelected = selected === area.name && !selectedPlace;
              return (
                <Pressable
                  key={area.name}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  className={`flex-row items-center justify-between rounded-xl p-3 active:scale-[0.99] ${
                    isSelected
                      ? 'border-[1.5px] border-primary bg-surface-tint'
                      : 'border-[1.5px] border-transparent bg-surface-canvas shadow-sm'
                  }`}
                  onPress={() => {
                    setSelectedPlace(null);
                    setSelected(area.name);
                    setQuery(area.name);
                  }}
                >
                  <View className="min-w-0 flex-1 flex-row items-center gap-3">
                    <View
                      className={`h-9 w-9 items-center justify-center rounded-full ${
                        isSelected ? 'bg-primary' : 'bg-surface-container'
                      }`}
                    >
                      <Icon
                        name="locationOn"
                        size={18}
                        color={isSelected ? '#FFFFFF' : (colors.secondary ?? '#4A5E88')}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <VemtapText
                        className={
                          isSelected
                            ? 'font-sans-semibold text-heading-sm text-primary'
                            : 'text-button-md text-text'
                        }
                        numberOfLines={1}
                      >
                        {area.name}
                      </VemtapText>
                      <VemtapText
                        numberOfLines={1}
                        className="text-caption text-text-secondary"
                      >
                        {strings.auth.manualAreaSub}
                      </VemtapText>
                    </View>
                  </View>
                  {isSelected ? (
                    <View className="h-6 w-6 items-center justify-center rounded-full bg-primary">
                      <Icon name="check" size={16} color="#FFFFFF" />
                    </View>
                  ) : (
                    <VemtapText className="text-caption text-text-tertiary">
                      {area.distance}
                    </VemtapText>
                  )}
                </Pressable>
              );
            })
          )}
        </View>

        {/* Insight */}
        <View className="mt-4 flex-row items-center gap-3 rounded-xl bg-surface-container-low p-3">
          <View className="h-8 w-8 items-center justify-center rounded-full bg-surface-container-high">
            <Icon name="bolt" size={18} color={colors.primary} />
          </View>
          <View className="min-w-0 flex-1">
            <VemtapText className="font-sans-semibold text-label-sm text-text">
              {strings.auth.manualInsightTitle}
            </VemtapText>
            <VemtapText numberOfLines={1} className="text-caption text-text-secondary">
              {strings.auth.manualInsightBody}
            </VemtapText>
          </View>
        </View>
      </ScrollView>

      {/* Bottom deck */}
      <View className="border-t border-border/40 bg-surface px-6 pb-6 pt-2">
        <Button
          label={ctaLabel}
          rightIcon={<Icon name="arrowForward" size={20} color="#FFFFFF" />}
          onPress={onContinue}
        />
        <View className="mt-2 flex-row items-center justify-center gap-1">
          <VemtapText className="text-center text-caption text-text-secondary">
            {strings.auth.manualOwnVenue}{' '}
          </VemtapText>
          <VemtapText className="font-sans-medium text-caption text-primary">
            {strings.auth.manualSetupVemtap}
          </VemtapText>
          <Icon name="arrowForward" size={12} color={colors.primary} />
        </View>
      </View>
    </SafeAreaView>
  );
}
