import React, { useState } from 'react';
import { AlertList } from './AlertList.jsx';
import { MfaSetupForm } from './MfaSetupForm.jsx';
import { primaryButtonClass, warningClass } from './authStyles.jsx';

export function MfaEnforcementForm({ props }) {
    const [localErrors, setLocalErrors] = useState([]);
    const [stopping, setStopping] = useState(false);

    const stopImpersonation = async () => {
        setStopping(true);
        setLocalErrors([]);
        try {
            await window.axios.post(props.impersonationStopUrl, {}, {
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': props.csrfToken },
            });
            window.location.assign('/');
        } catch (error) {
            setLocalErrors([props.texts.genericError]);
            setStopping(false);
        }
    };

    const startSetup = async () => {
        await window.axios.post(props.formAction, {}, {
            headers: { Accept: 'application/json' },
        });

        const [qrResponse, recoveryResponse] = await Promise.all([
            window.axios.get(props.qrCodeUrl, { headers: { Accept: 'application/json' } }),
            window.axios.get(props.recoveryCodesUrl, { headers: { Accept: 'application/json' } }),
        ]);

        if (!qrResponse?.data?.svg || !Array.isArray(recoveryResponse?.data) || !recoveryResponse.data.length) {
            throw new Error(props.texts.genericError);
        }
        return { svg: qrResponse.data.svg, recoveryCodes: recoveryResponse.data };
    };

    const confirmSetup = async code => {
        await window.axios.post(props.confirmAction, { code }, {
            headers: { Accept: 'application/json' },
        });
    };

    return (
        <>
            <div className={warningClass} role="alert">
                {props.impersonationStopUrl ? props.texts.impersonationMfaMessage : props.texts.message}
            </div>
            <AlertList errors={localErrors} status={''} />
            {props.impersonationStopUrl ? (
                <button className={primaryButtonClass} type="button" onClick={stopImpersonation} disabled={stopping}>
                    {props.texts.stopImpersonation}
                </button>
            ) : (
                <MfaSetupForm start={startSetup} confirm={confirmSetup} texts={props.texts}
                    finishImmediately onComplete={() => window.location.assign('/')} />
            )}
        </>
    );
}
