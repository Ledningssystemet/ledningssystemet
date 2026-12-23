const trackerKey = Symbol.for('ledningssystemet.requestProgress');

function createTracker() {
    let active = 0;
    let writes = 0;
    let total = 0;
    let completed = 0;
    let hideTimer;
    let snapshot = { active, writes, total, completed };
    const listeners = new Set();

    const notify = () => {
        snapshot = { active, writes, total, completed };
        listeners.forEach(listener => listener());
    };

    function start(method) {
        clearTimeout(hideTimer);
        const write = !['GET', 'HEAD', 'OPTIONS'].includes(String(method || 'GET').toUpperCase());
        active++;
        total++;
        if (write) writes++;
        notify();
        let finished = false;
        return () => {
            if (finished) return;
            finished = true;
            active--;
            completed++;
            if (write) writes--;
            notify();
            if (!active) {
                hideTimer = setTimeout(() => {
                    total = 0;
                    completed = 0;
                    notify();
                }, 300);
            }
        };
    }

    return {
        start,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        getSnapshot: () => snapshot,
    };
}

function install(tracker) {
    const originalFetch = window.fetch;
    if (originalFetch) {
        window.fetch = function (input, init) {
            const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
            const finish = tracker.start(method);
            try {
                return originalFetch.apply(this, arguments).then(
                    response => { finish(); return response; },
                    error => { finish(); throw error; },
                );
            } catch (error) {
                finish();
                throw error;
            }
        };
    }

    const prototype = window.XMLHttpRequest?.prototype;
    if (!prototype) return;
    const open = prototype.open;
    const send = prototype.send;
    const requests = new WeakMap();

    prototype.open = function (method) {
        const result = open.apply(this, arguments);
        const previous = requests.get(this);
        if (previous?.finish) previous.finish();
        requests.set(this, { method });
        return result;
    };

    prototype.send = function () {
        const request = requests.get(this);
        if (!request || request.finish) return send.apply(this, arguments);
        const finishTracking = tracker.start(request.method);
        const finish = () => {
            this.removeEventListener('loadend', finish);
            if (request.finish === finish) request.finish = null;
            finishTracking();
        };
        request.finish = finish;
        this.addEventListener('loadend', finish);
        try {
            return send.apply(this, arguments);
        } catch (error) {
            finish();
            throw error;
        }
    };
}

const tracker = typeof window === 'undefined'
    ? createTracker()
    : (window[trackerKey] ??= createTracker());

if (typeof window !== 'undefined' && !tracker.installed) {
    install(tracker);
    tracker.installed = true;
}

export default tracker;
