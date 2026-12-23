import React, { useMemo } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { cssInterop } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RegistrationHeader } from '@components/auth/RegistrationHeader';
import { EmptyState } from '@components/shared/EmptyState';
import { showToast } from '@components/shared/toast';
import { Button } from '@components/ui/Button';
import { Icon } from '@components/ui/Icon';
import { VemtapText } from '@components/ui/Text';
import {
  OrderNotesField,
  QuantityStepper,
} from '@features/order/components/OrderComponents';
import { strings } from '@constants/strings';
import { useCart, type CartLine } from '@store/cartStore';
import type { OrderDraft } from '@navigation/types';
import { formatCurrency } from '@utils/formatters';
import { colors } from '@theme/colors';

cssInterop(View, { className: 'style' });
cssInterop(Pressable, { className: 'style' });
cssInterop(Image, { className: 'style' });
cssInterop(ScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});
cssInterop(SafeAreaView, { className: 'style' });

const copy = strings.consumerCart;

interface BranchGroup {
  branchId: string;
  businessName?: string;
  branchName?: string;
  lines: CartLine[];
  subtotal: number;
  count: number;
}

export interface ConsumerCartScreenProps {
  onBack?: () => void;
  onBrowseDeals?: () => void;
  onBrowseStores?: () => void;
  onCheckout: (draft: OrderDraft) => void;
}

/**
 * Multi-item consumer cart grouped by branch, handing off a full `OrderDraft`
 * to `OrderCheckoutScreen` for the selected branch.
 */
export function ConsumerCartScreen({
  onBack,
  onBrowseDeals,
  onBrowseStores,
  onCheckout,
}: ConsumerCartScreenProps) {
  const cart = useCart();

  const groups = useMemo<BranchGroup[]>(() => {
    const map = new Map<string, BranchGroup>();
    for (const line of cart.lines) {
      const existing = map.get(line.branchId);
      if (existing) {
        existing.lines.push(line);
        existing.subtotal += line.unitPrice * line.quantity;
        existing.count += line.quantity;
      } else {
        map.set(line.branchId, {
          branchId: line.branchId,
          businessName: line.businessName,
          branchName: line.branchName,
          lines: [line],
          subtotal: line.unitPrice * line.quantity,
          count: line.quantity,
        });
      }
    }
    return Array.from(map.values());
  }, [cart.lines]);

  const checkoutBranch = (group: BranchGroup) => {
    const lineNotes = group.lines.map(line => line.instructions?.trim()).filter(Boolean);
    const instructions = [cart.note.trim(), ...lineNotes].filter(Boolean).join(' • ');
    onCheckout({
      branchId: group.branchId,
      businessName: group.businessName,
      branchName: group.branchName,
      items: group.lines.map(line => ({
        itemId: line.itemId,
        name: line.name,
        image: line.image ?? null,
        unitPrice: line.unitPrice,
        quantity: line.quantity,
      })),
      instructions,
    });
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <RegistrationHeader
        title={copy.title}
        onBack={() => onBack?.()}
        rightSlot={
          cart.count > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.clear}
              onPress={() => {
                cart.clear();
                showToast(copy.cleared, 'info');
              }}
              className="rounded-full px-3 py-1.5 active:bg-surface-container"
            >
              <VemtapText variant="labelSm" tone="error" className="font-sans-semibold">
                {copy.clear}
              </VemtapText>
            </Pressable>
          ) : undefined
        }
      />

      {cart.count === 0 ? (
        <View className="flex-1 justify-center gap-3 px-6">
          <EmptyState
            icon="shoppingBag"
            title={copy.emptyTitle}
            description={copy.emptyBody}
            actionLabel={onBrowseDeals ? copy.browseDeals : undefined}
            onAction={onBrowseDeals}
          />
          {onBrowseStores ? (
            <Button
              label={copy.browseStores}
              variant="secondary"
              size="sm"
              onPress={onBrowseStores}
            />
          ) : null}
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-4 px-6 pb-10 pt-3"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <VemtapText variant="caption" tone="secondary">
            {copy.itemsCount(cart.count)}
          </VemtapText>

          {groups.map(group => {
            const heading =
              [group.businessName, group.branchName].filter(Boolean).join(' • ') ||
              strings.orderCheckout.pickupTitle;
            return (
              <View
                key={group.branchId}
                className="gap-3 rounded-card bg-surface p-4 shadow-sm"
              >
                <View className="flex-row items-center gap-2 border-b border-border pb-2.5">
                  <Icon name="storefront" size={18} color={colors.primary} />
                  <VemtapText
                    variant="labelMd"
                    className="min-w-0 flex-1 font-sans-semibold"
                    numberOfLines={1}
                  >
                    {heading}
                  </VemtapText>
                </View>

                {group.lines.map(line => (
                  <View
                    key={`${line.branchId}:${line.itemId}`}
                    className="flex-row gap-3 border-b border-border/60 pb-3 last:border-b-0 last:pb-0"
                  >
                    <View className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-container-low">
                      {line.image ? (
                        <Image
                          source={{ uri: line.image }}
                          className="h-full w-full"
                          resizeMode="cover"
                        />
                      ) : (
                        <View className="h-full w-full items-center justify-center">
                          <Icon
                            name="shoppingBag"
                            size={22}
                            color={colors.textTertiary}
                          />
                        </View>
                      )}
                    </View>
                    <View className="min-w-0 flex-1 gap-1">
                      <View className="flex-row items-start justify-between gap-2">
                        <VemtapText
                          variant="labelMd"
                          className="min-w-0 flex-1 font-sans-semibold"
                          numberOfLines={1}
                        >
                          {line.name}
                        </VemtapText>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${line.name}`}
                          onPress={() => {
                            cart.remove(line.itemId, line.branchId);
                            showToast(copy.removed(line.name), 'info');
                          }}
                          hitSlop={8}
                        >
                          <Icon name="close" size={18} color={colors.textTertiary} />
                        </Pressable>
                      </View>
                      {line.instructions ? (
                        <VemtapText variant="caption" tone="tertiary" numberOfLines={1}>
                          {line.instructions}
                        </VemtapText>
                      ) : null}
                      <View className="mt-1 flex-row items-center justify-between gap-2">
                        <VemtapText variant="labelMd" className="font-sans-bold">
                          {formatCurrency(line.unitPrice * line.quantity)}
                        </VemtapText>
                        <QuantityStepper
                          value={line.quantity}
                          onChange={next => {
                            if (next > line.quantity) {
                              cart.increment(line.itemId, line.branchId);
                            } else if (next < line.quantity) {
                              cart.decrement(line.itemId, line.branchId);
                            }
                          }}
                        />
                      </View>
                    </View>
                  </View>
                ))}

                <View className="flex-row items-center justify-between pt-1">
                  <VemtapText variant="labelSm" tone="secondary">
                    {copy.branchSubtotal(group.count)}
                  </VemtapText>
                  <VemtapText variant="headingSm" className="font-sans-bold">
                    {formatCurrency(group.subtotal)}
                  </VemtapText>
                </View>

                <Button
                  label={copy.checkoutBranch}
                  size="sm"
                  onPress={() => checkoutBranch(group)}
                  rightIcon={
                    <Icon name="arrowForward" size={18} color={colors.surface} />
                  }
                />
              </View>
            );
          })}

          <View className="gap-1.5 rounded-card bg-surface p-4 shadow-sm">
            <VemtapText variant="labelSm" tone="secondary">
              {copy.noteLabel}
            </VemtapText>
            <OrderNotesField value={cart.note} onChangeText={cart.setNote} />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
