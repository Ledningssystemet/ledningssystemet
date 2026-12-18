import axios from 'axios';

export function isRequestAborted(error: unknown, signal?: AbortSignal): boolean {
    if (signal?.aborted || axios.isCancel(error)) return true;
    if (typeof error !== 'object' || error === null) return false;

    const name = 'name' in error ? error.name : undefined;
    const code = 'code' in error ? error.code : undefined;
    const message = 'message' in error ? error.message : undefined;

    return name === 'AbortError'
        || name === 'CanceledError'
        || code === 'ERR_CANCELED'
        || (code === 'ECONNABORTED' && typeof message === 'string' && /request aborted/i.test(message));
}
