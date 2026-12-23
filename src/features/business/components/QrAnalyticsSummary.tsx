import React from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { qrAnalyticsApi, type QrAnalyticsType } from '@api/qrAnalyticsApi';
import { Icon } from '@components/ui/Icon';
import { VemtapText } from '@components/ui/Text';
import { strings } from '@constants/strings';
import { colors } from '@theme/colors';
import { BusinessMetricGrid } from './BusinessAnalyticsPrimitives';
import { BusinessPanel } from './BusinessOpsPrimitives';

const copy = strings.qrAnalytics;

export function QrAnalyticsSummary({
  qrType,
  qrId,
}: {
  qrType: QrAnalyticsType;
  qrId: string;
}) {
  const query = useQuery({
    queryKey: ['qr-analytics', 'summary', qrType, qrId],
    queryFn: () => qrAnalyticsApi.summary(qrType, qrId),
    enabled: Boolean(qrId),
    staleTime: 60_000,
  });

  return (
    <BusinessPanel
      title={copy.title}
      icon="insights"
      badge={copy.allTime}
      badgeTone="brand"
    >
      {query.isPending ? (
        <View className="items-center py-3">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : query.isError ? (
        <View className="gap-2">
          <VemtapText variant="caption" className="text-error">
            {copy.error}
          </VemtapText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.retry}
            onPress={() => query.refetch()}
            className="min-h-9 flex-row items-center justify-center gap-1.5 rounded-field bg-surface-container"
          >
            <Icon name="autorenew" size={15} color={colors.primary} />
            <VemtapText variant="labelSm" className="font-sans-semibold text-primary">
              {copy.retry}
            </VemtapText>
          </Pressable>
        </View>
      ) : (
        <BusinessMetricGrid
          cells={[
            { label: copy.scans, value: String(query.data.scans), icon: 'qrCodeScanner' },
            { label: copy.clicks, value: String(query.data.clicks), icon: 'touchApp' },
            {
              label: copy.uniqueVisitors,
              value: String(query.data.uniqueVisitors),
              icon: 'person',
            },
          ]}
          columns={3}
          variant="bare"
        />
      )}
    </BusinessPanel>
  );
}
