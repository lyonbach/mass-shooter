import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createStatistics } from '../game/statistics.js';

test('signed-in runs use server IDs and fall back to unranked IDs on registration failure', async () => {
    const saved = new Map([['blackout.session', { token: 'token' }]]);
    const elements = new Map();
    const element = () => ({
        addEventListener() {}, replaceChildren() {}, append() {}, setAttribute() {},
        hidden: false, value: '', disabled: false
    });
    const previous = Object.fromEntries(['location', 'window', 'document', 'fetch', 'crypto'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    const requests = [];
    const issued = '26fa9970-b9c3-42b0-8c11-b518ba43599b';
    let fail = false;
    Object.assign(globalThis, {
        location: { hostname: 'localhost', search: '' },
        window: { addEventListener() {} },
        document: { createElement: element },
        fetch: async (url, options) => {
            requests.push({ url, options });
            if (url.endsWith('/auth/me')) return { ok: true, json: async () => ({ user: { id: '00000000-0000-4000-8000-000000000001', username: 'pilot' } }) };
            if (url.endsWith('/statistics/runs') && options.method === 'POST') {
                return fail ? { ok: false, status: 429 } : { ok: true, json: async () => ({ id: issued }) };
            }
            if (url.endsWith('/statistics')) return { ok: true, json: async () => ({ runs: [], badges: [] }) };
            return { ok: true, json: async () => ({ saved: true }) };
        }
    });
    Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
    const runtime = {
        $: id => { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
        g: { score: 0, wave: 1 }, settings: { difficulty: 'normal', language: 'en' },
        read: (key, fallback) => saved.get(key) ?? fallback,
        write: (key, value) => (saved.set(key, structuredClone(value)), true),
        t: key => key, clock: String, dialog: { addEventListener() {} },
        updateBadgeAccount() {}, updateCheckpointMenu() {}, updatePilotLabel() {},
        setBadgeSyncState() {}, setBadgeAwards: () => false, refreshScores() {},
        resetWaveBadges() {}, hasBadge: () => false
    };
    try {
        const statistics = createStatistics(runtime);
        assert.equal(await statistics.initializePlayerSession(), true);
        assert.equal(await statistics.prepareStatisticsRun(), issued);
        statistics.startStatisticsRun(issued);
        assert.equal(statistics.saveWaveStatistics().run.id, issued);
        fail = true;
        const warning = console.warn;
        console.warn = () => {};
        try {
            assert.equal(await statistics.prepareStatisticsRun(), null);
        } finally {
            console.warn = warning;
        }
        statistics.startStatisticsRun(null);
        assert.notEqual(statistics.saveWaveStatistics().run.id, issued);
        assert.ok(requests.some(({ url, options }) => url.endsWith('/statistics/runs') && options.method === 'POST'));
        await new Promise(resolve => setImmediate(resolve));
    } finally {
        for (const [key, descriptor] of Object.entries(previous)) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else delete globalThis[key];
        }
    }
});
