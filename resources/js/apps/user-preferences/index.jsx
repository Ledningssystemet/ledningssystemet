import React, { useEffect, useMemo, useState } from 'react';
import * as Checkbox from '@radix-ui/react-checkbox';
import { Check, KeyRound, Mails } from 'lucide-react';
import { Tabs } from '../../components/tabs';
import { TableModule } from '../../components/table/TableModule';
import { crud } from '../../components/table/helpers/api';
import { btnOutline, btnPrimary, cbCls } from '../../components/table/helpers/styles';
import { MfaCodeInput, MfaSetupForm } from '../auth/MfaSetupForm.jsx';
import { t } from '../../lib/i18n';

const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

function Notifications({ props, selectedDays, setSelectedDays }) {
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [draftDays, setDraftDays] = useState(selectedDays);
    const userSource = { baseUrl: props.crudUrl, model: 'User', headers: { 'X-CSRF-TOKEN': props.csrfToken } };
    const dayOptions = days.map(day => ({ value: day, label: t(day[0].toUpperCase() + day.slice(1)) }));
    const save = async event => {
        event.preventDefault();
        setSaving(true); setError(''); setMessage('');
        try {
            const result = await crud.action(userSource, String(props.userId), 'updateCommunicationPreferences', 'POST', { days: draftDays });
            setSelectedDays(result.days);
            setDraftDays(result.days);
            setMessage(t('Settings saved.'));
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };
    const channelConfig = {
        listTitle: t('Notification channels'), tableId: 'notificationstable',
        titleKey: 'name', subtitleKeys: [], defaultView: 'table', viewModes: { masterDetail: false },
        editMode: 'inline', perPage: 10, searchKeys: ['name'],
        dataSource: {
            baseUrl: props.crudUrl, model: 'UserNotificationChannel', fields: ['access'],
            params: { user_id: String(props.userId) }, allowedFilters: ['user_id'], sort: ['name'],
            headers: { 'X-CSRF-TOKEN': props.csrfToken },
        },
        columns: [
            { key: 'name', label: t('Name'), required: true, maxLength: 255, sortable: true },
            { key: 'ignoremine', label: t('Notify me when I am doing the changes'), type: 'select', options: [{ value: '1', label: t('No') }, { value: '0', label: t('Yes') }] },
            { key: 'channelscopes', label: t('Object scopes'), type: 'select', multiple: true, options: props.scopes, sortable: false },
            { key: 'channelevents', label: t('Events'), type: 'select', multiple: true, options: props.events, sortable: false },
        ],
        tableColumns: ['name', 'ignoremine', 'channelscopes', 'channelevents'],
        detailSections: [], filters: [],
        newItemDefaults: { user_id: String(props.userId), ignoremine: 1, channelscopes: [], channelevents: [] },
    };
    return <>
        <h3>{t('E-mail notification settings')}</h3>
        <p>{t('These settings adjust how often you want to get status overviews from the system')}</p>
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
        <div className="ls-table">
        <button type="button" className={btnOutline} onClick={() => {
            setError(''); setMessage('');
            crud.action(userSource, String(props.userId), 'sendStatusEmail', 'POST', {})
                .then(() => setMessage(t('The status message has been sent successfully.')))
                .catch(err => setError(err.message));
        }}>{t('Send status E-mail now')}</button>
        <form className="my-4" onSubmit={save}>
            <div className="mb-4 flex flex-col gap-2">
                {dayOptions.map(day => <label key={day.value} className="flex items-center gap-2">
                    <Checkbox.Root className={`${cbCls} shrink-0 p-0`} checked={draftDays.includes(day.value)} disabled={saving}
                        onCheckedChange={checked => setDraftDays(current => checked === true
                            ? [...current, day.value]
                            : current.filter(value => value !== day.value))}>
                        <Checkbox.Indicator className="flex items-center justify-center"><Check className="h-3 w-3" aria-hidden="true" /></Checkbox.Indicator>
                    </Checkbox.Root>
                    {day.label}
                </label>)}
            </div>
            <button type="submit" className={btnPrimary} disabled={saving}>{t('Save')}</button>
        </form>
        </div>
        <TableModule config={channelConfig} data={[]} />
    </>;
}

function Authentication({ props }) {
    const [state, setState] = useState(null);
    const [mode, setMode] = useState('');
    const [code, setCode] = useState('');
    const [recovery, setRecovery] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const source = useMemo(() => ({ baseUrl: props.crudUrl, model: 'User', headers: { 'X-CSRF-TOKEN': props.csrfToken } }), [props.crudUrl, props.csrfToken]);
    const action = (method, body) => crud.action(source, String(props.userId), 'mfaSettings', method, body);
    const load = () => action('GET').then(setState).catch(err => setError(err.message));

    useEffect(() => {
        if (props.mfaEnabled) void load();
    }, [props.mfaEnabled, source, props.userId]);

    if (!props.mfaEnabled) return <p>{t('MFA is not enabled for this system.')}</p>;
    if (!state) return error ? <p role="alert">{error} <button type="button" className={btnOutline} onClick={() => { setError(''); void load(); }}>{t('Retry')}</button></p> : <p>{t('Loading...')}</p>;
    const configured = state.status === 'configured';
    const texts = {
        action: configured ? t('Start MFA re-registration') : t('Start MFA setup'),
        verificationCode: t('Verification code'), confirm: t('Confirm'),
        scanQr: t('1. Scan the QR code in your authenticator app.'),
        enterCode: t('2. Enter the 6-digit code to finish MFA setup.'),
        recoveryCodes: t('Recovery codes'), saveRecoveryCodes: t('Save these recovery codes in a safe place before continuing.'),
        genericError: t('Something went wrong. Please try again.'),
    };
    const devices = {
        listTitle: t('Trusted devices'), titleKey: 'device_name', subtitleKeys: [], defaultView: 'table',
        viewModes: { masterDetail: false }, editMode: 'popup', perPage: 10, searchKeys: ['device_name', 'ip_address'],
        columns: [
            { key: 'device_name', label: t('Device'), form: 'none' },
            { key: 'ip_address', label: t('IP address'), form: 'none' },
            { key: 'last_used_at', label: t('Last used'), type: 'datetime', form: 'none' },
            { key: 'expires_at', label: t('Expires'), type: 'datetime', form: 'none' },
        ],
        tableColumns: ['device_name', 'ip_address', 'last_used_at', 'expires_at'],
        detailSections: [], filters: [], newItemDefaults: {}, permissions: { create: false, update: false, delete: false },
        bulkActions: false, persistState: false,
    };
    return <>
        <div className="ls-table">
        <p className="mb-3">{t('MFA status')}: {t(({ not_configured: 'Not configured', started: 'Setup started', configured: 'Configured' })[state.status])}</p>
        {error && <p role="alert">{error}</p>}
        {mode === 'setup' ? <MfaSetupForm needsExistingCode={state.requires_code} texts={texts}
            start={async credentials => {
                const result = await action('POST', { operation: 'begin', ...credentials });
                if (!result.svg || !result.setup_token || !Array.isArray(result.recovery_codes) || !result.recovery_codes.length) throw new Error(t('Something went wrong. Please try again.'));
                return { svg: result.svg, setupToken: result.setup_token, recoveryCodes: result.recovery_codes };
            }}
            confirm={(newCode, setupToken) => action('POST', { operation: 'confirm', code: newCode, setup_token: setupToken })}
            onCancel={() => setMode('')}
            onComplete={() => { setMode(''); void load(); }} /> : mode === 'disable' ? <>
                {state.requires_code && <MfaCodeInput code={code} setCode={setCode} recovery={recovery} setRecovery={setRecovery} id="mfa-disable-code" />}
                <button type="button" className={btnPrimary} disabled={busy || (state.requires_code && !code.trim())}
                    onClick={async () => {
                        setBusy(true); setError('');
                        try {
                            await action('POST', { operation: 'disable', ...(recovery ? { recovery_code: code } : { code }) });
                            setMode(''); setCode(''); await load();
                        } catch (err) { setError(err.message); } finally { setBusy(false); }
                    }}>{t('Remove MFA')}</button>
                <button type="button" className={btnOutline} disabled={busy} onClick={() => setMode('')}>{t('Cancel')}</button>
            </> : <div className="flex flex-wrap gap-2">
                <button type="button" className={btnPrimary} onClick={() => { setError(''); setMode('setup'); }}>
                    {configured ? t('Re-register MFA') : t('Set up MFA')}
                </button>
                {!state.enforced && state.status !== 'not_configured' && <button type="button" className={btnOutline} onClick={() => { setError(''); setMode('disable'); }}>{t('Remove MFA')}</button>}
            </div>}
        </div>
        <div className="mt-4">
        <TableModule key={JSON.stringify(state.devices)} config={devices} data={state.devices.map(device => ({ ...device, id: String(device.id) }))} />
        </div>
    </>;
}

export function UserPreferences(props) {
    const [selectedDays, setSelectedDays] = useState(props.days);
    return <Tabs label={t('User preferences')} items={[
        { value: 'notifications', label: t('Notifications'), icon: Mails, content: <Notifications props={props} selectedDays={selectedDays} setSelectedDays={setSelectedDays} /> },
        { value: 'authentication', label: t('Authentication'), icon: KeyRound, content: <Authentication props={props} /> },
    ]} />;
}
