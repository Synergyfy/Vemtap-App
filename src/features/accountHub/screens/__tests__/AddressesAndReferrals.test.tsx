import React from 'react';
import { Alert, Clipboard, Share } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { AddressesScreen } from '@features/accountHub/screens/AddressesScreen';
import { CustomerReferralsScreen } from '@features/accountHub/screens/CustomerReferralsScreen';
import { savedAddressSchema } from '@api/addressesApi';
import { myReferralsSchema } from '@api/referralsApi';
import { strings } from '@constants/strings';
import {
  useAddresses,
  useCreateAddress,
  useDeleteAddress,
  useSetDefaultAddress,
  useUpdateAddress,
} from '@features/accountHub/hooks/useAddresses';
import { useMyReferrals } from '@features/accountHub/hooks/useReferrals';

jest.mock('@features/accountHub/hooks/useAddresses', () => ({
  addressKeys: { all: ['me', 'addresses'] },
  useAddresses: jest.fn(),
  useCreateAddress: jest.fn(),
  useUpdateAddress: jest.fn(),
  useSetDefaultAddress: jest.fn(),
  useDeleteAddress: jest.fn(),
}));

jest.mock('@features/accountHub/hooks/useReferrals', () => ({
  referralKeys: { me: ['referrals', 'me'] },
  useMyReferrals: jest.fn(),
}));

jest.mock('@features/accountHub/hooks/useLoyalty', () =>
  jest
    .requireActual('../../../../../__tests__/helpers/mockCustomerHub')
    .mockLoyaltyModule({ balance: 250 }),
);

jest.mock('react-native-qrcode-svg', () => {
  const { View } = jest.requireActual('react-native');
  const MockQRCode = ({ value }: { value?: string }) => (
    <View testID="referral-qr" accessibilityLabel={value} />
  );
  MockQRCode.displayName = 'MockQRCode';
  return MockQRCode;
});

const mockAddresses = useAddresses as jest.Mock;
const mockCreate = useCreateAddress as jest.Mock;
const mockUpdate = useUpdateAddress as jest.Mock;
const mockSetDefault = useSetDefaultAddress as jest.Mock;
const mockDelete = useDeleteAddress as jest.Mock;
const mockReferrals = useMyReferrals as jest.Mock;

const mutation = () => ({ mutate: jest.fn(), isPending: false });

describe('Phase 1: AddressesScreen and CustomerReferralsScreen', () => {
  beforeEach(() => {
    mockCreate.mockReturnValue(mutation());
    mockUpdate.mockReturnValue(mutation());
    mockSetDefault.mockReturnValue(mutation());
    mockDelete.mockReturnValue(mutation());
  });

  it('parses savedAddressSchema with numeric or string coordinates and defaults', () => {
    const parsed = savedAddressSchema.parse({
      id: 'addr-1',
      label: 'Home',
      line: '12 Aminu Kano Crescent',
      area: 'Wuse II',
      notes: null,
      latitude: '9.0765',
      longitude: 7.4799,
      isDefault: null,
    });
    expect(parsed.latitude).toBeCloseTo(9.0765);
    expect(parsed.longitude).toBeCloseTo(7.4799);
    expect(parsed.isDefault).toBe(false);
    expect(parsed.notes).toBeNull();
  });

  it('parses myReferralsSchema with nullable backend fields', () => {
    const parsed = myReferralsSchema.parse({
      code: null,
      audience: null,
      totalReferrals: null,
      referrals: null,
    });
    expect(parsed).toEqual({
      code: '',
      audience: 'customer',
      totalReferrals: 0,
      referrals: [],
    });
  });

  it('renders saved addresses and creates a new address from the sheet', async () => {
    const createMutate = jest.fn();
    const setDefaultMutate = jest.fn();
    mockCreate.mockReturnValue({ mutate: createMutate, isPending: false });
    mockSetDefault.mockReturnValue({ mutate: setDefaultMutate, isPending: false });
    mockAddresses.mockReturnValue({
      data: [
        {
          id: 'addr-1',
          label: 'Home',
          line: '12 Aminu Kano Crescent',
          area: 'Wuse II',
          notes: 'Blue gate',
          latitude: null,
          longitude: null,
          isDefault: true,
        },
        {
          id: 'addr-2',
          label: 'Office',
          line: '45 Herbert Macaulay Way',
          area: 'CBD',
          notes: null,
          latitude: null,
          longitude: null,
          isDefault: false,
        },
      ],
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });

    const copy = strings.accountScreens.addresses;
    const view = await render(<AddressesScreen />);

    expect(view.getByText('12 Aminu Kano Crescent')).toBeTruthy();
    expect(view.getByText('45 Herbert Macaulay Way')).toBeTruthy();
    expect(view.getByText(copy.defaultBadge)).toBeTruthy();

    await fireEvent.press(view.getByLabelText(copy.setDefaultA11y('Office')));
    expect(setDefaultMutate).toHaveBeenCalledWith('addr-2', expect.any(Object));

    await fireEvent.press(view.getByText(copy.add));
    await fireEvent.changeText(view.getByLabelText(copy.lineLabel), '9 Maitama Close');
    await fireEvent.press(view.getByText(copy.save));
    expect(createMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        label: copy.labels.home,
        line: '9 Maitama Close',
      }),
      expect.any(Object),
    );
  });

  it('confirms address deletion via Alert', async () => {
    const deleteMutate = jest.fn();
    mockDelete.mockReturnValue({ mutate: deleteMutate, isPending: false });
    mockAddresses.mockReturnValue({
      data: [
        {
          id: 'addr-2',
          label: 'Office',
          line: '45 Herbert Macaulay Way',
          area: null,
          notes: null,
          latitude: null,
          longitude: null,
          isDefault: false,
        },
      ],
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const copy = strings.accountScreens.addresses;
    const view = await render(<AddressesScreen />);

    await fireEvent.press(view.getByLabelText(copy.deleteA11y('Office')));
    expect(alertSpy).toHaveBeenCalled();
    const buttons = alertSpy.mock.calls[0][2];
    const removeButton = buttons?.find(button => button.text === copy.remove);
    await act(async () => {
      removeButton?.onPress?.();
    });
    expect(deleteMutate).toHaveBeenCalledWith('addr-2', expect.any(Object));
    alertSpy.mockRestore();
  });

  it('renders referral code, stats, QR, and copies/shares links', async () => {
    mockReferrals.mockReturnValue({
      data: {
        code: 'VEM-ABC123',
        audience: 'customer',
        totalReferrals: 2,
        referrals: [
          {
            id: 'ref-1',
            name: 'Aurora Grill',
            type: 'business',
            joinedAt: '2026-10-01T10:00:00.000Z',
          },
          {
            id: 'ref-2',
            name: 'Ada Lovelace',
            type: 'customer',
            joinedAt: '2026-10-05T10:00:00.000Z',
          },
        ],
      },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    const clipSpy = jest.spyOn(Clipboard, 'setString').mockImplementation(() => {});
    const shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction' });

    const copy = strings.accountScreens.referrals;
    const view = await render(<CustomerReferralsScreen />);

    expect(view.getByText('VEM-ABC123')).toBeTruthy();
    expect(view.getByText('Aurora Grill')).toBeTruthy();
    expect(view.getByText('Ada Lovelace')).toBeTruthy();
    expect(view.getByTestId('referral-qr')).toBeTruthy();

    await fireEvent.press(view.getByLabelText(copy.copyCode));
    expect(clipSpy).toHaveBeenCalledWith('VEM-ABC123');

    await fireEvent.press(view.getAllByText(copy.share)[0]);
    expect(shareSpy).toHaveBeenCalled();

    clipSpy.mockRestore();
    shareSpy.mockRestore();
  });
});
