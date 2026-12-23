import React from 'react';
import { Clipboard } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { parseVemtapQr } from '@features/scan/utils/qrLinkParser';
import { ScanScreen } from '@features/scan/screens/ScanScreen';
import { VoucherRedeemScreen } from '@features/business/screens/VoucherRedeemScreen';
import { strings } from '@constants/strings';
import {
  useLookupVoucher,
  useRedeemVoucher,
} from '@features/business/hooks/useVoucherRedeem';

jest.mock('@features/business/hooks/useVoucherRedeem', () => ({
  voucherKeys: { lookup: jest.fn() },
  useLookupVoucher: jest.fn(),
  useRedeemVoucher: jest.fn(),
}));

const mockLookup = useLookupVoucher as jest.Mock;
const mockRedeem = useRedeemVoucher as jest.Mock;

describe('Phase 2A: QR scanner and merchant voucher redemption', () => {
  beforeEach(() => {
    mockLookup.mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
    });
    mockRedeem.mockReturnValue({ mutate: jest.fn(), isPending: false });
  });

  it('parses VEMTAP URLs, custom schemes, and raw voucher codes', () => {
    expect(parseVemtapQr('https://vemtap.com/deals/deal-123')).toEqual({
      kind: 'deal',
      dealId: 'deal-123',
    });
    expect(parseVemtapQr('vemtap://deals/deal-456')).toEqual({
      kind: 'deal',
      dealId: 'deal-456',
    });
    expect(parseVemtapQr('https://vemtap.com/branches/br-1/products')).toEqual({
      kind: 'branchProducts',
      branchId: 'br-1',
    });
    expect(parseVemtapQr('https://vemtap.com/business/AURORA1')).toEqual({
      kind: 'business',
      code: 'AURORA1',
    });
    expect(parseVemtapQr('VEM4-1YVXBYLZA-S2DT')).toEqual({
      kind: 'voucher',
      claimIdOrCode: 'VEM4-1YVXBYLZA-S2DT',
    });
    expect(parseVemtapQr('https://vemtap.com/auth-code?ref=REF99')).toEqual({
      kind: 'referral',
      code: 'REF99',
      audience: 'customer',
    });
    expect(parseVemtapQr('https://vemtap.com/offers/gift/tok-1/reject')).toEqual({
      kind: 'giftReject',
      token: 'tok-1',
    });
    expect(parseVemtapQr('https://example.com/unrelated')).toEqual({
      kind: 'unsupported',
      raw: 'https://example.com/unrelated',
    });
  });

  it('resolves a pasted deal link and copies referral codes on ScanScreen', async () => {
    const onResolved = jest.fn();
    const clipSpy = jest.spyOn(Clipboard, 'setString').mockImplementation(() => {});
    const copy = strings.scanQr;
    const view = await render(<ScanScreen onResolved={onResolved} />);

    await fireEvent.changeText(
      view.getByLabelText(copy.manualTitle),
      'https://vemtap.com/deals/deal-99',
    );
    await fireEvent.press(view.getByText(copy.manualOpen));
    expect(onResolved).toHaveBeenCalledWith({ kind: 'deal', dealId: 'deal-99' });

    await fireEvent.changeText(
      view.getByLabelText(copy.manualTitle),
      'https://vemtap.com/business-auth?ref=BIZ77',
    );
    await fireEvent.press(view.getByText(copy.manualOpen));
    expect(clipSpy).toHaveBeenCalledWith('BIZ77');
    expect(onResolved).toHaveBeenCalledWith({
      kind: 'referral',
      code: 'BIZ77',
      audience: 'business',
    });

    clipSpy.mockRestore();
  });

  it('looks up and redeems an active voucher on VoucherRedeemScreen', async () => {
    const mutate = jest.fn((_code, options) => {
      options?.onSuccess?.({ message: 'Redeemed' });
    });
    mockRedeem.mockReturnValue({ mutate, isPending: false });
    mockLookup.mockReturnValue({
      data: {
        id: 'claim-1',
        claimCode: 'VEM4-1YVXBYLZA-S2DT',
        status: 'ACTIVE',
        expiresAt: '2026-12-31T00:00:00.000Z',
        customerName: 'Ada Lovelace',
        offerName: 'Apo Lunch Combo',
        offerImage: null,
        calculatedPrice: 8500,
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
    });

    const copy = strings.voucherRedeem;
    const view = await render(<VoucherRedeemScreen initialClaimId="claim-1" />);

    expect(view.getByText('Apo Lunch Combo')).toBeTruthy();
    expect(view.getByText('Ada Lovelace')).toBeTruthy();
    expect(view.getByText('VEM4-1YVXBYLZA-S2DT')).toBeTruthy();

    await fireEvent.press(view.getByRole('button', { name: copy.redeemCta }));
    expect(mutate).toHaveBeenCalledWith('VEM4-1YVXBYLZA-S2DT', expect.any(Object));
    expect(view.getByText(copy.redeemedBanner)).toBeTruthy();
  });
});
