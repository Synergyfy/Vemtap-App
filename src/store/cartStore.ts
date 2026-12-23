import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '@store/authStore';

export interface CartLine {
  itemId: string;
  name: string;
  image?: string | null;
  unitPrice: number;
  quantity: number;
  branchId: string;
  businessName?: string;
  branchName?: string;
  instructions?: string;
}

export type CartItemInput = Omit<CartLine, 'quantity'>;

interface UserCartBucket {
  lines: CartLine[];
  note: string;
}

const EMPTY_BUCKET: UserCartBucket = { lines: [], note: '' };

interface CartStoreState {
  buckets: Record<string, UserCartBucket>;
  addItem: (userKey: string, item: CartItemInput, quantity?: number) => void;
  increment: (userKey: string, itemId: string, branchId: string) => void;
  decrement: (userKey: string, itemId: string, branchId: string) => void;
  removeItem: (userKey: string, itemId: string, branchId: string) => void;
  clearBranch: (userKey: string, branchId: string) => void;
  clearAll: (userKey: string) => void;
  setNote: (userKey: string, note: string) => void;
}

function sameLine(line: CartLine, itemId: string, branchId: string): boolean {
  return line.itemId === itemId && line.branchId === branchId;
}

function updateBucket(
  state: CartStoreState,
  userKey: string,
  updater: (bucket: UserCartBucket) => UserCartBucket,
): Partial<CartStoreState> {
  const current = state.buckets[userKey] ?? EMPTY_BUCKET;
  return {
    buckets: {
      ...state.buckets,
      [userKey]: updater(current),
    },
  };
}

export const useCartStore = create<CartStoreState>()(
  persist(
    set => ({
      buckets: {},

      addItem: (userKey, item, quantity = 1) =>
        set(state =>
          updateBucket(state, userKey, bucket => {
            const qty = Math.max(1, Math.round(quantity));
            const existing = bucket.lines.find(line =>
              sameLine(line, item.itemId, item.branchId),
            );
            const lines = existing
              ? bucket.lines.map(line =>
                  sameLine(line, item.itemId, item.branchId)
                    ? {
                        ...line,
                        quantity: line.quantity + qty,
                        instructions: item.instructions ?? line.instructions,
                      }
                    : line,
                )
              : [...bucket.lines, { ...item, quantity: qty }];
            return { ...bucket, lines };
          }),
        ),

      increment: (userKey, itemId, branchId) =>
        set(state =>
          updateBucket(state, userKey, bucket => ({
            ...bucket,
            lines: bucket.lines.map(line =>
              sameLine(line, itemId, branchId)
                ? { ...line, quantity: line.quantity + 1 }
                : line,
            ),
          })),
        ),

      decrement: (userKey, itemId, branchId) =>
        set(state =>
          updateBucket(state, userKey, bucket => ({
            ...bucket,
            lines: bucket.lines
              .map(line =>
                sameLine(line, itemId, branchId)
                  ? { ...line, quantity: line.quantity - 1 }
                  : line,
              )
              .filter(line => line.quantity > 0),
          })),
        ),

      removeItem: (userKey, itemId, branchId) =>
        set(state =>
          updateBucket(state, userKey, bucket => ({
            ...bucket,
            lines: bucket.lines.filter(line => !sameLine(line, itemId, branchId)),
          })),
        ),

      clearBranch: (userKey, branchId) =>
        set(state =>
          updateBucket(state, userKey, bucket => ({
            ...bucket,
            lines: bucket.lines.filter(line => line.branchId !== branchId),
          })),
        ),

      clearAll: userKey =>
        set(state => updateBucket(state, userKey, () => ({ lines: [], note: '' }))),

      setNote: (userKey, note) =>
        set(state => updateBucket(state, userKey, bucket => ({ ...bucket, note }))),
    }),
    {
      name: 'vemtap-consumer-cart',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({ buckets: state.buckets }),
    },
  ),
);

/**
 * Signed-in-user-scoped consumer cart hook. Keeps separate carts per account.
 */
export function useCart() {
  const userKey = useAuthStore(state => state.user?.id ?? 'guest');
  const bucket = useCartStore(state => state.buckets[userKey] ?? EMPTY_BUCKET);
  const addItem = useCartStore(state => state.addItem);
  const increment = useCartStore(state => state.increment);
  const decrement = useCartStore(state => state.decrement);
  const removeItem = useCartStore(state => state.removeItem);
  const clearBranch = useCartStore(state => state.clearBranch);
  const clearAll = useCartStore(state => state.clearAll);
  const setNote = useCartStore(state => state.setNote);

  const count = bucket.lines.reduce((sum, line) => sum + line.quantity, 0);
  const total = bucket.lines.reduce(
    (sum, line) => sum + line.quantity * line.unitPrice,
    0,
  );

  return {
    lines: bucket.lines,
    note: bucket.note,
    count,
    total,
    add: (item: CartItemInput, quantity = 1) => addItem(userKey, item, quantity),
    increment: (itemId: string, branchId: string) => increment(userKey, itemId, branchId),
    decrement: (itemId: string, branchId: string) => decrement(userKey, itemId, branchId),
    remove: (itemId: string, branchId: string) => removeItem(userKey, itemId, branchId),
    clearBranch: (branchId: string) => clearBranch(userKey, branchId),
    clear: () => clearAll(userKey),
    setNote: (note: string) => setNote(userKey, note),
  };
}
