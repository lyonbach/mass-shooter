import { BADGE_MAPPING, BADGE_RULES } from '../badge-data.js';

const achievementIds = new Set(BADGE_RULES.map(rule => rule.id));
const awardableIds = new Set([...achievementIds,
    ...Object.keys(BADGE_MAPPING).filter(id => BADGE_MAPPING[id].awardOn === 'moderation')]);

export function validBadgeAwards(awards) {
    return Array.isArray(awards) && awards.length <= awardableIds.size
        && new Set(awards.map(award => award?.id)).size === awards.length
        && awards.every(award => award && awardableIds.has(award.id)
            && Number.isSafeInteger(award.earnedAt) && award.earnedAt >= 0 && award.earnedAt <= 8_640_000_000_000);
}

export function createBadges(runtime) {
    const { $, arena, settings, t } = runtime;
    const rules = new Map(BADGE_RULES.map(rule => [rule.id, rule]));
    const cache = new Map(), waiting = new Map();
    let modulePromise, accountId = null, awards = null, syncState = '', rendered = '';
    const waveBadges = [];
    let waveBadgeLocale;
    let wavePopupTimer;
    let zoom = null;
    const zoomPreview = document.createElement('div');
    zoomPreview.className = 'badge-zoom';
    zoomPreview.hidden = true;
    zoomPreview.setAttribute('aria-hidden', 'true');
    runtime.dialog.append(zoomPreview);
    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer.unobserve(entry.target);
            const draw = waiting.get(entry.target);
            waiting.delete(entry.target);
            void draw?.();
        }
    });
    const translate = labels => labels[settings.language] ?? labels.en ?? '';
    function pruneThumbnails() {
        if (zoom && !zoom.frame.isConnected) hideBadgeZoom();
        for (const target of waiting.keys()) {
            if (target.isConnected) continue;
            observer.unobserve(target);
            waiting.delete(target);
        }
    }
    function thumbnail(id, locale, size) {
        const key = `${id}/${locale}/${size}`;
        if (!cache.has(key)) {
            if (!modulePromise) {
                modulePromise = import(new URL('assets/badges/badge.js', document.baseURI).href)
                    .catch(error => { modulePromise = null; throw error; });
            }
            const promise = modulePromise
                .then(({ Badge }) => new Badge({ ...BADGE_MAPPING[id], id }).draw(locale, { width: size, height: size }))
                .catch(error => { cache.delete(key); throw error; });
            cache.set(key, promise);
        }
        return cache.get(key);
    }
    function copyThumbnail(source) {
        const canvas = document.createElement('canvas');
        canvas.width = source.width; canvas.height = source.height;
        canvas.lang = source.lang;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', source.getAttribute('aria-label'));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Could not create a badge thumbnail context');
        context.drawImage(source, 0, 0);
        return canvas;
    }
    function hideBadgeZoom() {
        zoom = null;
        zoomPreview.hidden = true;
        zoomPreview.replaceChildren();
    }
    function earnedLabel(award) {
        return t('badges.earned', {
            date: new Date(award.earnedAt * 1000).toLocaleDateString(settings.language)
        });
    }
    async function showBadgeZoom(frame, id, locale, award) {
        const debrief = !award;
        if (!frame.isConnected || locale !== settings.language || (debrief
            ? runtime.dialog.open || $('boss-debrief-panel').hidden
            : !runtime.dialog.open || $('hall-content').hidden)) return;
        (debrief ? arena : runtime.dialog).append(zoomPreview);
        const current = { frame, locale };
        zoom = current;
        const image = document.createElement('div'), description = document.createElement('p');
        image.className = 'badge-zoom-artwork';
        image.textContent = t('badges.loading');
        description.className = 'badge-zoom-description';
        description.textContent = translate(BADGE_MAPPING[id].description);
        zoomPreview.replaceChildren(image);
        if (award) {
            const date = document.createElement('time');
            date.className = 'badge-zoom-date';
            date.dateTime = new Date(award.earnedAt * 1000).toISOString();
            date.textContent = earnedLabel(award);
            zoomPreview.append(date);
        }
        zoomPreview.append(description);
        zoomPreview.hidden = false;
        const rect = frame.getBoundingClientRect(), preview = zoomPreview.getBoundingClientRect();
        const margin = 16, width = document.documentElement.clientWidth, height = window.innerHeight;
        let left = rect.right + margin;
        if (left + preview.width > width - margin) left = rect.left - preview.width - margin;
        if (left < margin) left = rect.left + rect.width / 2 - preview.width / 2;
        const top = rect.top + rect.height / 2 - preview.height / 2;
        zoomPreview.style.left = `${Math.max(margin, Math.min(left, width - preview.width - margin))}px`;
        zoomPreview.style.top = `${Math.max(margin, Math.min(top, height - preview.height - margin))}px`;
        try {
            const source = await thumbnail(id, locale, 640);
            if (zoom !== current || !frame.isConnected) return;
            image.replaceChildren(copyThumbnail(source));
        } catch (error) {
            console.warn(`Unable to enlarge badge ${id}`, error);
            if (zoom === current) image.textContent = t('badges.artError');
        }
    }
    function bindBadgeZoom(frame, id, locale, award) {
        frame.tabIndex = 0;
        frame.setAttribute('role', 'img');
        frame.setAttribute('aria-label', [translate(BADGE_MAPPING[id].name), translate(BADGE_MAPPING[id].description)].filter(Boolean).join('. '));
        frame.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'touch') void showBadgeZoom(frame, id, locale, award);
        });
        frame.addEventListener('pointerleave', () => {
            if (zoom?.frame === frame && document.activeElement !== frame) hideBadgeZoom();
        });
        frame.addEventListener('focus', () => void showBadgeZoom(frame, id, locale, award));
        frame.addEventListener('blur', () => {
            if (zoom?.frame === frame) hideBadgeZoom();
        });
    }
    function artwork(id, size, award) {
        const frame = document.createElement('div'), locale = settings.language;
        frame.className = 'badge-artwork';
        frame.style.width = frame.style.height = `${size}px`;
        bindBadgeZoom(frame, id, locale, award);
        waiting.set(frame, async () => {
            try {
                const source = await thumbnail(id, locale, size);
                if (!frame.isConnected || locale !== settings.language) return;
                frame.replaceChildren(copyThumbnail(source));
            } catch (error) {
                console.warn(`Unable to render badge ${id}`, error);
                if (frame.isConnected && locale === settings.language) {
                    frame.classList.add('badge-artwork-error');
                    frame.textContent = t('badges.artError');
                }
            }
        });
        observer.observe(frame);
        return frame;
    }
    function badgeCard(id, award) {
        const definition = BADGE_MAPPING[id], rule = rules.get(id);
        const card = document.createElement('article'), name = document.createElement('h4');
        const state = document.createElement('small');
        card.className = `badge-card${award ? ' earned' : ' locked'}`;
        name.textContent = translate(definition.name);
        state.textContent = award ? earnedLabel(award) : t(rule ? 'badges.locked' : 'badges.unavailable');
        if (award) card.append(artwork(id, 128, award));
        card.append(name, state);
        return card;
    }
    function renderBadges(force = false) {
        if (zoom && zoom.locale !== settings.language) hideBadgeZoom();
        if ($('hall-content').hidden || !runtime.dialog.open) return;
        const signature = JSON.stringify([accountId, settings.language, awards]);
        $('badges-note').textContent = t(accountId ? 'badges.note' : 'badges.signIn');
        $('badges-status').textContent = accountId ? t(syncState === 'error' ? 'badges.syncError'
            : syncState === 'loading' || awards === null ? 'badges.loading' : 'badges.collected', {
                count: awards?.filter(award => achievementIds.has(award.id)).length ?? 0, total: BADGE_RULES.length
            }) : '';
        if (!force && signature === rendered) return;
        rendered = signature;
        const list = $('your-badges');
        list.replaceChildren();
        if (accountId && awards !== null) {
            const acquired = new Map(awards.map(award => [award.id, award]));
            for (const id of Object.keys(BADGE_MAPPING)) {
                if (!BADGE_MAPPING[id].awardOn || acquired.has(id)) list.append(badgeCard(id, acquired.get(id)));
            }
        }
        pruneThumbnails();
    }
    function updateBadgeAccount(id) {
        if (accountId !== id) {
            accountId = id; awards = null; syncState = ''; rendered = '';
            $('your-badges').replaceChildren();
            pruneThumbnails();
        }
        renderBadges();
    }
    function setBadgeAwards(id, incoming) {
        if (id !== accountId) return false;
        if (!validBadgeAwards(incoming)) throw new Error('Invalid badge awards response');
        const next = incoming.map(award => ({ id: award.id, earnedAt: award.earnedAt })).sort((a, b) => a.id.localeCompare(b.id));
        const changed = awards !== null && JSON.stringify(awards) !== JSON.stringify(next);
        awards = next; syncState = ''; renderBadges();
        return changed;
    }
    function setBadgeSyncState(state) { syncState = state; renderBadges(); }
    function waveBadge(id, { preview = false, onArtwork } = {}) {
        const locale = settings.language, name = translate(BADGE_MAPPING[id].name);
        const frame = document.createElement('span');
        frame.className = 'wave-badge-art';
        frame.title = name;
        frame.textContent = name;
        if (preview) bindBadgeZoom(frame, id, locale);
        void thumbnail(id, locale, 144).then(source => {
            if (!frame.isConnected || locale !== settings.language) return;
            frame.replaceChildren(copyThumbnail(source));
            onArtwork?.();
        }).catch(error => console.warn(`Unable to render wave badge ${id}`, error));
        return frame;
    }
    function appendWaveBadge(id) {
        $('wave-badge-hud').append(waveBadge(id));
        $('wave-debrief-badges').append(waveBadge(id, { preview: true }));
        $('wave-badge-report').hidden = false;
    }
    function clearWavePopup() {
        clearTimeout(wavePopupTimer);
        $('wave-badge-popup').hidden = true;
        $('wave-badge-popup-items').replaceChildren();
    }
    function holdWavePopup(duration = 3200) {
        clearTimeout(wavePopupTimer);
        wavePopupTimer = setTimeout(clearWavePopup, duration);
    }
    function resetWaveBadges() {
        clearWavePopup();
        waveBadges.length = 0;
        waveBadgeLocale = settings.language;
        $('wave-badge-hud').replaceChildren();
        $('wave-badge-status').textContent = '';
        $('wave-debrief-badges').replaceChildren();
        $('wave-badge-report').hidden = true;
    }
    function showWaveBadge(id) {
        waveBadges.push(id);
        appendWaveBadge(id);
        const popup = $('wave-badge-popup'), item = document.createElement('div'), label = document.createElement('strong');
        const name = translate(BADGE_MAPPING[id].name);
        label.textContent = name;
        item.append(waveBadge(id, { onArtwork: holdWavePopup }), label);
        $('wave-badge-popup-items').append(item);
        popup.hidden = false;
        holdWavePopup(6500);
        $('wave-badge-status').textContent = t('waveDebrief.earned', { badges: name });
    }
    function localizeWaveBadges() {
        if (waveBadgeLocale === settings.language) return;
        clearWavePopup();
        waveBadgeLocale = settings.language;
        $('wave-badge-hud').replaceChildren();
        $('wave-badge-status').textContent = '';
        $('wave-debrief-badges').replaceChildren();
        for (const id of waveBadges) appendWaveBadge(id);
    }
    function addScoreBadges(row, incoming) {
        if (!incoming.length) return;
        const ranked = [...incoming].sort((a, b) => b.earnedAt - a.earnedAt || a.id.localeCompare(b.id));
        const previews = document.createElement('div');
        previews.className = 'badge-previews';
        for (const award of ranked.slice(0, 3)) previews.append(artwork(award.id, 48, award));
        const details = document.createElement('details'), summary = document.createElement('summary');
        details.className = 'pilot-badges';
        summary.textContent = t('badges.view', { count: incoming.length });
        details.append(summary);
        details.addEventListener('toggle', () => {
            if (!details.open && zoom && details.contains(zoom.frame)) hideBadgeZoom();
            if (!details.open || details.childElementCount > 1) return;
            const collection = document.createElement('div');
            collection.className = 'badge-collection';
            for (const award of ranked) collection.append(badgeCard(award.id, award));
            details.append(collection);
            pruneThumbnails();
        });
        const heading = row.querySelector('.hall-score-heading');
        heading.insertBefore(previews, heading.lastElementChild);
        row.append(details);
    }
    runtime.dialog.addEventListener('close', hideBadgeZoom);
    runtime.dialog.addEventListener('scroll', hideBadgeZoom, true);
    $('overlay').addEventListener('scroll', hideBadgeZoom, true);
    window.addEventListener('resize', hideBadgeZoom);
    return { updateBadgeAccount, setBadgeAwards, setBadgeSyncState, renderBadges, addScoreBadges, pruneThumbnails, hideBadgeZoom,
        hasBadge: id => awards?.some(award => award.id === id) ?? false, resetWaveBadges, showWaveBadge, localizeWaveBadges };
}
