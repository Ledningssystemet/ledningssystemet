import React, { useState } from 'react';
import * as Label from '@radix-ui/react-label';
import { AlertList } from './AlertList.jsx';
import { flattenErrors } from './authHelpers.js';
import { inputClass, labelClass, primaryButtonClass } from './authStyles.jsx';
import { t } from '../../lib/i18n';

export function MfaCodeInput({ code, setCode, recovery, setRecovery, id }) {
    return <>
        <Label.Root className={labelClass} htmlFor={id}>{recovery ? t('Recovery code') : t('Authentication code')}</Label.Root>
        <input id={id} className={inputClass} value={code} autoComplete="one-time-code"
            inputMode={recovery ? 'text' : 'numeric'}
            onChange={event => setCode(recovery ? event.target.value : event.target.value.replace(/\D/g, '').slice(0, 6))} />
        <button type="button" className="mb-3 text-sm underline" onClick={() => { setCode(''); setRecovery(!recovery); }}>
            {recovery ? t('Use authentication code') : t('Use a recovery code')}
        </button>
    </>;
}

export function MfaSetupForm({ start, confirm, onComplete, onCancel, needsExistingCode = false, finishImmediately = false, texts }) {
    const [existingCode, setExistingCode] = useState('');
    const [recovery, setRecovery] = useState(false);
    const [verificationCode, setVerificationCode] = useState('');
    const [setup, setSetup] = useState(null);
    const [complete, setComplete] = useState(false);
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState([]);

    const perform = async callback => {
        setBusy(true);
        setErrors([]);
        try {
            await callback();
        } catch (error) {
            const details = flattenErrors(error?.response?.data?.errors || error?.body?.errors);
            setErrors(details.length ? details : [error?.response?.data?.message || error?.message || texts.genericError]);
        } finally {
            setBusy(false);
        }
    };

    return <>
        <AlertList errors={errors} status="" />
        {!setup ? <>
            {needsExistingCode && <>
                <p className="mb-3 text-sm">{t('A recovery code is consumed when setup starts, even if you cancel.')}</p>
                <MfaCodeInput code={existingCode} setCode={setExistingCode} recovery={recovery} setRecovery={setRecovery} id="mfa-existing-code" />
            </>}
            <button type="button" className={primaryButtonClass} disabled={busy || (needsExistingCode && !existingCode.trim())}
                onClick={() => perform(async () => setSetup(await start(recovery ? { recovery_code: existingCode } : { code: existingCode })))}>
                {texts.action}
            </button>
        </> : <>
            <div className="mb-3 block rounded-md border bg-muted p-3">
                <p className="mb-2 font-semibold">{texts.scanQr}</p>
                <div dangerouslySetInnerHTML={{ __html: setup.svg }} />
            </div>
            <div className="mb-3 block rounded-md border bg-muted p-3">
                <p className="mb-2 font-semibold">{texts.recoveryCodes}</p>
                <p className="mb-2 text-sm text-muted-foreground">{texts.saveRecoveryCodes}</p>
                <ul className="mb-0 list-disc space-y-1 pl-5 font-mono text-sm">
                    {setup.recoveryCodes.map(code => <li key={code}>{code}</li>)}
                </ul>
            </div>
            {complete ? <>
                <p role="status">{t('MFA setup is complete. Save your recovery codes before continuing.')}</p>
                <button type="button" className={primaryButtonClass} onClick={onComplete}>{t('Done')}</button>
            </> : <>
                <Label.Root className={labelClass} htmlFor="mfa-verification-code">{texts.verificationCode}</Label.Root>
                <input className={inputClass} id="mfa-verification-code" type="text" inputMode="numeric"
                    autoComplete="one-time-code" placeholder="000000" maxLength={6} value={verificationCode}
                    onChange={event => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
                <p className="mt-2 text-sm text-muted-foreground">{texts.enterCode}</p>
                <button type="button" className={primaryButtonClass} disabled={busy || verificationCode.length !== 6}
                    onClick={() => perform(async () => {
                        await confirm(verificationCode, setup.setupToken);
                        if (finishImmediately) onComplete(); else setComplete(true);
                    })}>{texts.confirm}</button>
            </>}
        </>}
        {onCancel && !complete && <button type="button" disabled={busy} className="mt-3 text-sm underline" onClick={onCancel}>{t('Cancel')}</button>}
    </>;
}
