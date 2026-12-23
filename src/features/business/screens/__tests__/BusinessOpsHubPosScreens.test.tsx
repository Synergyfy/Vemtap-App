import React from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { strings } from '@constants/strings';
import { BusinessMoreHubOperationsScreen } from '@features/business/screens/BusinessMoreHubOperationsScreen';
import { BusinessTabNavigator } from '@navigation/BusinessTabNavigator';
import {
  hubAnalyticsRows,
  hubMarketingRows,
  hubPosTiles,
  hubQrRows,
} from '@features/business/data/businessOpsHubData';

afterEach(cleanup);

/**
 * Press a control and let its resulting render settle before the next
 * interaction. Two back-to-back presses with no flush in between leave React's
 * act queue unbalanced, which poisons every later test in the run — so
 * consecutive interactions go through here.
 */
async function pressAndSettle(view: Awaited<ReturnType<typeof render>>, label: string) {
  fireEvent.press(view.getByLabelText(label));
  await waitFor(() => expect(view.getByLabelText(label)).toBeTruthy());
}

describe('business more hub (operations variant)', () => {
  const copy = strings.businessMoreHubOperations;
  const more = strings.businessMore;

  it('renders the identity block, POS grid, net sales and every link group', async () => {
    const view = await render(
      <BusinessMoreHubOperationsScreen
        identity={{ name: 'Aurora Grill', plan: 'Growth', branch: 'Jabi' }}
        netSales="₦24,400"
      />,
    );

    expect(view.getByText(copy.headerTitle)).toBeTruthy();
    expect(view.getByText('Aurora Grill')).toBeTruthy();
    expect(view.getByText('Growth')).toBeTruthy();
    expect(view.getByText('Jabi')).toBeTruthy();
    expect(view.getByText(copy.posTitle)).toBeTruthy();
    expect(view.getByText('₦24,400')).toBeTruthy();

    hubPosTiles.forEach(tile => {
      expect(view.getByLabelText(tile.label)).toBeTruthy();
    });
    [...hubAnalyticsRows, ...hubMarketingRows, ...hubQrRows].forEach(row => {
      expect(view.getAllByLabelText(row.title).length).toBeGreaterThan(0);
    });
    // The management group inherits the standard More hub rows.
    expect(
      view.getAllByLabelText(more.sections[4].items[0].label).length,
    ).toBeGreaterThan(0);
  });

  it('opens a POS tile, an analytics row, a management row, switch and sign out', async () => {
    const onOpenPosTile = jest.fn();
    const onOpenRow = jest.fn();
    const onSwitchToCustomer = jest.fn();
    const onSignOut = jest.fn();
    const view = await render(
      <BusinessMoreHubOperationsScreen
        onOpenPosTile={onOpenPosTile}
        onOpenRow={onOpenRow}
        onSwitchToCustomer={onSwitchToCustomer}
        onSignOut={onSignOut}
      />,
    );

    await pressAndSettle(view, 'Offline Mode');
    expect(onOpenPosTile).toHaveBeenCalledWith('offline');

    await pressAndSettle(view, hubAnalyticsRows[1].title);
    expect(onOpenRow).toHaveBeenCalledWith(hubAnalyticsRows[1].id);

    await pressAndSettle(view, hubMarketingRows[0].title);
    expect(onOpenRow).toHaveBeenCalledWith('boost');

    const locationQrRow = hubQrRows.find(row => row.id === 'location-qr');
    if (!locationQrRow) throw new Error('Location QR row is missing');
    await pressAndSettle(view, locationQrRow.title);
    expect(onOpenRow).toHaveBeenCalledWith('location-qr');

    await pressAndSettle(view, more.switchToCustomer);
    expect(onSwitchToCustomer).toHaveBeenCalledTimes(1);

    await pressAndSettle(view, more.signOut);
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});

describe('operations hub + offline pos navigation', () => {
  const shell = strings.businessShell;
  const more = strings.businessMore;
  const copy = strings.businessMoreHubOperations;
  const offline = strings.posHomeOfflineMode;

  afterEach(cleanup);

  async function openMoreTab() {
    await render(
      <NavigationContainer>
        <BusinessTabNavigator />
      </NavigationContainer>,
    );
    await act(async () => {
      fireEvent.press(screen.getByLabelText(shell.tabs.more));
    });
  }

  const posRow = () => {
    const rows: { id: string; label: string }[] = [];
    more.sections.forEach(section => {
      section.items.forEach(item => rows.push({ id: item.id, label: item.label }));
    });
    const found = rows.find(item => item.id === 'pos-launch');
    if (!found) throw new Error('No More-hub row with id "pos-launch"');
    return found;
  };

  it('reaches the operations hub from the More hub POS row', async () => {
    await openMoreTab();
    await act(async () => {
      fireEvent.press(screen.getByLabelText(posRow().label));
    });
    expect(screen.getAllByText(copy.headerTitle).length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText('Offline Mode').length).toBeGreaterThan(0);
  });

  it('reaches the offline POS home from the operations hub tile', async () => {
    await openMoreTab();
    await act(async () => {
      fireEvent.press(screen.getByLabelText(posRow().label));
    });
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Offline Mode'));
    });
    expect(screen.getAllByText(offline.headerTitle).length).toBeGreaterThan(0);
  });
});
