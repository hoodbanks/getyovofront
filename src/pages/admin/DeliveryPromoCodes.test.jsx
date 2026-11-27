import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import DeliveryPromoCodes from './DeliveryPromoCodes';
import api from '../../api/api';

vi.mock('../../api/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));
vi.mock('../../store/useAuthStore', () => ({ useAuthStore: (selector) => selector({ accessToken: 'staging-token' }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const promo = {
    id: 'code_1', code: 'FREESHIP', vendorId: null, vendorName: null,
    discountPercent: 100, isActive: true, startsAt: null, endsAt: null,
    createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z', redeemedCount: 1,
};
const response = (data) => ({ success: true, data });

const renderPage = () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    return render(<QueryClientProvider client={queryClient}><DeliveryPromoCodes /></QueryClientProvider>);
};

beforeEach(() => {
    api.get.mockImplementation(async (path) => {
        if (path.startsWith('/superadmin/delivery-promo-codes?')) return response({ promoCodes: [promo], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } });
        if (path === '/superadmin/delivery-promo-codes/code_1') return response({ promoCode: promo });
        if (path === '/superadmin/vendors?filter=all&sortBy=name_asc&page=1') return response({ data: [], total: 0, page: 1, pageSize: 20 });
        throw new Error(`Unexpected GET ${path}`);
    });
});

afterEach(() => cleanup());

describe('Delivery promo codes admin page', () => {
    it('lists paginated codes and explains that the discount only applies to delivery', async () => {
        renderPage();
        expect(await screen.findByText('FREESHIP')).toBeTruthy();
        expect(screen.getByText('100%')).toBeTruthy();
        expect(screen.getByText('All vendors')).toBeTruthy();
        expect(screen.getByText(/food and add-ons are not discounted/i)).toBeTruthy();
        expect(api.get).toHaveBeenCalledWith('/superadmin/delivery-promo-codes?page=1&limit=20', 'staging-token');
    });

    it('shows detail and paid redemption history from the documented response', async () => {
        api.get.mockImplementation(async (path) => {
            if (path.startsWith('/superadmin/delivery-promo-codes?')) return response({ promoCodes: [promo], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } });
            if (path === '/superadmin/delivery-promo-codes/code_1') return response({ promoCode: promo });
            if (path === '/superadmin/delivery-promo-codes/code_1/redemptions?page=1&limit=20') return response({ redemptions: [{ id: 'redemption_1', redeemedAt: '2026-11-05T12:00:00.000Z', user: { id: 'user_1', firstname: 'Ada', lastname: 'Okonkwo', email: 'ada@example.com', phonenumber: '+2348000000000' }, order: { id: 'order_1', code: 'GY-ORDER1', status: 'DELIVERED', paymentStatus: 'PAID', paidAt: '2026-11-05T12:00:00.000Z', subtotal: 10000, deliveryFeeBeforePromo: 1000, deliveryFee: 0, discountAmount: 1000, totalAmount: 10000 } }], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } });
            throw new Error(`Unexpected GET ${path}`);
        });
        renderPage();
        await userEvent.click(await screen.findByRole('button', { name: 'View FREESHIP' }));
        expect(await screen.findByText('Code details')).toBeTruthy();
        await userEvent.click(screen.getByRole('button', { name: 'View history' }));
        expect(await screen.findByText('Ada Okonkwo')).toBeTruthy();
        expect(screen.getByText('GY-ORDER1')).toBeTruthy();
        expect(screen.getByText(/Successful paid orders only/i)).toBeTruthy();
    });

    it('confirms status changes and sends the documented status payload', async () => {
        api.patch.mockResolvedValue(response({ promoCode: { ...promo, isActive: false } }));
        renderPage();
        await userEvent.click(await screen.findByRole('button', { name: 'View FREESHIP' }));
        await userEvent.click(await screen.findByRole('button', { name: 'Disable code' }));
        const confirmation = screen.getByRole('alertdialog');
        expect(within(confirmation).getByText(/orders already created or paid will not be changed/i)).toBeTruthy();
        await userEvent.click(within(confirmation).getByRole('button', { name: 'Yes, disable' }));
        await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/superadmin/delivery-promo-codes/code_1/status', { isActive: false }, 'staging-token'));
    });

    it('sends the exact create fields and prevents invalid duplicate submission', async () => {
        api.post.mockResolvedValue(response({ promoCode: { ...promo, id: 'code_2', code: 'HELLO' } }));
        renderPage();
        await screen.findByText('FREESHIP');
        await userEvent.click(screen.getByRole('button', { name: 'Create code' }));
        const dialog = screen.getByRole('dialog', { name: 'Create delivery code' });
        await userEvent.type(within(dialog).getByPlaceholderText('e.g. FREEDELIVERY'), 'HELLO');
        const discountInput = within(dialog).getByRole('spinbutton');
        await userEvent.clear(discountInput);
        await userEvent.type(discountInput, '100');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Create code', exact: true }));
        await waitFor(() => expect(api.post).toHaveBeenCalledWith('/superadmin/delivery-promo-codes', {
            code: 'HELLO', vendorId: null, discountPercent: 100, startsAt: null, endsAt: null, isActive: true,
        }, 'staging-token'));
        expect(api.post).toHaveBeenCalledTimes(1);
    });

    it('uses designed vendor, date, time, and active-status controls rather than browser-native select/date inputs', async () => {
        renderPage();
        await screen.findByText('FREESHIP');
        await userEvent.click(screen.getByRole('button', { name: 'Create code' }));
        const dialog = screen.getByRole('dialog', { name: 'Create delivery code' });
        expect(dialog.querySelector('select')).toBeNull();
        expect(dialog.querySelector('input[type="datetime-local"]')).toBeNull();
        expect(within(dialog).getByRole('switch', { name: 'Enabled immediately' })).toBeTruthy();
        await userEvent.click(within(dialog).getByRole('button', { name: 'Vendor scope' }));
        expect(within(dialog).getByRole('listbox', { name: 'Vendor scope' })).toBeTruthy();
        expect(within(dialog).getByRole('button', { name: 'Choose starts at date' })).toBeTruthy();
        expect(within(dialog).getByRole('button', { name: 'Choose starts at time' }).disabled).toBe(true);
    });
});
