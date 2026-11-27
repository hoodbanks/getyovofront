import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgePercent, CalendarClock, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Clock3, Eye, Loader2, Pencil, Plus, Search, Store, TicketPercent, X } from 'lucide-react';
import { toast } from 'sonner';
import api from '../../api/api';
import { useAuthStore } from '../../store/useAuthStore';

const PROMO_CODES = '/superadmin/delivery-promo-codes';
const PAGE_SIZE = 20;
const EMPTY_VENDORS = [];
const inputClass = 'mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-3 text-sm text-zinc-800 outline-none transition placeholder:text-zinc-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10 disabled:bg-zinc-100 disabled:text-zinc-500';
const fieldLabelClass = 'mb-1.5 block text-xs font-semibold text-zinc-700';

const formatDate = (value, emptyLabel = 'Not set') => {
    if (!value) return emptyLabel;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }).format(date);
};

const toLocalDateTime = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
};

const toIsoOrNull = (value) => value ? new Date(value).toISOString() : null;
const money = (value) => Number.isFinite(value) ? new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(value) : '—';
const personName = (user) => [user?.firstname, user?.lastname].filter(Boolean).join(' ') || 'Customer';

const datePart = (value) => value?.slice(0, 10) || '';
const timePart = (value) => value?.slice(11, 16) || '09:00';
const localDateTime = (date, time = '09:00') => date ? `${date}T${time}` : '';
const displayDate = (value) => value ? new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(new Date(`${value}T00:00:00`)) : 'Choose a date';
const displayTime = (value) => {
    if (!value) return 'Choose a time';
    const [hours, minutes] = value.split(':').map(Number);
    return new Intl.DateTimeFormat('en-NG', { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, hours, minutes));
};

const VendorPicker = ({ value, vendors, selectedVendor, loading, error, page, totalPages, search, onSearch, onPageChange, onChange, disabled }) => {
    const [open, setOpen] = useState(false);
    const pickerRef = useRef(null);
    const selected = vendors.find((vendor) => vendor.id === value) || (selectedVendor?.id === value ? selectedVendor : null);
    useEffect(() => {
        const onPointerDown = (event) => { if (!pickerRef.current?.contains(event.target)) setOpen(false); };
        const onKeyDown = (event) => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => { document.removeEventListener('mousedown', onPointerDown); document.removeEventListener('keydown', onKeyDown); };
    }, []);
    return <div ref={pickerRef} className="relative">
        <button type="button" aria-label="Vendor scope" aria-haspopup="listbox" aria-expanded={open} disabled={disabled} onClick={() => setOpen((current) => !current)} className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-3.5 text-left text-sm shadow-sm transition hover:border-zinc-300 focus:outline-none focus:ring-4 focus:ring-emerald-700/10 disabled:bg-zinc-100 ${value ? 'text-zinc-800' : 'text-zinc-500'}`}>
            <span className="flex min-w-0 items-center gap-2.5"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-800"><Store size={15} /></span><span className="min-w-0"><span className="block truncate font-semibold">{selected?.storeName || (value ? 'Selected vendor' : 'All vendors')}</span><span className="mt-0.5 block truncate text-[10px] font-normal text-zinc-500">{selected?.ownerName || (value ? 'Vendor scope' : 'Code can be used at any store')}</span></span></span>
            <ChevronDown size={16} className={`shrink-0 text-zinc-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && <div className="absolute left-0 right-0 z-40 mt-2 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl">
            <div className="border-b border-zinc-100 bg-zinc-50/80 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Choose where this code works</p><label className="relative mt-2 block"><span className="sr-only">Search vendors on this page</span><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Find a store on this page" className="w-full rounded-lg border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10" /></label></div>
            <div role="listbox" aria-label="Vendor scope" className="max-h-64 overflow-y-auto p-1.5">
                <button type="button" role="option" aria-selected={!value} onClick={() => { onChange(''); setOpen(false); }} className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition ${!value ? 'bg-emerald-50 text-emerald-900' : 'text-zinc-700 hover:bg-zinc-50'}`}><span><span className="block text-xs font-bold">All vendors</span><span className="mt-0.5 block text-[10px] text-zinc-500">Available at any store</span></span>{!value && <Check size={15} className="text-emerald-700" />}</button>
                {loading ? <div className="flex items-center gap-2 px-3 py-5 text-xs text-zinc-500"><Loader2 size={14} className="animate-spin" />Loading stores…</div> : error ? <p role="alert" className="px-3 py-4 text-xs text-rose-700">{error}</p> : vendors.length === 0 ? <p className="px-3 py-4 text-xs text-zinc-500">No stores match on this page.</p> : vendors.map((vendor) => <button type="button" role="option" aria-selected={value === vendor.id} key={vendor.id} onClick={() => { onChange(vendor.id, vendor); setOpen(false); }} className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition ${value === vendor.id ? 'bg-emerald-50 text-emerald-900' : 'text-zinc-700 hover:bg-zinc-50'}`}><span className="min-w-0"><span className="block truncate text-xs font-semibold">{vendor.storeName}</span><span className="mt-0.5 block truncate text-[10px] text-zinc-500">{vendor.ownerName || 'Vendor'}</span></span>{value === vendor.id && <Check size={15} className="ml-2 shrink-0 text-emerald-700" />}</button>)}
            </div>
            <div className="flex items-center justify-between border-t border-zinc-100 px-3 py-2.5"><span className="text-[10px] text-zinc-500">Page {page} of {totalPages}</span><div className="flex gap-1"><button type="button" aria-label="Previous vendor page" disabled={page <= 1 || loading} onClick={() => onPageChange((current) => Math.max(1, current - 1))} className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-50 disabled:opacity-40"><ChevronLeft size={14} /></button><button type="button" aria-label="Next vendor page" disabled={page >= totalPages || loading} onClick={() => onPageChange((current) => current + 1)} className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-50 disabled:opacity-40"><ChevronRight size={14} /></button></div></div>
        </div>}
    </div>;
};

const DateTimePicker = ({ label, value, onChange, disabled }) => {
    const [calendarOpen, setCalendarOpen] = useState(false);
    const [timeOpen, setTimeOpen] = useState(false);
    const [monthDate, setMonthDate] = useState(() => value ? new Date(`${datePart(value)}T00:00:00`) : new Date());
    const pickerRef = useRef(null);
    const selectedDate = datePart(value);
    const selectedTime = value ? timePart(value) : '';
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = Array.from({ length: Math.ceil((firstDay + daysInMonth) / 7) * 7 }, (_, index) => index - firstDay + 1);
    const times = Array.from({ length: 96 }, (_, index) => `${String(Math.floor(index / 4)).padStart(2, '0')}:${String((index % 4) * 15).padStart(2, '0')}`);
    useEffect(() => {
        const onPointerDown = (event) => { if (!pickerRef.current?.contains(event.target)) { setCalendarOpen(false); setTimeOpen(false); } };
        const onKeyDown = (event) => { if (event.key === 'Escape') { setCalendarOpen(false); setTimeOpen(false); } };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => { document.removeEventListener('mousedown', onPointerDown); document.removeEventListener('keydown', onKeyDown); };
    }, []);
    return <div ref={pickerRef} className="relative min-w-0">
        <span className={fieldLabelClass}>{label}</span>
        <div className={`flex min-h-12 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 shadow-sm transition focus-within:border-emerald-700 focus-within:ring-4 focus-within:ring-emerald-700/10 ${disabled ? 'bg-zinc-100 opacity-60' : ''}`}>
            <button type="button" aria-label={`Choose ${label.toLowerCase()} date`} aria-expanded={calendarOpen} disabled={disabled} onClick={() => { if (selectedDate) setMonthDate(new Date(`${selectedDate}T00:00:00`)); setCalendarOpen((current) => !current); setTimeOpen(false); }} className="flex min-w-0 flex-1 items-center gap-2 py-3 text-left text-xs"><CalendarDays size={16} className="shrink-0 text-zinc-400" /><span className={selectedDate ? 'truncate font-medium text-zinc-800' : 'truncate text-zinc-400'}>{selectedDate ? displayDate(selectedDate) : 'Choose a date'}</span></button>
            <span className="h-6 w-px bg-zinc-200" />
            <button type="button" aria-label={`Choose ${label.toLowerCase()} time`} aria-expanded={timeOpen} disabled={disabled || !selectedDate} onClick={() => { setTimeOpen((current) => !current); setCalendarOpen(false); }} className="flex shrink-0 items-center gap-1.5 py-3 text-xs font-semibold text-zinc-700 disabled:text-zinc-300"><Clock3 size={15} className="text-zinc-400" />{selectedTime ? displayTime(selectedTime) : 'Time'}<ChevronDown size={13} className="text-zinc-400" /></button>
            {value && <button type="button" aria-label={`Clear ${label.toLowerCase()}`} disabled={disabled} onClick={() => onChange('')} className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-40"><X size={14} /></button>}
        </div>
        {calendarOpen && <div className="absolute left-0 top-full z-50 mt-2 w-[min(19rem,calc(100vw-3rem))] rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between"><button type="button" aria-label="Previous month" onClick={() => setMonthDate(new Date(year, month - 1, 1))} className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"><ChevronLeft size={17} /></button><p className="text-xs font-bold text-zinc-800">{monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p><button type="button" aria-label="Next month" onClick={() => setMonthDate(new Date(year, month + 1, 1))} className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"><ChevronRight size={17} /></button></div>
            <div className="grid grid-cols-7 text-center">{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => <span key={day} className="py-2 text-[10px] font-bold text-zinc-400">{day}</span>)}{days.map((day, index) => day > 0 && day <= daysInMonth ? <button type="button" key={index} onClick={() => { const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`; onChange(localDateTime(date, selectedTime || '09:00')); setCalendarOpen(false); }} className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-xs transition ${selectedDate === `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` ? 'bg-emerald-800 font-bold text-white' : 'text-zinc-700 hover:bg-emerald-50 hover:text-emerald-800'}`}>{day}</button> : <span key={index} className="h-9" />)}</div>
            <p className="mt-3 border-t border-zinc-100 pt-3 text-[10px] text-zinc-500">Times use your device’s local timezone.</p>
        </div>}
        {timeOpen && <div className="absolute right-0 top-full z-50 mt-2 max-h-64 w-44 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-2xl" role="listbox" aria-label={`${label} time`}>{times.map((time) => <button type="button" role="option" aria-selected={time === selectedTime} key={time} onClick={() => { onChange(localDateTime(selectedDate, time)); setTimeOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${time === selectedTime ? 'bg-emerald-50 font-bold text-emerald-900' : 'text-zinc-700 hover:bg-zinc-50'}`}>{displayTime(time)}{time === selectedTime && <Check size={13} />}</button>)}</div>}
    </div>;
};

const ActiveBadge = ({ active }) => <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${active ? 'border-emerald-100 bg-emerald-50 text-emerald-700' : 'border-zinc-200 bg-zinc-100 text-zinc-600'}`}><span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-zinc-400'}`} />{active ? 'Enabled' : 'Disabled'}</span>;

const Drawer = ({ title, subtitle, onClose, children, footer }) => (
    <div className="fixed inset-0 z-[80] flex justify-end bg-black/45 backdrop-blur-[1px]">
        <section role="dialog" aria-modal="true" aria-label={title} className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-800 bg-[#0F172B] px-5 py-4 text-white md:px-6">
                <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">{subtitle}</p><h2 className="mt-0.5 truncate text-lg font-bold">{title}</h2></div>
                <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white"><X size={20} /></button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">{children}</div>
            {footer && <footer className="shrink-0 border-t border-zinc-100 bg-white p-4 md:px-6">{footer}</footer>}
        </section>
    </div>
);

const ConfirmStatus = ({ code, nextActive, pending, onCancel, onConfirm }) => (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <button type="button" aria-label="Close confirmation" onClick={onCancel} className="absolute inset-0 bg-black/45" />
        <section role="alertdialog" aria-modal="true" aria-labelledby="promo-status-confirm-title" className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><CircleAlert size={21} /></div>
            <h3 id="promo-status-confirm-title" className="mt-4 text-base font-bold text-zinc-900">{nextActive ? 'Enable' : 'Disable'} {code}?</h3>
            <p className="mt-2 text-sm leading-6 text-zinc-600">{nextActive ? 'Customers can use this code for future checkouts while it is valid.' : 'This prevents new checkouts from using the code. Orders already created or paid will not be changed.'}</p>
            <div className="mt-6 flex gap-3"><button type="button" disabled={pending} onClick={onCancel} className="min-h-11 flex-1 rounded-xl border border-zinc-200 px-4 text-sm font-semibold text-zinc-700 disabled:opacity-50">Cancel</button><button type="button" disabled={pending} onClick={onConfirm} className="min-h-11 flex-1 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white disabled:opacity-50">{pending ? 'Saving…' : `Yes, ${nextActive ? 'enable' : 'disable'}`}</button></div>
        </section>
    </div>
);

const emptyForm = { code: '', vendorId: '', discountPercent: '10', isActive: true, startsAt: '', endsAt: '' };

const DeliveryPromoCodes = () => {
    const token = useAuthStore((state) => state.accessToken);
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [activeFilter, setActiveFilter] = useState('all');
    const [selectedId, setSelectedId] = useState(null);
    const [editor, setEditor] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [chosenVendor, setChosenVendor] = useState(null);
    const [formError, setFormError] = useState('');
    const [vendorPage, setVendorPage] = useState(1);
    const [vendorSearch, setVendorSearch] = useState('');
    const [confirmStatus, setConfirmStatus] = useState(null);
    const [showRedemptions, setShowRedemptions] = useState(false);
    const [redemptionPage, setRedemptionPage] = useState(1);
    const [redemptionSearch, setRedemptionSearch] = useState('');

    const trimmedSearch = search.trim();
    const listQuery = useQuery({
        queryKey: ['delivery-promo-codes', page, trimmedSearch, activeFilter],
        queryFn: () => {
            const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
            if (trimmedSearch) params.set('q', trimmedSearch);
            if (activeFilter !== 'all') params.set('isActive', activeFilter);
            return api.get(`${PROMO_CODES}?${params.toString()}`, token);
        },
        placeholderData: (previousData) => previousData,
    });
    const listData = listQuery.data?.data;
    const promoCodes = Array.isArray(listData?.promoCodes) ? listData.promoCodes : [];
    const pagination = listData?.pagination;
    const totalPages = Math.max(1, pagination?.totalPages || 1);

    const detailQuery = useQuery({
        queryKey: ['delivery-promo-code', selectedId],
        queryFn: () => api.get(`${PROMO_CODES}/${encodeURIComponent(selectedId)}`, token),
        enabled: Boolean(selectedId),
    });
    const selectedPromo = detailQuery.data?.data?.promoCode || promoCodes.find((item) => item.id === selectedId) || null;

    const vendorQuery = useQuery({
        queryKey: ['delivery-promo-vendors', vendorPage],
        queryFn: () => api.get(`/superadmin/vendors?filter=all&sortBy=name_asc&page=${vendorPage}`, token),
        enabled: Boolean(editor),
    });
    const vendorResponse = vendorQuery.data?.data;
    const vendors = Array.isArray(vendorResponse?.data) ? vendorResponse.data : EMPTY_VENDORS;
    const filteredVendors = useMemo(() => vendors.filter((vendor) => `${vendor.storeName || ''} ${vendor.ownerName || ''}`.toLowerCase().includes(vendorSearch.trim().toLowerCase())), [vendors, vendorSearch]);
    const vendorTotal = vendorResponse?.total || 0;
    const vendorPageSize = vendorResponse?.pageSize || 20;
    const vendorTotalPages = Math.max(1, Math.ceil(vendorTotal / vendorPageSize));

    const redemptionsQuery = useQuery({
        queryKey: ['delivery-promo-redemptions', selectedId, redemptionPage, redemptionSearch.trim()],
        queryFn: () => {
            const params = new URLSearchParams({ page: String(redemptionPage), limit: String(PAGE_SIZE) });
            if (redemptionSearch.trim()) params.set('q', redemptionSearch.trim());
            return api.get(`${PROMO_CODES}/${encodeURIComponent(selectedId)}/redemptions?${params.toString()}`, token);
        },
        enabled: Boolean(selectedId && showRedemptions),
    });
    const redemptionData = redemptionsQuery.data?.data;
    const redemptions = Array.isArray(redemptionData?.redemptions) ? redemptionData.redemptions : [];
    const redemptionPagination = redemptionData?.pagination;

    const invalidatePromoData = async (id) => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['delivery-promo-codes'] }),
            id ? queryClient.invalidateQueries({ queryKey: ['delivery-promo-code', id] }) : Promise.resolve(),
        ]);
    };

    const createMutation = useMutation({
        mutationFn: (body) => api.post(PROMO_CODES, body, token),
        onSuccess: async () => { toast.success('Delivery promo code created.'); setEditor(null); await invalidatePromoData(); },
        onError: (error) => setFormError(error.message || 'Could not create promo code.'),
    });
    const editMutation = useMutation({
        mutationFn: ({ id, body }) => api.patch(`${PROMO_CODES}/${encodeURIComponent(id)}`, body, token),
        onSuccess: async () => { toast.success('Delivery promo code updated.'); setEditor(null); await invalidatePromoData(editor?.id); },
        onError: (error) => setFormError(error.message || 'Could not update promo code.'),
    });
    const statusMutation = useMutation({
        mutationFn: ({ id, isActive }) => api.patch(`${PROMO_CODES}/${encodeURIComponent(id)}/status`, { isActive }, token),
        onSuccess: async (response) => {
            toast.success(response?.data?.message || 'Promo-code status updated.');
            setConfirmStatus(null);
            await invalidatePromoData(selectedId);
        },
        onError: (error) => { toast.error(error.message || 'Could not update promo-code status.'); setConfirmStatus(null); },
    });

    const startCreate = () => {
        setForm(emptyForm);
        setChosenVendor(null);
        setFormError('');
        setVendorPage(1);
        setVendorSearch('');
        setEditor({ mode: 'create' });
    };

    const startEdit = (promo) => {
        if (promo.redeemedCount > 0) return;
        setForm({ code: promo.code, vendorId: promo.vendorId || '', discountPercent: String(promo.discountPercent), isActive: promo.isActive, startsAt: toLocalDateTime(promo.startsAt), endsAt: toLocalDateTime(promo.endsAt) });
        setChosenVendor(promo.vendorId ? { id: promo.vendorId, storeName: promo.vendorName || 'Selected vendor', ownerName: '' } : null);
        setFormError('');
        setVendorPage(1);
        setVendorSearch('');
        setEditor({ mode: 'edit', id: promo.id });
    };

    const submitForm = (event) => {
        event.preventDefault();
        setFormError('');
        const discountPercent = Number(form.discountPercent);
        if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$/.test(form.code)) return setFormError('Use 3–32 letters, numbers, underscores, or hyphens. Start with a letter or number.');
        if (!Number.isInteger(discountPercent) || discountPercent < 1 || discountPercent > 100) return setFormError('Discount must be a whole number from 1 to 100.');
        if (form.startsAt && form.endsAt && new Date(form.endsAt) <= new Date(form.startsAt)) return setFormError('The end date must be after the start date.');

        const body = {
            code: form.code,
            vendorId: form.vendorId || null,
            discountPercent,
            startsAt: toIsoOrNull(form.startsAt),
            endsAt: toIsoOrNull(form.endsAt),
        };
        if (editor.mode === 'create') {
            body.isActive = form.isActive;
            createMutation.mutate(body);
            return;
        }

        const original = selectedPromo;
        if (!original) return setFormError('Promo-code details are still loading. Please try again.');
        const changed = {};
        if (body.code !== original.code) changed.code = body.code;
        if (body.vendorId !== (original.vendorId || null)) changed.vendorId = body.vendorId;
        if (body.discountPercent !== original.discountPercent) changed.discountPercent = body.discountPercent;
        if (body.startsAt !== (original.startsAt || null)) changed.startsAt = body.startsAt;
        if (body.endsAt !== (original.endsAt || null)) changed.endsAt = body.endsAt;
        if (Object.keys(changed).length === 0) return setFormError('Make a change before saving.');
        editMutation.mutate({ id: editor.id, body: changed });
    };

    const isSaving = createMutation.isPending || editMutation.isPending;
    const closeDetail = () => { setSelectedId(null); setShowRedemptions(false); setRedemptionPage(1); setRedemptionSearch(''); };

    return (
        <div className="mx-auto w-full max-w-[1600px] space-y-5 pb-10">
            <section className="rounded-2xl border border-emerald-100 bg-gradient-to-r from-white via-white to-emerald-50 p-4 shadow-sm md:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div className="max-w-3xl"><div className="flex items-center gap-2 text-emerald-800"><BadgePercent size={18} /><span className="text-[10px] font-bold uppercase tracking-[0.16em]">Delivery fee only</span></div><h1 className="mt-2 text-xl font-bold text-zinc-900 md:text-2xl">Delivery Promo Codes</h1><p className="mt-1 text-sm leading-6 text-zinc-600">Create and manage codes that reduce delivery fees. A 100% discount makes delivery free; food and add-ons are not discounted.</p></div>
                    <button type="button" onClick={startCreate} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-900"><Plus size={17} /> Create code</button>
                </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 lg:flex-row lg:items-center lg:justify-between">
                    <div><h2 className="text-sm font-bold text-zinc-900">Code directory</h2><p className="mt-1 text-xs text-zinc-500">Successful redemption counts include paid uses only.</p></div>
                    <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-[minmax(200px,1fr)_160px] lg:max-w-xl">
                        <label className="relative"><span className="sr-only">Search promo codes</span><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" /><input value={search} maxLength={100} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search code or vendor" className={`${inputClass} pl-10`} /></label>
                        <select aria-label="Filter by status" value={activeFilter} onChange={(event) => { setActiveFilter(event.target.value); setPage(1); }} className="min-h-11 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700"><option value="all">All statuses</option><option value="true">Enabled</option><option value="false">Disabled</option></select>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[980px] text-left">
                        <thead><tr className="border-b border-zinc-100 bg-zinc-50"><th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-zinc-500">Code</th><th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-zinc-500">Discount</th><th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-zinc-500">Vendor scope</th><th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-zinc-500">Status</th><th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-zinc-500">Valid from</th><th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-zinc-500">Valid until</th><th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wide text-zinc-500">Paid redemptions</th><th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wide text-zinc-500">Action</th></tr></thead>
                        <tbody className="divide-y divide-zinc-100">
                            {listQuery.isLoading ? <tr><td colSpan="8" className="py-20 text-center"><Loader2 className="mx-auto animate-spin text-emerald-700" /><p className="mt-3 text-xs text-zinc-500">Loading delivery promo codes…</p></td></tr>
                                : listQuery.isError ? <tr><td colSpan="8" className="px-5 py-14 text-center"><p role="alert" className="text-sm font-semibold text-rose-700">{listQuery.error.message || 'Could not load promo codes.'}</p><button type="button" onClick={() => listQuery.refetch()} className="mt-3 text-xs font-bold text-zinc-600 underline">Try again</button></td></tr>
                                    : promoCodes.length === 0 ? <tr><td colSpan="8" className="px-5 py-16 text-center"><TicketPercent size={28} className="mx-auto text-zinc-300" /><p className="mt-3 text-sm font-semibold text-zinc-700">No delivery promo codes found</p><p className="mt-1 text-xs text-zinc-500">Create a code or adjust your search and filters.</p></td></tr>
                                        : promoCodes.map((promo) => <tr key={promo.id} className="transition-colors hover:bg-zinc-50/70">
                                            <td className="px-4 py-3"><span className="rounded-md bg-zinc-100 px-2 py-1 font-mono text-xs font-bold text-zinc-900">{promo.code}</span></td>
                                            <td className="px-4 py-3"><span className="text-sm font-bold text-zinc-900">{promo.discountPercent}%</span><span className="ml-1 text-[10px] text-zinc-500">delivery</span></td>
                                            <td className="px-4 py-3 text-xs font-medium text-zinc-700">{promo.vendorId ? (promo.vendorName || 'Specific vendor') : 'All vendors'}</td>
                                            <td className="px-4 py-3"><ActiveBadge active={promo.isActive} /></td>
                                            <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-600">{formatDate(promo.startsAt, 'No start date')}</td>
                                            <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-600">{formatDate(promo.endsAt, 'No end date')}</td>
                                            <td className="px-4 py-3 text-right text-sm font-bold tabular-nums text-zinc-800">{promo.redeemedCount}</td>
                                            <td className="px-4 py-3 text-right"><button type="button" aria-label={`View ${promo.code}`} onClick={() => { setSelectedId(promo.id); setShowRedemptions(false); }} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"><Eye size={14} /> View</button></td>
                                        </tr>)}
                        </tbody>
                    </table>
                </div>
                <footer className="flex flex-col gap-3 border-t border-zinc-100 bg-zinc-50/60 px-4 py-3 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between"><span>{pagination ? `Showing ${pagination.total ? (pagination.page - 1) * pagination.limit + 1 : 0}–${Math.min(pagination.page * pagination.limit, pagination.total)} of ${pagination.total} codes` : 'Pagination unavailable'}</span><div className="flex items-center justify-between gap-3 sm:justify-end"><span>Page {pagination?.page || page} of {totalPages}</span><button type="button" aria-label="Previous promo-code page" disabled={page <= 1 || listQuery.isFetching} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-zinc-200 bg-white p-2 text-zinc-700 disabled:opacity-40"><ChevronLeft size={15} /></button><button type="button" aria-label="Next promo-code page" disabled={page >= totalPages || listQuery.isFetching} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-zinc-200 bg-white p-2 text-zinc-700 disabled:opacity-40"><ChevronRight size={15} /></button></div></footer>
            </section>

            {editor && <Drawer title={editor.mode === 'create' ? 'Create delivery code' : 'Edit delivery code'} subtitle="Delivery fee promotion" onClose={() => !isSaving && setEditor(null)} footer={<div className="flex gap-3"><button type="button" disabled={isSaving} onClick={() => setEditor(null)} className="min-h-11 flex-1 rounded-xl border border-zinc-200 text-sm font-semibold text-zinc-700 disabled:opacity-50">Cancel</button><button type="submit" form="delivery-promo-form" disabled={isSaving || (editor.mode === 'edit' && !selectedPromo)} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-800 text-sm font-bold text-white disabled:opacity-50">{isSaving && <Loader2 size={15} className="animate-spin" />}{editor.mode === 'create' ? 'Create code' : 'Save changes'}</button></div>}>
                <form id="delivery-promo-form" onSubmit={submitForm} className="space-y-5">
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4"><p className="text-xs font-bold text-emerald-900">Delivery fee only</p><p className="mt-1 text-xs leading-5 text-emerald-800">The percentage discount is applied to delivery—not food or add-ons. A 100% discount makes delivery free.</p></div>
                    {editor.mode === 'edit' && selectedPromo?.redeemedCount > 0 && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">This code has successful uses. Its fields are locked because the backend only permits edits before the code has been used.</div>}
                    <label className="block text-xs font-semibold text-zinc-700">Promo code<input required minLength={3} maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9_-]*" value={form.code} disabled={editor.mode === 'edit' && (selectedPromo?.redeemedCount > 0 || !selectedPromo)} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))} placeholder="e.g. FREEDELIVERY" className={inputClass} /><span className="mt-1 block text-[10px] font-normal text-zinc-500">3–32 characters. Start with a letter or number; use only letters, numbers, _ or -.</span></label>
                    <div className="grid gap-4 sm:grid-cols-2"><label className="block text-xs font-semibold text-zinc-700">Discount percentage<input type="number" required min="1" max="100" step="1" value={form.discountPercent} disabled={editor.mode === 'edit' && (selectedPromo?.redeemedCount > 0 || !selectedPromo)} onChange={(event) => setForm((current) => ({ ...current, discountPercent: event.target.value }))} className={`${inputClass} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`} /></label>{editor.mode === 'create' && <button type="button" role="switch" aria-checked={form.isActive} aria-label="Enabled immediately" onClick={() => setForm((current) => ({ ...current, isActive: !current.isActive }))} className="flex min-h-12 items-center justify-between gap-3 self-end rounded-xl border border-zinc-200 bg-white px-3.5 text-left text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 focus:outline-none focus:ring-4 focus:ring-emerald-700/10"><span><span className="block">{form.isActive ? 'Enabled immediately' : 'Create as disabled'}</span><span className="mt-0.5 block text-[10px] font-normal text-zinc-500">{form.isActive ? 'Ready for eligible checkouts' : 'Can be enabled later'}</span></span><span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${form.isActive ? 'bg-emerald-700' : 'bg-zinc-300'}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${form.isActive ? 'translate-x-[22px]' : 'translate-x-0.5'}`} /></span></button>}</div>
                    <div><label className={fieldLabelClass}>Vendor scope</label><VendorPicker value={form.vendorId} vendors={filteredVendors} selectedVendor={chosenVendor} loading={vendorQuery.isLoading || vendorQuery.isFetching} error={vendorQuery.isError ? vendorQuery.error.message : ''} page={vendorPage} totalPages={vendorTotalPages} search={vendorSearch} onSearch={setVendorSearch} onPageChange={setVendorPage} onChange={(vendorId, vendor) => { setChosenVendor(vendor || null); setForm((current) => ({ ...current, vendorId })); }} disabled={editor.mode === 'edit' && (selectedPromo?.redeemedCount > 0 || !selectedPromo)} /><p className="mt-1.5 text-[11px] text-zinc-500">Choose one store or leave it on all vendors.</p></div>
                    <div className="grid gap-4 sm:grid-cols-2"><DateTimePicker label="Starts at" value={form.startsAt} disabled={editor.mode === 'edit' && (selectedPromo?.redeemedCount > 0 || !selectedPromo)} onChange={(startsAt) => setForm((current) => ({ ...current, startsAt }))} /><DateTimePicker label="Ends at" value={form.endsAt} disabled={editor.mode === 'edit' && (selectedPromo?.redeemedCount > 0 || !selectedPromo)} onChange={(endsAt) => setForm((current) => ({ ...current, endsAt }))} /></div>
                    {formError && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs leading-5 text-rose-700">{formError}</p>}
                    {(createMutation.isError || editMutation.isError) && <p role="alert" className="text-xs text-rose-700">{(createMutation.error || editMutation.error)?.message}</p>}
                </form>
            </Drawer>}

            {selectedId && !editor && <Drawer title={selectedPromo?.code || 'Promo-code details'} subtitle="Delivery promo code" onClose={closeDetail} footer={selectedPromo && <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setConfirmStatus({ id: selectedPromo.id, isActive: !selectedPromo.isActive })} className={`min-h-11 rounded-xl border text-sm font-bold ${selectedPromo.isActive ? 'border-rose-200 text-rose-700 hover:bg-rose-50' : 'border-emerald-200 text-emerald-800 hover:bg-emerald-50'}`}>{selectedPromo.isActive ? 'Disable code' : 'Enable code'}</button><button type="button" disabled={selectedPromo.redeemedCount > 0} onClick={() => startEdit(selectedPromo)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-800 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"><Pencil size={15} /> Edit code</button></div>}>
                {detailQuery.isLoading ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-emerald-700" /></div> : detailQuery.isError ? <div className="py-10 text-center"><p role="alert" className="text-sm text-rose-700">{detailQuery.error.message || 'Could not load promo-code details.'}</p><button type="button" onClick={() => detailQuery.refetch()} className="mt-2 text-xs font-bold underline">Try again</button></div> : selectedPromo ? <div className="space-y-5">
                    <section className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">Delivery fee discount</p><p className="mt-1 text-3xl font-bold text-zinc-950">{selectedPromo.discountPercent}%</p><p className="mt-1 text-xs text-zinc-600">Off delivery fee only. Food and add-ons remain full price.</p></div><ActiveBadge active={selectedPromo.isActive} /></div></section>
                    <section className="rounded-2xl border border-zinc-200 bg-white p-4"><h3 className="text-sm font-bold text-zinc-900">Code details</h3><dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4"><div><dt className="text-[10px] font-bold uppercase text-zinc-400">Vendor scope</dt><dd className="mt-1 text-sm font-semibold text-zinc-800">{selectedPromo.vendorId ? selectedPromo.vendorName || 'Specific vendor' : 'All vendors'}</dd></div><div><dt className="text-[10px] font-bold uppercase text-zinc-400">Successful paid uses</dt><dd className="mt-1 text-sm font-semibold text-zinc-800">{selectedPromo.redeemedCount}</dd></div><div><dt className="text-[10px] font-bold uppercase text-zinc-400">Starts</dt><dd className="mt-1 text-xs text-zinc-700">{formatDate(selectedPromo.startsAt, 'No start date')}</dd></div><div><dt className="text-[10px] font-bold uppercase text-zinc-400">Ends</dt><dd className="mt-1 text-xs text-zinc-700">{formatDate(selectedPromo.endsAt, 'No end date')}</dd></div><div><dt className="text-[10px] font-bold uppercase text-zinc-400">Created</dt><dd className="mt-1 text-xs text-zinc-700">{formatDate(selectedPromo.createdAt)}</dd></div><div><dt className="text-[10px] font-bold uppercase text-zinc-400">Updated</dt><dd className="mt-1 text-xs text-zinc-700">{formatDate(selectedPromo.updatedAt)}</dd></div></dl></section>
                    {selectedPromo.redeemedCount > 0 && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">This code has been used, so its code, vendor, discount, and validity dates cannot be edited.</p>}
                    <section className="overflow-hidden rounded-2xl border border-zinc-200"><div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-sm font-bold text-zinc-900">Redemption history</h3><p className="mt-1 text-xs text-zinc-500">Successful paid orders only. Unpaid reservations are excluded.</p></div><button type="button" onClick={() => { setShowRedemptions((value) => !value); setRedemptionPage(1); }} className="min-h-9 rounded-lg border border-zinc-200 px-3 text-xs font-semibold text-zinc-700">{showRedemptions ? 'Hide history' : 'View history'}</button></div>
                        {showRedemptions && <div className="border-t border-zinc-100">
                            <div className="p-3"><label className="relative block"><span className="sr-only">Search redemptions</span><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" /><input value={redemptionSearch} maxLength={100} onChange={(event) => { setRedemptionSearch(event.target.value); setRedemptionPage(1); }} placeholder="Search customer, phone, or order" className="w-full rounded-xl border border-zinc-200 py-2.5 pl-9 pr-3 text-xs outline-none focus:border-emerald-700" /></label></div>
                            {redemptionsQuery.isLoading ? <div className="py-10 text-center"><Loader2 size={20} className="mx-auto animate-spin text-emerald-700" /></div> : redemptionsQuery.isError ? <p role="alert" className="px-4 py-8 text-center text-xs text-rose-700">{redemptionsQuery.error.message || 'Could not load redemptions.'} <button type="button" onClick={() => redemptionsQuery.refetch()} className="font-bold underline">Retry</button></p> : redemptions.length === 0 ? <p className="px-4 py-8 text-center text-xs text-zinc-500">No successful paid uses on this page.</p> : <div className="divide-y divide-zinc-100">{redemptions.map((redemption) => <article key={redemption.id} className="space-y-2 p-4"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-xs font-bold text-zinc-900">{personName(redemption.user)}</p><p className="truncate text-[11px] text-zinc-500">{redemption.user?.email || '—'} · {redemption.user?.phonenumber || '—'}</p></div><span className="shrink-0 text-[10px] text-zinc-500">{formatDate(redemption.redeemedAt)}</span></div>{redemption.order && <div className="grid grid-cols-2 gap-2 rounded-xl bg-zinc-50 p-3 text-[10px]"><div><span className="text-zinc-400">Order</span><p className="font-bold text-zinc-800">{redemption.order.code || redemption.order.id}</p></div><div><span className="text-zinc-400">Payment</span><p className="font-bold text-emerald-700">{redemption.order.paymentStatus}</p></div><div><span className="text-zinc-400">Delivery before</span><p className="font-semibold text-zinc-700">{redemption.order.deliveryFeeBeforePromo === null ? 'Not recorded' : money(redemption.order.deliveryFeeBeforePromo)}</p></div><div><span className="text-zinc-400">Discount · delivery after</span><p className="font-semibold text-zinc-700">{money(redemption.order.discountAmount)} · {money(redemption.order.deliveryFee)}</p></div></div>}</article>)}</div>}
                            <footer className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 text-[10px] text-zinc-500"><span>{redemptionPagination ? `${redemptionPagination.total} successful uses` : ' '}</span><div className="flex items-center gap-2"><span>Page {redemptionPagination?.page || redemptionPage} of {Math.max(1, redemptionPagination?.totalPages || 1)}</span><button type="button" aria-label="Previous redemption page" disabled={redemptionPage <= 1 || redemptionsQuery.isFetching} onClick={() => setRedemptionPage((value) => Math.max(1, value - 1))} className="rounded border p-1.5 disabled:opacity-40"><ChevronLeft size={13} /></button><button type="button" aria-label="Next redemption page" disabled={redemptionPage >= (redemptionPagination?.totalPages || 1) || redemptionsQuery.isFetching} onClick={() => setRedemptionPage((value) => value + 1)} className="rounded border p-1.5 disabled:opacity-40"><ChevronRight size={13} /></button></div></footer>
                        </div>}
                    </section>
                    <p className="flex items-start gap-2 text-[11px] leading-5 text-zinc-500"><CalendarClock size={14} className="mt-0.5 shrink-0" /> Disabling this code affects future checkouts only; existing orders and paid totals are not changed.</p>
                </div> : <p className="text-sm text-zinc-500">Promo-code details are unavailable.</p>}
            </Drawer>}

            {confirmStatus && <ConfirmStatus code={selectedPromo?.code || 'this code'} nextActive={confirmStatus.isActive} pending={statusMutation.isPending} onCancel={() => !statusMutation.isPending && setConfirmStatus(null)} onConfirm={() => statusMutation.mutate(confirmStatus)} />}
        </div>
    );
};

export default DeliveryPromoCodes;
