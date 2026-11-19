// ==========================================
// VTT TABLETOP ENGINE (js/vtt.js)
// Core VTT: Token Movement, Horde Spawner, Wall/Pillar Collision & Raycasted Fog of War
// ==========================================

window.canvas = null; window.ctx = null;
window.isDrawing = false; window.lastX = 0; window.lastY = 0;
window.activeToken = null; window.resizingToken = null;
window.isPanning = false; 
window.startPanX = 0; window.startPanY = 0; 
window.startCamX = 0; window.startCamY = 0;
window.cameraX = 0; window.cameraY = 0;
window.currentZoom = 1.0; 
window.currentTool = 'selector'; 
window.strokeColor = '#10b981'; window.strokeWidth = 2;
window.mapWidth = 2000; window.mapHeight = 1400;

window.mapAssets = {};
window.activeMapBg = null;

window.selectedTokens = new Set();
window.initialSelectedTokens = new Set();
window.isBoxSelecting = false;
window.selectionStartX = 0; window.selectionStartY = 0;
window.selectionBoxEl = null;
window.dragOffsets = new Map();

// Interactive Horde / Multi-Spawn State
window.pendingSpawnBatch = null;
window.spawnPreviewEl = null;

// Clean out any old built-in tiles/props from the Token Vault so only user tokens remain!
(function cleanVaultTokens() {
    let raw = [];
    try { raw = JSON.parse(localStorage.getItem('conflict_vault_tokens') || '[]'); } catch (e) { raw = []; }
    const cleaned = raw.filter(t => t && !String(t.id || '').startsWith('builtin-') && t.category !== 'tile' && t.category !== 'prop');
    localStorage.setItem('conflict_vault_tokens', JSON.stringify(cleaned));
    window.vaultTokenLibrary = cleaned;
})();

// Mapmaker Wall, Door & Vision State
window.vttWalls = [];
window.isDrawingWall = false;
window.wallStartPt = null;
window.wallPreviewPt = null;
window.dmSimulatePlayerVision = false; // DM sees full map by default

window.saveMapDebounce = null;
window.saveMapState = function() {
    if (window.isDM && window.fs && window.mapSavePath) {
        clearTimeout(window.saveMapDebounce);
        window.saveMapDebounce = setTimeout(() => {
            const state = {
                img: window.activeMapBg,
                w: window.mapWidth,
                h: window.mapHeight,
                assets: window.mapAssets,
                walls: window.vttWalls
            };
            try {
                window.fs.writeFile(window.mapSavePath, JSON.stringify(state), 'utf-8', () => {});
            } catch(e){}
        }, 800);
    }
};

window.compressImageFile = function(file, maxDim = 1600, mime = 'image/jpeg', quality = 0.75) {
    return new Promise((resolve) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            if (w > maxDim || h > maxDim) {
                const scale = maxDim / Math.max(w, h);
                w = Math.round(w * scale);
                h = Math.round(h * scale);
            }
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            resolve({ dataUrl: c.toDataURL(mime, quality), width: w, height: h });
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            resolve(null);
        };
        img.src = url;
    });
};

window.applyVisibility = function(el, isHidden) {
    if (isHidden) el.classList.add('is-hidden'); else el.classList.remove('is-hidden');
};

window.clearSelection = function() {
    window.selectedTokens.forEach(el => el.classList.remove('selected'));
    window.selectedTokens.clear();
};

window.updateCamera = function() {
    const mapLayer = document.getElementById('vtt-map-layer');
    const scrollArea = document.getElementById('vtt-scroll-area');
    if (!mapLayer || !scrollArea) return;
    
    scrollArea.style.overflow = 'hidden';
    const viewW = scrollArea.clientWidth; const viewH = scrollArea.clientHeight;
    const maxW = window.mapWidth * window.currentZoom; const maxH = window.mapHeight * window.currentZoom;

    if (maxW < viewW) window.cameraX = (viewW - maxW) / 2;
    else window.cameraX = Math.max(viewW - maxW, Math.min(0, window.cameraX));

    if (maxH < viewH) window.cameraY = (viewH - maxH) / 2;
    else window.cameraY = Math.max(viewH - maxH, Math.min(0, window.cameraY));

    mapLayer.style.transform = `translate(${window.cameraX}px, ${window.cameraY}px) scale(${window.currentZoom})`;
    mapLayer.style.transformOrigin = "0 0";
};

// ==========================================
// MULTI-TOKEN & NPC HORDE SPAWNER ENGINE
// ==========================================
window.getViewportMapCenter = function() {
    const scrollArea = document.getElementById('vtt-scroll-area');
    const viewW = scrollArea ? scrollArea.clientWidth : 800;
    const viewH = scrollArea ? scrollArea.clientHeight : 600;
    const cx = ((viewW / 2) - window.cameraX) / (window.currentZoom || 1);
    const cy = ((viewH / 2) - window.cameraY) / (window.currentZoom || 1);
    return [
        Math.max(60, Math.min((window.mapWidth || 2000) - 120, cx)),
        Math.max(60, Math.min((window.mapHeight || 1400) - 120, cy))
    ];
};

window.computeFormationOffsets = function(count, formation = 'line', spacing = 110) {
    const offsets = [];
    const n = Math.max(1, Math.min(50, parseInt(count, 10) || 1));
    if (n === 1) return [{ dx: 0, dy: 0 }];

    if (formation === 'line') {
        const totalW = (n - 1) * spacing;
        for (let i = 0; i < n; i++) offsets.push({ dx: Math.round(i * spacing - totalW / 2), dy: 0 });
    } else if (formation === 'column') {
        const totalH = (n - 1) * spacing;
        for (let i = 0; i < n; i++) offsets.push({ dx: 0, dy: Math.round(i * spacing - totalH / 2) });
    } else if (formation === 'grid') {
        const cols = Math.ceil(Math.sqrt(n));
        const rows = Math.ceil(n / cols);
        for (let i = 0; i < n; i++) {
            const c = i % cols;
            const r = Math.floor(i / cols);
            offsets.push({
                dx: Math.round((c - (cols - 1) / 2) * spacing),
                dy: Math.round((r - (rows - 1) / 2) * spacing)
            });
        }
    } else if (formation === 'circle') {
        const radius = Math.max(spacing * 0.85, (n * spacing) / (2 * Math.PI));
        for (let i = 0; i < n; i++) {
            const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
            offsets.push({
                dx: Math.round(Math.cos(angle) * radius),
                dy: Math.round(Math.sin(angle) * radius)
            });
        }
    }
    return offsets;
};

window.executeBatchTokenSpawn = function(baseAsset, count = 1, formation = 'line', originX = null, originY = null) {
    const qty = Math.max(1, Math.min(50, parseInt(count, 10) || 1));
    const [defaultX, defaultY] = window.getViewportMapCenter();
    const baseX = originX !== null ? originX : defaultX;
    const baseY = originY !== null ? originY : defaultY;
    const size = baseAsset.w || 100;
    const spacing = Math.round(size * 1.05);

    const offsets = window.computeFormationOffsets(qty, formation, spacing);

    const baseCleanName = (baseAsset.name || 'Token').replace(/\s*#\d+$/, '').trim();
    let existingCount = 0;
    Object.values(window.mapAssets || {}).forEach(a => {
        if (a && a.name && a.name.startsWith(baseCleanName)) existingCount++;
    });

    const isAmbientProp = baseAsset.category === 'prop' || baseAsset.category === 'tile';
    const isHeroToken = !isAmbientProp && !baseAsset.isNpc;

    offsets.forEach((off, idx) => {
        const uniqueSuffix = Math.random().toString(36).substring(2, 8) + idx;
        const numberedName = (!isAmbientProp && (qty > 1 || existingCount > 0))
            ? `${baseCleanName} #${existingCount + idx + 1}`
            : baseCleanName;

        const tx = Math.max(25, Math.min((window.mapWidth || 2000) - 25, Math.round(baseX + off.dx)));
        const ty = Math.max(25, Math.min((window.mapHeight || 1400) - 25, Math.round(baseY + off.dy)));

        const tokenInstance = {
            id: `${window.myId}-${Date.now()}-${uniqueSuffix}`,
            name: numberedName,
            src: baseAsset.src || window.defaultAvatar,
            type: 'token',
            category: baseAsset.category || 'token',
            blocksLight: !!baseAsset.blocksLight,
            isAmbientLight: !!(isAmbientProp && baseAsset.hasLight),
            isHero: isHeroToken,
            isNpc: !!baseAsset.isNpc,
            ownerId: window.myId,
            x: tx,
            y: ty,
            w: size,
            h: baseAsset.h || size,
            z: baseAsset.z || 10,
            hp: baseAsset.hp !== undefined ? baseAsset.hp : undefined,
            ac: baseAsset.ac !== undefined ? baseAsset.ac : undefined,
            hidden: baseAsset.hidden !== undefined ? baseAsset.hidden : false,
            hasLight: baseAsset.hasLight !== undefined ? !!baseAsset.hasLight : isHeroToken,
            lightMult: baseAsset.lightMult || (isHeroToken ? 2.8 : 2.2)
        };

        window.placeTokenOnMap(tokenInstance, true);
    });
};

window.cancelInteractiveSpawnMode = function() {
    window.pendingSpawnBatch = null;
    if (window.spawnPreviewEl) {
        window.spawnPreviewEl.style.display = 'none';
        window.spawnPreviewEl.innerHTML = '';
    }
    const banner = document.getElementById('vtt-spawn-cursor-banner');
    if (banner) banner.style.display = 'none';
    const mapLayer = document.getElementById('vtt-map-layer');
    if (mapLayer && window.currentTool === 'selector') mapLayer.style.cursor = 'default';
};

window.startInteractiveSpawnMode = function(baseAsset, count = 1, formation = 'line') {
    const qty = Math.max(1, Math.min(50, parseInt(count, 10) || 1));
    const size = baseAsset.w || 100;
    const spacing = Math.round(size * 1.05);
    const offsets = window.computeFormationOffsets(qty, formation, spacing);

    window.pendingSpawnBatch = {
        baseAsset,
        count: qty,
        formation,
        offsets,
        size
    };

    const rpgView = document.getElementById('rpg-view');
    if (!rpgView || rpgView.style.display === 'none') {
        document.querySelector('[data-tab="rpg"]')?.click();
    }

    setTimeout(() => {
        if (window.initCanvas) window.initCanvas();
        const mapLayer = document.getElementById('vtt-map-layer');
        if (!mapLayer) return;

        if (!window.spawnPreviewEl) {
            window.spawnPreviewEl = document.createElement('div');
            window.spawnPreviewEl.id = 'vtt-spawn-ghost-layer';
            window.spawnPreviewEl.style.cssText = 'position:absolute; top:0; left:0; pointer-events:none; z-index:999;';
            mapLayer.appendChild(window.spawnPreviewEl);
        }

        window.spawnPreviewEl.innerHTML = '';
        offsets.forEach((off, idx) => {
            const ghost = document.createElement('div');
            ghost.style.cssText = `
                position:absolute;
                left:${off.dx - size / 2}px;
                top:${off.dy - (baseAsset.h || size) / 2}px;
                width:${size}px;
                height:${ baseAsset.h || size }px;
                border-radius:${ baseAsset.category === 'tile' ? '6px' : '50%' };
                border:2px dashed var(--accent-main);
                background:rgba(16, 185, 129, 0.22);
                box-shadow:0 0 16px rgba(16, 185, 129, 0.45);
                display:flex;
                align-items:center;
                justify-content:center;
                overflow:hidden;
                opacity:0.85;
            `;
            ghost.innerHTML = `
                <img src="${baseAsset.src || window.defaultAvatar}" style="width:100%; height:100%; object-fit:cover;">
                <span style="position:absolute; bottom:2px; background:rgba(0,0,0,0.85); color:var(--accent-main); font-size:10px; font-weight:bold; padding:1px 5px; border-radius:6px;">#${idx + 1}</span>
            `;
            window.spawnPreviewEl.appendChild(ghost);
        });
        window.spawnPreviewEl.style.display = 'block';
        mapLayer.style.cursor = 'crosshair';

        let banner = document.getElementById('vtt-spawn-cursor-banner');
        const rpgContainer = document.getElementById('rpg-view');
        if (rpgContainer && !banner) {
            banner = document.createElement('div');
            banner.id = 'vtt-spawn-cursor-banner';
            banner.style.cssText = 'position:absolute; top:68px; left:50%; transform:translateX(-50%); z-index:200; background:rgba(5,10,8,0.92); border:1px solid var(--accent-main); color:var(--text-main); padding:8px 16px; border-radius:10px; font-size:12.5px; font-weight:bold; display:flex; align-items:center; gap:12px; box-shadow:0 10px 30px rgba(0,0,0,0.7);';
            rpgContainer.appendChild(banner);
        }
        if (banner) {
            banner.innerHTML = `
                <span>🎯 Click anywhere on the map to place <strong style="color:var(--accent-main);">${qty}x ${baseAsset.name || 'Token'}</strong> (${formation.toUpperCase()})</span>
                <button type="button" class="outline-btn kokonut-btn" style="padding:3px 8px; font-size:11px; color:var(--accent-alert); border-color:var(--accent-alert);" onclick="window.cancelInteractiveSpawnMode()">✕ Cancel (ESC)</button>
            `;
            banner.style.display = 'flex';
        }
    }, 60);
};

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (window.pendingSpawnBatch) window.cancelInteractiveSpawnMode();
        if (window.aimState && window.aimState.active) {
            window.aimState.waypoints = [];
            window.aimState.cursorPt = null;
        }
    }
});

// ==========================================
// CAMERA & TOKEN INTERACTION HANDLERS
// ==========================================
if (window.vttWheelHandler) document.removeEventListener('wheel', window.vttWheelHandler);
window.vttWheelHandler = (e) => {
    const cropModal = document.getElementById('crop-modal');
    if (cropModal && cropModal.style.display !== 'none') return; 

    const scrollArea = document.getElementById('vtt-scroll-area');
    if (scrollArea && scrollArea.contains(e.target)) {
        e.preventDefault(); 
        const zoomStep = 0.1; const oldZoom = window.currentZoom;
        if (e.deltaY < 0) window.currentZoom = Math.min(3.0, window.currentZoom + zoomStep);
        else window.currentZoom = Math.max(0.1, window.currentZoom - zoomStep);
        
        const rect = scrollArea.getBoundingClientRect();
        const mouseX = e.clientX - rect.left; const mouseY = e.clientY - rect.top;
        window.cameraX = mouseX - (mouseX - window.cameraX) * (window.currentZoom / oldZoom);
        window.cameraY = mouseY - (mouseY - window.cameraY) * (window.currentZoom / oldZoom);
        window.updateCamera();
    }
};
document.addEventListener('wheel', window.vttWheelHandler, { passive: false }); 

if (window.vttMousedownHandler) document.removeEventListener('mousedown', window.vttMousedownHandler);
window.vttMousedownHandler = (e) => {
    const scrollArea = document.getElementById('vtt-scroll-area');
    if (e.button === 1 && scrollArea && scrollArea.contains(e.target)) { 
        window.isPanning = true; window.startPanX = e.clientX; window.startPanY = e.clientY;
        window.startCamX = window.cameraX; window.startCamY = window.cameraY;
        scrollArea.style.cursor = 'grabbing'; e.preventDefault(); 
    }
};
document.addEventListener('mousedown', window.vttMousedownHandler);

window.vttRafPending = false;
window.lastBroadcasts = {};

if (window.vttMousemoveHandler) document.removeEventListener('mousemove', window.vttMousemoveHandler);
window.vttMousemoveHandler = (e) => {
    if (window.isPanning || window.activeToken || window.resizingToken) e.preventDefault();

    if (window.pendingSpawnBatch && window.spawnPreviewEl) {
        const mapLayer = document.getElementById('vtt-map-layer');
        if (mapLayer) {
            const rect = mapLayer.getBoundingClientRect();
            const mx = (e.clientX - rect.left) / (window.currentZoom || 1);
            const my = (e.clientY - rect.top) / (window.currentZoom || 1);
            window.spawnPreviewEl.style.left = Math.round(mx) + 'px';
            window.spawnPreviewEl.style.top = Math.round(my) + 'px';
        }
    }

    if (window.isDrawing) {
        const [currentX, currentY] = getMousePosition(e);
        if (!window.ctx) return;
        const dist = Math.hypot(currentX - window.lastX, currentY - window.lastY);
        if (dist < 2.5) return;
        window.ctx.beginPath(); window.ctx.moveTo(window.lastX, window.lastY); window.ctx.lineTo(currentX, currentY); window.ctx.strokeStyle = window.strokeColor; window.ctx.lineWidth = window.strokeWidth; window.ctx.stroke();
        const now = Date.now();
        if (now - (window._lastDrawNetTime || 0) > 25) {
            if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({ action: 'canvas_draw', userId: window.myId, x0: window.lastX, y0: window.lastY, x1: currentX, y1: currentY, color: window.strokeColor, width: window.strokeWidth }));
            window._lastDrawNetTime = now;
        }
        [window.lastX, window.lastY] = [currentX, currentY];
        return;
    }

    if (window.vttRafPending) return;
    window.vttRafPending = true;

    const clientX = e.clientX; const clientY = e.clientY; const shiftKey = e.shiftKey;

    requestAnimationFrame(() => {
        window.vttRafPending = false;
        
        const scrollArea = document.getElementById('vtt-scroll-area'); 
        const mapLayer = document.getElementById('vtt-map-layer');
        
        if (window.isPanning && scrollArea) { 
            window.cameraX = window.startCamX + (clientX - window.startPanX); 
            window.cameraY = window.startCamY + (clientY - window.startPanY); 
            window.updateCamera(); 
            return;
        }
        
        if (window.resizingToken) {
            const dx = (clientX - window.startResizeX) / window.currentZoom;
            const newW = Math.max(20, window.startResizeW + dx * 2);
            const newH = newW / window.startResizeAspect;
            window.resizingToken.style.width = newW + 'px'; window.resizingToken.style.height = newH + 'px';
            const tokenId = window.resizingToken.id.replace('map-token-', '');
            if (window.mapAssets[tokenId]) { window.mapAssets[tokenId].w = newW; window.mapAssets[tokenId].h = newH; }
            
            const now = Date.now();
            if (now - (window.lastBroadcasts[tokenId] || 0) > 30) {
                if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({ action: 'token_resize', userId: window.myId, tokenId: tokenId, w: newW, h: newH }));
                window.lastBroadcasts[tokenId] = now;
            }
            return; 
        }
        
        if (window.isBoxSelecting && window.selectionBoxEl) {
            const mapRect = mapLayer.getBoundingClientRect();
            const currentX = (clientX - mapRect.left) / window.currentZoom;
            const currentY = (clientY - mapRect.top) / window.currentZoom;
            const x = Math.min(window.selectionStartX, currentX); const y = Math.min(window.selectionStartY, currentY);
            const w = Math.abs(currentX - window.selectionStartX); const h = Math.abs(currentY - window.selectionStartY);
            
            window.selectionBoxEl.style.left = x + 'px'; window.selectionBoxEl.style.top = y + 'px';
            window.selectionBoxEl.style.width = w + 'px'; window.selectionBoxEl.style.height = h + 'px';
            
            const boxRect = { left: x, top: y, right: x + w, bottom: y + h };
            
            document.querySelectorAll('.asset-item').forEach(el => {
                const ex = parseFloat(el.style.left) || 0; const ey = parseFloat(el.style.top) || 0;
                if (ex >= boxRect.left && ex <= boxRect.right && ey >= boxRect.top && ey <= boxRect.bottom) {
                    window.selectedTokens.add(el); el.classList.add('selected');
                } else {
                    if (!window.initialSelectedTokens.has(el)) { window.selectedTokens.delete(el); el.classList.remove('selected'); }
                }
            });
            return;
        }

        if (window.activeToken && mapLayer && window.canvas) {
            const dx = (clientX - window.startDragX) / window.currentZoom;
            const dy = (clientY - window.startDragY) / window.currentZoom;
            const now = Date.now();

            window.selectedTokens.forEach(token => {
                const offset = window.dragOffsets.get(token);
                if (!offset) return;

                let targetX = offset.startX + dx; let targetY = offset.startY + dy;
                if (shiftKey) { targetX = Math.floor(targetX / 50) * 50 + 25; targetY = Math.floor(targetY / 50) * 50 + 25; }

                targetX = Math.max(0, Math.min(window.mapWidth, targetX));
                targetY = Math.max(0, Math.min(window.mapHeight, targetY));

                const tokenId = token.id.replace('map-token-', '');
                const prevX = parseFloat(token.style.left) || offset.startX;
                const prevY = parseFloat(token.style.top) || offset.startY;
                if (window.doesTokenPathCrossWall && window.doesTokenPathCrossWall(prevX, prevY, targetX, targetY, tokenId)) {
                    return;
                }

                token.style.left = targetX + 'px'; token.style.top = targetY + 'px';
                if (window.mapAssets[tokenId]) { window.mapAssets[tokenId].x = targetX; window.mapAssets[tokenId].y = targetY; }

                if (now - (window.lastBroadcasts[tokenId] || 0) > 30) {
                    if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({ action: 'token_move', userId: window.myId, tokenId: tokenId, x: targetX, y: targetY }));
                    window.lastBroadcasts[tokenId] = now;
                }
            });
        }
    });
};
document.addEventListener('mousemove', window.vttMousemoveHandler);

if (window.vttMouseupHandler) document.removeEventListener('mouseup', window.vttMouseupHandler);
window.vttMouseupHandler = (e) => {
    const scrollArea = document.getElementById('vtt-scroll-area');
    if (e.button === 1 && scrollArea) { window.isPanning = false; scrollArea.style.cursor = 'default'; }
    if (window.isBoxSelecting) { window.isBoxSelecting = false; if (window.selectionBoxEl) window.selectionBoxEl.style.display = 'none'; }
    
    if (window.activeToken) {
        window.selectedTokens.forEach(token => {
            const tokenId = token.id.replace('map-token-', '');
            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                window.socket.send(JSON.stringify({ action: 'token_move', userId: window.myId, tokenId: tokenId, x: parseFloat(token.style.left), y: parseFloat(token.style.top) }));
            }
        });
        window.saveMapState();
    }
    if (window.resizingToken) {
        const tokenId = window.resizingToken.id.replace('map-token-', '');
        if (window.socket && window.socket.readyState === WebSocket.OPEN) {
            window.socket.send(JSON.stringify({ action: 'token_resize', userId: window.myId, tokenId: tokenId, w: parseFloat(window.resizingToken.style.width), h: parseFloat(window.resizingToken.style.height) }));
        }
        window.saveMapState();
    }

    window.activeToken = null; window.resizingToken = null; window.dragOffsets.clear();
};
document.addEventListener('mouseup', window.vttMouseupHandler);

// ==========================================
// PLACE TOKEN ON MAP (With Name Badge, Solid Pillar Toggle & Light Menu)
// ==========================================
window.placeTokenOnMap = function(asset, broadcast = true) {
    const layer = document.getElementById('token-layer');
    if (!layer) return;

    if (broadcast && window.isDM && asset.hidden === undefined) {
        asset.hidden = false;
    }

    const isAmbientProp = asset.category === 'prop' || asset.category === 'tile' || asset.isAmbientLight;
    if (asset.hasLight === undefined && !isAmbientProp && !asset.isNpc) {
        asset.hasLight = true;
        asset.isHero = true;
        asset.lightMult = asset.lightMult || 2.8;
    }

    let el = document.getElementById('map-token-' + asset.id);
    if (!el) {
        el = document.createElement('div');
        el.id = 'map-token-' + asset.id;
        el.className = 'asset-item';
        el.style.zIndex = asset.z || 10; 
        
        const img = document.createElement('img');
        img.src = asset.src || window.defaultAvatar;
        img.className = 'asset-img';
        img.draggable = false;
        el.appendChild(img);

        if (asset.name && asset.category !== 'tile' && asset.category !== 'prop') {
            const nameBadge = document.createElement('div');
            nameBadge.className = 'token-map-label';
            nameBadge.style.cssText = 'position:absolute; bottom:-18px; left:50%; transform:translateX(-50%); background:rgba(0,0,0,0.82); color:#f8fafc; font-size:10px; font-weight:700; padding:1px 6px; border-radius:4px; white-space:nowrap; pointer-events:none; border:1px solid rgba(255,255,255,0.15); z-index:12;';
            nameBadge.textContent = asset.name;
            el.appendChild(nameBadge);
        }

        const resizeHandle = document.createElement('div');
        resizeHandle.className = 'asset-resize-handle';
        resizeHandle.title = "Drag to resize (Scales Dynamic Light & Collision!)";
        el.appendChild(resizeHandle);
        layer.appendChild(el);

        if (asset.x === undefined || asset.y === undefined) {
            const [cx, cy] = window.getViewportMapCenter();
            asset.x = cx;
            asset.y = cy;
            asset.w = asset.w || 100;
            asset.h = asset.h || 100; 
        }

        el.style.left = asset.x + 'px';
        el.style.top = asset.y + 'px';
        if (asset.w) el.style.width = asset.w + 'px';
        if (asset.h) el.style.height = asset.h + 'px';
        
        window.mapAssets[asset.id] = asset;
        window.saveMapState();
        window.applyVisibility(el, asset.hidden);

        el.addEventListener('contextmenu', (e) => {
            e.preventDefault(); e.stopPropagation();
            
            let ctxMenu = document.getElementById('asset-context-menu');
            if (!ctxMenu) {
                ctxMenu = document.createElement('div');
                ctxMenu.id = 'asset-context-menu';
                ctxMenu.className = 'panel glass-panel';
                ctxMenu.style.position = 'fixed';
                ctxMenu.style.display = 'none';
                ctxMenu.style.flexDirection = 'column';
                ctxMenu.style.gap = '8px';
                ctxMenu.style.zIndex = '99999';
                ctxMenu.style.padding = '12px';
                ctxMenu.style.minWidth = '205px';
                document.body.appendChild(ctxMenu);

                document.addEventListener('click', (ev) => {
                    if (ctxMenu && !ctxMenu.contains(ev.target)) ctxMenu.style.display = 'none';
                });
                document.addEventListener('wheel', () => { if (ctxMenu) ctxMenu.style.display = 'none'; });
            }

            ctxMenu.innerHTML = '';
            const getTargets = () => window.selectedTokens.has(el) ? Array.from(window.selectedTokens) : [el];
            const currentAssetData = window.mapAssets[asset.id] || asset;

            const titleEl = document.createElement('div');
            titleEl.style.cssText = 'font-size:11px; font-weight:800; color:var(--accent-main); border-bottom:1px solid var(--border-color); padding-bottom:4px; margin-bottom:2px; text-transform:uppercase;';
            titleEl.textContent = currentAssetData.name || 'Map Asset';
            ctxMenu.appendChild(titleEl);

            if (window.aimState) {
                const castFromBtn = document.createElement('button');
                castFromBtn.className = 'primary-btn glow-btn kokonut-btn';
                castFromBtn.style.cssText = 'padding:5px 8px; font-size:11px;';
                castFromBtn.innerHTML = '✨ Cast Projectile From Here';
                castFromBtn.onclick = () => {
                    ctxMenu.style.display = 'none';
                    window.setTool('spell');
                    window.aimState.active = true;
                    window.aimState.waypoints = [{
                        x: parseFloat(el.style.left) || currentAssetData.x || 0,
                        y: parseFloat(el.style.top) || currentAssetData.y || 0
                    }];
                    const bar = document.getElementById('vtt-spell-caster-bar');
                    if (bar) bar.style.display = 'flex';
                };
                ctxMenu.appendChild(castFromBtn);
            }

            const cloneRow = document.createElement('div');
            cloneRow.style.cssText = 'display:flex; gap:4px; align-items:center;';
            cloneRow.innerHTML = `
                <input type="number" id="ctx-clone-qty" class="kokonut-input" value="3" min="1" max="30" style="width:46px; padding:4px 6px; font-size:11px; text-align:center;" title="How many to spawn">
                <button type="button" id="ctx-clone-line-btn" class="secondary-btn kokonut-btn" style="flex:1; padding:5px 6px; font-size:11px;">👯 Spawn Line</button>
                <button type="button" id="ctx-clone-place-btn" class="outline-btn kokonut-btn" style="padding:5px 7px; font-size:11px;">🎯</button>
            `;
            ctxMenu.appendChild(cloneRow);

            cloneRow.querySelector('#ctx-clone-line-btn').onclick = () => {
                const qty = parseInt(cloneRow.querySelector('#ctx-clone-qty')?.value, 10) || 3;
                const spacing = Math.round((currentAssetData.w || 100) * 1.12);
                window.executeBatchTokenSpawn(
                    currentAssetData,
                    qty,
                    'line',
                    (currentAssetData.x || 0) + spacing,
                    currentAssetData.y || 0
                );
                ctxMenu.style.display = 'none';
            };

            cloneRow.querySelector('#ctx-clone-place-btn').onclick = () => {
                const qty = parseInt(cloneRow.querySelector('#ctx-clone-qty')?.value, 10) || 3;
                window.startInteractiveSpawnMode(currentAssetData, qty, 'line');
                ctxMenu.style.display = 'none';
            };

            const blockBtn = document.createElement('button');
            blockBtn.className = 'secondary-btn kokonut-btn';
            const blocksNow = !!currentAssetData.blocksLight;
            blockBtn.innerHTML = blocksNow ? '🏛️ Solid Obstacle: ON (Casts Shadow)' : '🏛️ Make Solid Obstacle (Pillar)';
            blockBtn.style.borderColor = blocksNow ? '#38bdf8' : 'var(--border-color)';
            blockBtn.style.color = blocksNow ? '#38bdf8' : 'var(--text-main)';
            blockBtn.onclick = () => {
                const nextState = !currentAssetData.blocksLight;
                getTargets().forEach(t => {
                    const tId = t.id.replace('map-token-', '');
                    if (window.mapAssets[tId]) {
                        window.mapAssets[tId].blocksLight = nextState;
                    }
                });
                window.saveMapState();
                ctxMenu.style.display = 'none';
            };
            ctxMenu.appendChild(blockBtn);

            const lightBtn = document.createElement('button');
            lightBtn.className = 'secondary-btn kokonut-btn';
            const hasLightNow = !!currentAssetData.hasLight;
            const curMult = currentAssetData.lightMult || 2.8;
            lightBtn.innerHTML = hasLightNow ? `🔦 Vision/Light: ON (${curMult}x)` : '🌑 Enable Vision / Light';
            lightBtn.style.borderColor = hasLightNow ? '#fbbf24' : 'var(--border-color)';
            lightBtn.style.color = hasLightNow ? '#fbbf24' : 'var(--text-main)';
            lightBtn.onclick = () => {
                const newLightState = !currentAssetData.hasLight;
                const defaultMult = currentAssetData.lightMult || 2.8;
                getTargets().forEach(t => {
                    const tId = t.id.replace('map-token-', '');
                    if (window.mapAssets[tId]) {
                        window.mapAssets[tId].hasLight = newLightState;
                        window.mapAssets[tId].lightMult = defaultMult;
                    }
                    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                        window.socket.send(JSON.stringify({
                            action: 'token_light',
                            userId: window.myId,
                            tokenId: tId,
                            hasLight: newLightState,
                            lightMult: defaultMult
                        }));
                    }
                });
                window.saveMapState();
                ctxMenu.style.display = 'none';
            };
            ctxMenu.appendChild(lightBtn);

            if (hasLightNow) {
                const sizeRow = document.createElement('div');
                sizeRow.style.cssText = 'display:flex; gap:4px; width:100%;';
                [
                    { label: '1.6x', mult: 1.6, title: 'Candle / Dim (1.6x)' },
                    { label: '2.8x', mult: 2.8, title: 'Standard Vision (2.8x)' },
                    { label: '4.2x', mult: 4.2, title: 'Torch / Lantern (4.2x)' },
                    { label: '6.0x', mult: 6.0, title: 'Daylight Beacon (6.0x)' }
                ].forEach(preset => {
                    const pBtn = document.createElement('button');
                    pBtn.className = 'outline-btn kokonut-btn';
                    pBtn.style.cssText = `flex:1; padding:4px 2px; font-size:10px; ${curMult === preset.mult ? 'border-color:#fbbf24; color:#fbbf24; font-weight:bold;' : ''}`;
                    pBtn.innerText = preset.label;
                    pBtn.title = preset.title;
                    pBtn.onclick = () => {
                        getTargets().forEach(t => {
                            const tId = t.id.replace('map-token-', '');
                            if (window.mapAssets[tId]) {
                                window.mapAssets[tId].hasLight = true;
                                window.mapAssets[tId].lightMult = preset.mult;
                            }
                            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                                window.socket.send(JSON.stringify({
                                    action: 'token_light',
                                    userId: window.myId,
                                    tokenId: tId,
                                    hasLight: true,
                                    lightMult: preset.mult
                                }));
                            }
                        });
                        window.saveMapState();
                        ctxMenu.style.display = 'none';
                    };
                    sizeRow.appendChild(pBtn);
                });
                ctxMenu.appendChild(sizeRow);
            }

            if (window.isDM) {
                const visBtn = document.createElement('button');
                visBtn.className = 'secondary-btn kokonut-btn';
                visBtn.innerHTML = currentAssetData.hidden ? '👁️ Reveal to Players' : '🙈 Hide from Players';
                visBtn.onclick = () => {
                    const newState = !currentAssetData.hidden; 
                    getTargets().forEach(t => {
                        const tId = t.id.replace('map-token-', '');
                        if (window.mapAssets[tId]) window.mapAssets[tId].hidden = newState;
                        window.applyVisibility(t, newState);
                        if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                            window.socket.send(JSON.stringify({ action: 'token_hide', userId: window.myId, tokenId: tId, hidden: newState }));
                        }
                    });
                    window.saveMapState();
                    ctxMenu.style.display = 'none';
                };
                ctxMenu.appendChild(visBtn);
            }

            const adjustLayer = (delta) => {
                getTargets().forEach(t => {
                    const currentZ = parseInt(t.style.zIndex) || 10; t.style.zIndex = Math.max(1, currentZ + delta);
                    const tId = t.id.replace('map-token-', '');
                    if (window.mapAssets[tId]) window.mapAssets[tId].z = t.style.zIndex;
                    if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({ action: 'token_zindex', userId: window.myId, tokenId: tId, z: t.style.zIndex }));
                });
                window.saveMapState();
                ctxMenu.style.display = 'none';
            };

            const upBtn = document.createElement('button'); upBtn.className = 'secondary-btn kokonut-btn'; upBtn.innerHTML = '⬆️ Bring Forward';
            upBtn.onclick = () => adjustLayer(1);
            ctxMenu.appendChild(upBtn);

            const downBtn = document.createElement('button'); downBtn.className = 'secondary-btn kokonut-btn'; downBtn.innerHTML = '⬇️ Send Backward';
            downBtn.onclick = () => adjustLayer(-1);
            ctxMenu.appendChild(downBtn);

            const delBtn = document.createElement('button'); delBtn.className = 'outline-btn kokonut-btn'; 
            delBtn.style.color = 'var(--accent-alert)'; delBtn.style.borderColor = 'var(--accent-alert)'; delBtn.innerHTML = '✕ Delete Asset';
            delBtn.onclick = () => {
                getTargets().forEach(t => {
                    const tId = t.id.replace('map-token-', ''); t.remove(); delete window.mapAssets[tId];
                    if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({ action: 'token_remove', userId: window.myId, tokenId: tId }));
                });
                window.selectedTokens.clear(); window.saveMapState();
                ctxMenu.style.display = 'none';
            };
            ctxMenu.appendChild(delBtn);

            ctxMenu.style.left = Math.min(window.innerWidth - 220, e.clientX) + 'px';
            ctxMenu.style.top = Math.min(window.innerHeight - 360, e.clientY) + 'px';
            ctxMenu.style.display = 'flex';
        });

        el.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            if (window.pendingSpawnBatch) return;
            if (window.currentTool !== 'selector') return; 

            if (e.target === resizeHandle) {
                window.resizingToken = el; window.startResizeW = el.offsetWidth; window.startResizeH = el.offsetHeight;
                window.startResizeAspect = window.startResizeW / window.startResizeH; window.startResizeX = e.clientX; e.stopPropagation();
            } else {
                if (e.shiftKey) {
                    if (window.selectedTokens.has(el)) { window.selectedTokens.delete(el); el.classList.remove('selected'); } 
                    else { window.selectedTokens.add(el); el.classList.add('selected'); }
                } else {
                    if (!window.selectedTokens.has(el)) { window.clearSelection(); window.selectedTokens.add(el); el.classList.add('selected'); }
                }
                window.activeToken = el; window.startDragX = e.clientX; window.startDragY = e.clientY; window.dragOffsets.clear();
                window.selectedTokens.forEach(t => { window.dragOffsets.set(t, { startX: parseFloat(t.style.left) || 0, startY: parseFloat(t.style.top) || 0 }); });
                e.stopPropagation();
            }
        });
    } else {
        if (asset.x !== undefined) el.style.left = asset.x + 'px';
        if (asset.y !== undefined) el.style.top = asset.y + 'px';
        if (asset.w !== undefined) el.style.width = asset.w + 'px';
        if (asset.h !== undefined) el.style.height = asset.h + 'px';
        if (asset.z !== undefined) el.style.zIndex = asset.z;
        window.applyVisibility(el, asset.hidden);
        window.mapAssets[asset.id] = asset;
    }
    if (broadcast && window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({ action: 'token_add', userId: window.myId, token: asset }));
    }
};

window.setMapBackground = function(bgData, w, h) {
    const mapL = document.getElementById('vtt-map-layer'); const c1 = window.canvas || document.getElementById('shared-canvas');
    if (mapL && c1) {
        if (w && h) {
            window.mapWidth = w; window.mapHeight = h; mapL.style.width = w + 'px'; mapL.style.height = h + 'px';
            c1.width = w; c1.height = h; 
            window.updateCamera(); 
        }
        window.activeMapBg = bgData; window.saveMapState();
        mapL.style.backgroundImage = `url(${bgData})`; mapL.style.backgroundSize = '100% 100%'; mapL.style.backgroundPosition = 'top left';
        if (window.renderWallsOverlay) window.renderWallsOverlay();
    }
};

// ==========================================
// TOKEN VAULT PANEL & DM NPC HORDE SPAWNER UI
// ==========================================
window.ensureTokenVaultSpawnerControls = function() {
    const tokenPanelContent = document.querySelector('#floating-token-panel .panel-content');
    if (!tokenPanelContent || document.getElementById('vault-spawn-settings-bar')) return;

    const bar = document.createElement('div');
    bar.id = 'vault-spawn-settings-bar';
    bar.style.cssText = 'display:flex; flex-direction:column; gap:6px; background:rgba(0,0,0,0.35); border:1px solid var(--border-color); border-radius:8px; padding:8px; margin-bottom:10px;';
    bar.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
            <span style="font-size:11px; font-weight:bold; color:var(--accent-main);">👯 Spawn Qty:</span>
            <input type="number" id="vault-spawn-qty" class="kokonut-input" value="1" min="1" max="30" style="width:55px; padding:3px 6px; font-size:12px; text-align:center; font-weight:bold;">
            <select id="vault-spawn-formation" class="config-select kokonut-select" style="flex:1; padding:3px 6px !important; font-size:11px !important;">
                <option value="line">📏 Horizontal Line</option>
                <option value="column">📐 Vertical Column</option>
                <option value="grid">🎛️ Tactical Grid</option>
                <option value="circle">⭕ Surround Circle</option>
            </select>
        </div>
        <label style="display:flex; align-items:center; gap:6px; font-size:11px; color:var(--text-muted); cursor:pointer;">
            <input type="checkbox" id="vault-spawn-pick-pos" style="accent-color:var(--accent-main);">
            🎯 Click on map to choose where tokens spawn
        </label>
    `;
    const libraryEl = document.getElementById('token-library');
    tokenPanelContent.insertBefore(bar, libraryEl);
};

window.renderTokenVaultLibrary = function() {
    window.ensureTokenVaultSpawnerControls();
    const tokenLibrary = document.getElementById('token-library');
    if (!tokenLibrary) return;
    tokenLibrary.innerHTML = '';

    if (window.vaultTokenLibrary.length === 0) {
        tokenLibrary.innerHTML = `<div style="font-size:11px; color:var(--text-muted); text-align:center; width:100%; padding:14px 4px;">No custom tokens uploaded yet. Click <strong>+ Upload Token</strong> above!</div>`;
        return;
    }

    window.vaultTokenLibrary.forEach((asset, idx) => {
        const tokenEl = document.createElement('div');
        tokenEl.className = 'token-item';
        tokenEl.style.cssText = 'position:relative; display:flex; flex-direction:column; align-items:center; gap:4px; padding:6px; border:1px solid var(--border-color); border-radius:8px; background:rgba(0,0,0,0.3); cursor:pointer;';
        tokenEl.innerHTML = `
            <button type="button" class="del-vault-tok" style="position:absolute; top:2px; right:2px; background:rgba(0,0,0,0.7); color:var(--accent-alert); border:none; border-radius:50%; width:18px; height:18px; font-size:10px; line-height:1; padding:0;" title="Remove from Vault">✕</button>
            <img src="${asset.src}" alt="${asset.name}" class="token-preview" style="width:48px; height:48px; border-radius:50%; object-fit:cover; border:1px solid var(--accent-main);">
            <div class="token-name" style="font-size:11px; font-weight:bold; max-width:80px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${asset.name}">${asset.name}</div>
            <div style="display:flex; gap:4px; width:100%;">
                <button type="button" class="primary-btn kokonut-btn btn-spawn-now" style="flex:1; padding:2px 4px; font-size:10px;" title="Spawn Now">⚡</button>
                <button type="button" class="secondary-btn kokonut-btn btn-spawn-pick" style="flex:1; padding:2px 4px; font-size:10px;" title="Click on Map to Place">🎯</button>
            </div>
        `;

        const getQtyAndForm = () => ({
            qty: parseInt(document.getElementById('vault-spawn-qty')?.value, 10) || 1,
            form: document.getElementById('vault-spawn-formation')?.value || 'line',
            pickPos: !!document.getElementById('vault-spawn-pick-pos')?.checked
        });

        tokenEl.querySelector('.del-vault-tok').onclick = (ev) => {
            ev.stopPropagation();
            window.vaultTokenLibrary.splice(idx, 1);
            localStorage.setItem('conflict_vault_tokens', JSON.stringify(window.vaultTokenLibrary));
            window.renderTokenVaultLibrary();
        };

        tokenEl.querySelector('.btn-spawn-now').onclick = (ev) => {
            ev.stopPropagation();
            const { qty, form } = getQtyAndForm();
            window.executeBatchTokenSpawn(asset, qty, form);
        };

        tokenEl.querySelector('.btn-spawn-pick').onclick = (ev) => {
            ev.stopPropagation();
            const { qty, form } = getQtyAndForm();
            window.startInteractiveSpawnMode(asset, qty, form);
        };

        tokenEl.onclick = () => {
            const { qty, form, pickPos } = getQtyAndForm();
            if (pickPos) window.startInteractiveSpawnMode(asset, qty, form);
            else window.executeBatchTokenSpawn(asset, qty, form);
        };

        tokenLibrary.appendChild(tokenEl);
    });
};

window.spawnNpc = function(id, customQty = null, customFormation = null, pickOnMap = false) {
    const npc = (window.npcRoster || []).find(n => n.id === id);
    if (!npc) return;

    const qtyInput = document.querySelector(`.npc-spawn-qty[data-id="${id}"]`);
    const formSelect = document.querySelector(`.npc-spawn-form[data-id="${id}"]`);

    const qty = customQty !== null ? customQty : (parseInt(qtyInput?.value, 10) || 1);
    const formation = customFormation || formSelect?.value || 'line';

    const baseAsset = {
        name: npc.name || 'NPC',
        src: npc.portrait || window.defaultAvatar,
        type: 'token',
        isNpc: true,
        hasLight: false,
        ownerId: window.myId,
        hp: npc.hp,
        ac: npc.ac,
        w: 100,
        h: 100
    };

    if (pickOnMap) {
        window.startInteractiveSpawnMode(baseAsset, qty, formation);
    } else {
        document.querySelector('[data-tab="rpg"]')?.click();
        setTimeout(() => {
            if (window.initCanvas) window.initCanvas();
            window.executeBatchTokenSpawn(baseAsset, qty, formation);
        }, 60);
    }
};

window.upgradeNpcCardsWithMultiSpawner = function() {
    const grid = document.getElementById('npc-list-grid');
    if (!grid) return;

    grid.querySelectorAll('.panel').forEach(card => {
        if (card.dataset.multiSpawnWired) return;
        const nameInp = card.querySelector('.npc-input[data-field="name"]');
        const npcId = nameInp?.getAttribute('data-id');
        if (!npcId) return;
        card.dataset.multiSpawnWired = '1';

        const oldSpawnBtn = card.querySelector('button[onclick*="spawnNpc"]');
        if (oldSpawnBtn) {
            const controlsWrap = document.createElement('div');
            controlsWrap.style.cssText = 'display:flex; align-items:center; gap:5px; flex-wrap:wrap;';
            controlsWrap.innerHTML = `
                <div style="display:flex; align-items:center; background:rgba(0,0,0,0.45); border:1px solid var(--border-color); border-radius:6px; padding:2px 5px;" title="How many of this NPC to spawn">
                    <span style="font-size:10px; color:var(--text-muted); margin-right:3px;">×</span>
                    <input type="number" class="kokonut-input npc-spawn-qty" data-id="${npcId}" value="1" min="1" max="30" style="width:38px; padding:2px; font-size:12px; font-weight:bold; text-align:center; border:none !important; background:transparent !important; color:var(--accent-main);">
                </div>
                <select class="config-select kokonut-select npc-spawn-form" data-id="${npcId}" style="padding:4px 6px !important; font-size:11px !important; width:auto;" title="Spawn Formation">
                    <option value="line">📏 Line</option>
                    <option value="column">📐 Column</option>
                    <option value="grid">🎛️ Grid</option>
                    <option value="circle">⭕ Circle</option>
                </select>
                <button type="button" class="primary-btn glow-btn kokonut-btn" style="padding:6px 10px; font-size:11px;" onclick="window.spawnNpc('${npcId}', null, null, false)">⚡ Spawn Now</button>
                <button type="button" class="secondary-btn kokonut-btn" style="padding:6px 9px; font-size:11px;" onclick="window.spawnNpc('${npcId}', null, null, true)">🎯 Pick Spot</button>
            `;
            oldSpawnBtn.replaceWith(controlsWrap);
        }
    });
};

window.initCanvas = function() {
    window.canvas = document.getElementById('shared-canvas');
    if (!window.canvas) return;
    window.ctx = window.canvas.getContext('2d'); 
    
    if (!window.canvas.dataset.initialized) {
        window.canvas.width = window.mapWidth; window.canvas.height = window.mapHeight; 
        
        const mapLayer = document.getElementById('vtt-map-layer');
        if (mapLayer) {
            mapLayer.style.width = window.mapWidth + 'px'; mapLayer.style.height = window.mapHeight + 'px';
            mapLayer.addEventListener('mousedown', startDrawing);
            mapLayer.addEventListener('mouseup', stopDrawing); mapLayer.addEventListener('mouseout', stopDrawing);
        }
        window.addEventListener('resize', window.updateCamera);
        setTimeout(window.updateCamera, 100); 
        window.canvas.dataset.initialized = "true";
    }
    
    const dmControls = document.getElementById('dm-controls');
    if (dmControls && !document.getElementById('scenes-manager-btn')) {
        const btn = document.createElement('button'); btn.id = 'scenes-manager-btn'; btn.className = 'secondary-btn kokonut-btn';
        btn.innerHTML = '📁 Scenes'; btn.onclick = window.openSceneManager; dmControls.appendChild(btn);
    }
    if (dmControls && !document.getElementById('open-map-studio-btn')) {
        const studioBtn = document.createElement('button');
        studioBtn.id = 'open-map-studio-btn';
        studioBtn.className = 'primary-btn glow-btn kokonut-btn';
        studioBtn.innerHTML = '🏗️ Map Studio';
        studioBtn.title = 'Open the Map Studio to generate or edit maps!';
        studioBtn.onclick = () => document.getElementById('tab-mapmaker-btn')?.click();
        dmControls.appendChild(studioBtn);
    }
    if (dmControls && !document.getElementById('dm-sim-player-btn')) {
        const simBtn = document.createElement('button');
        simBtn.id = 'dm-sim-player-btn';
        simBtn.className = 'outline-btn kokonut-btn';
        simBtn.innerHTML = '👁️ DM Full Sight';
        simBtn.title = 'Toggle between DM Full Map Sight and Player Pitch-Black Sight';
        simBtn.onclick = () => {
            window.dmSimulatePlayerVision = !window.dmSimulatePlayerVision;
            simBtn.innerHTML = window.dmSimulatePlayerVision ? '🕶️ Previewing Player Sight' : '👁️ DM Full Sight';
            simBtn.style.borderColor = window.dmSimulatePlayerVision ? '#f59e0b' : 'var(--border-color)';
            simBtn.style.color = window.dmSimulatePlayerVision ? '#f59e0b' : 'var(--text-main)';
            if (window.renderWallsOverlay) window.renderWallsOverlay();
        };
        dmControls.appendChild(simBtn);
    }
    if (window.initMapmakerToolkit) window.initMapmakerToolkit();
    if (window.initProjectileCasterUI) window.initProjectileCasterUI();
    window.renderTokenVaultLibrary();
    window.setTool('selector');
};

window.openSceneManager = function() {
    let modal = document.getElementById('scene-manager-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'scene-manager-modal';
        modal.className = 'panel glass-panel scene-manager-modal';
        modal.style.cssText = 'position:fixed; top:110px; left:50%; transform:translateX(-50%); z-index:9999; width:340px; padding:16px; display:none; flex-direction:column; gap:10px;';
        document.body.appendChild(modal);
    }
    modal.style.display = modal.style.display === 'flex' ? 'none' : 'flex';
    if (modal.style.display === 'flex') window.renderScenesList();
};

window.renderScenesList = function() {
    const modal = document.getElementById('scene-manager-modal'); const scenes = JSON.parse(localStorage.getItem('conflict_scenes') || '[]');
    modal.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
            <h3 style="margin:0; font-size:15px;">📁 Saved Scenes</h3>
            <button class="icon-btn" onclick="document.getElementById('scene-manager-modal').style.display='none'">✕</button>
        </div>
        <div style="display:flex; gap:8px;">
            <input type="text" id="new-scene-name" class="kokonut-input" placeholder="Scene Name..." style="flex-grow:1; padding:6px; font-size:12px;">
            <button class="primary-btn kokonut-btn" onclick="window.saveSceneToVault()" style="padding:6px 10px; font-size:12px;">Save</button>
        </div>
        <div style="max-height: 200px; overflow-y: auto; display:flex; flex-direction:column; gap:6px; margin-top:6px;" id="scene-list-content"></div>
    `;
    const list = document.getElementById('scene-list-content');
    if (scenes.length === 0) list.innerHTML = '<span style="color:var(--text-muted); font-size:11px;">No scenes saved yet.</span>';
    
    scenes.forEach((sc, i) => {
        const item = document.createElement('div');
        item.className = 'scene-item';
        item.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:6px 10px; background:rgba(0,0,0,0.35); border:1px solid var(--border-color); border-radius:6px;';
        item.innerHTML = `
            <span style="font-size:12px; font-weight:bold; color:var(--text-main);">${sc.name}</span>
            <div style="display:flex; gap:6px;">
                <button class="secondary-btn kokonut-btn" onclick="window.loadSceneFromVault(${i})" style="padding:4px 8px; font-size:11px;">Load</button>
                <button class="outline-btn kokonut-btn" onclick="window.deleteSceneFromVault(${i})" style="padding:4px 8px; font-size:11px; color:var(--accent-alert); border-color:var(--accent-alert);">✕</button>
            </div>
        `;
        list.appendChild(item);
    });
};

window.saveSceneToVault = function() {
    const name = document.getElementById('new-scene-name').value.trim() || 'Untitled Scene'; const scenes = JSON.parse(localStorage.getItem('conflict_scenes') || '[]');
    scenes.push({
        name: name,
        img: window.activeMapBg,
        w: window.mapWidth,
        h: window.mapHeight,
        assets: window.mapAssets,
        walls: window.vttWalls
    });
    localStorage.setItem('conflict_scenes', JSON.stringify(scenes)); window.renderScenesList();
};

window.deleteSceneFromVault = function(i) {
    const scenes = JSON.parse(localStorage.getItem('conflict_scenes') || '[]'); scenes.splice(i, 1); localStorage.setItem('conflict_scenes', JSON.stringify(scenes)); window.renderScenesList();
};

window.loadSceneFromVault = function(i) {
    const scenes = JSON.parse(localStorage.getItem('conflict_scenes') || '[]'); const sc = scenes[i]; if(!sc) return;
    document.getElementById('token-layer').innerHTML = ''; window.mapAssets = {};
    if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({action: 'tokens_clear', userId: window.myId}));
    
    window.setMapBackground(sc.img, sc.w, sc.h);
    if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({action: 'set_map_bg', image: sc.img, w: sc.w, h: sc.h}));
    
    if (sc.assets) { Object.values(sc.assets).forEach(asset => window.placeTokenOnMap(asset, true)); }
    if (Array.isArray(sc.walls)) {
        window.vttWalls = sc.walls;
        if (window.broadcastWallsSync) window.broadcastWallsSync();
        if (window.renderWallsOverlay) window.renderWallsOverlay();
    }
    if (window.addChatLine) window.addChatLine('System', `🗺️ Loaded Scene: **${sc.name}**`, true);
    document.getElementById('scene-manager-modal').style.display = 'none';
};

window.setTool = function(tool) {
    window.currentTool = tool; 
    document.querySelectorAll('.tool-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(tool + '-tool')?.classList.add('active');
    if (tool === 'spell') document.getElementById('spell-aim-tool')?.classList.add('active');
    if (window.ctx) window.ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    
    if (window.aimState && tool !== 'spell') {
        window.aimState.active = false;
        window.aimState.waypoints = [];
        window.aimState.cursorPt = null;
        const bar = document.getElementById('vtt-spell-caster-bar');
        if (bar) bar.style.display = 'none';
    }

    const mapLayer = document.getElementById('vtt-map-layer');
    if (mapLayer) {
        if (tool === 'selector') mapLayer.style.cursor = 'default';
        else mapLayer.style.cursor = 'crosshair';
    }
    if (window.renderWallsOverlay) window.renderWallsOverlay();
};

function getMousePosition(e) {
    const mapLayer = document.getElementById('vtt-map-layer'); const rect = mapLayer.getBoundingClientRect();
    return [(e.clientX - rect.left) / window.currentZoom, (e.clientY - rect.top) / window.currentZoom];
}

function startDrawing(e) {
    if (window.pendingSpawnBatch && e.button === 0) {
        e.preventDefault();
        e.stopPropagation();
        const [mx, my] = getMousePosition(e);
        const batch = window.pendingSpawnBatch;
        window.executeBatchTokenSpawn(batch.baseAsset, batch.count, batch.formation, mx, my);
        window.cancelInteractiveSpawnMode();
        return;
    }

    if (['wall', 'door', 'delwall', 'spell'].includes(window.currentTool)) {
        return;
    }

    if (window.currentTool === 'selector') {
        if (e.button === 0 && !e.target.closest('.asset-item') && e.target.tagName !== 'BUTTON') {
            if (!e.shiftKey) window.clearSelection();
            window.initialSelectedTokens = new Set(window.selectedTokens); window.isBoxSelecting = true;
            if (!window.selectionBoxEl) {
                window.selectionBoxEl = document.createElement('div'); window.selectionBoxEl.className = 'selection-box';
                document.getElementById('vtt-map-layer').appendChild(window.selectionBoxEl);
            }
            const [mx, my] = getMousePosition(e); window.selectionStartX = mx; window.selectionStartY = my;
            window.selectionBoxEl.style.left = mx + 'px'; window.selectionBoxEl.style.top = my + 'px';
            window.selectionBoxEl.style.width = '0px'; window.selectionBoxEl.style.height = '0px'; window.selectionBoxEl.style.display = 'block';
        }
        return;
    }
    if (e.button !== 0 || e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT' || window.activeToken || window.resizingToken) return; 
    window.isDrawing = true; [window.lastX, window.lastY] = getMousePosition(e); draw({ clientX: e.clientX + 0.1, clientY: e.clientY }); 
}

window.remoteDraw = function(data) {
    if (window.ctx) { window.ctx.beginPath(); window.ctx.moveTo(data.x0, data.y0); window.ctx.lineTo(data.x1, data.y1); window.ctx.strokeStyle = data.color; window.ctx.lineWidth = data.width; window.ctx.stroke(); }
};

function draw(e) {
    if (!window.isDrawing || !window.ctx) return; const [currentX, currentY] = getMousePosition(e);
    window.ctx.beginPath(); window.ctx.moveTo(window.lastX, window.lastY); window.ctx.lineTo(currentX, currentY); window.ctx.strokeStyle = window.strokeColor; window.ctx.lineWidth = window.strokeWidth; window.ctx.stroke();
    if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({ action: 'canvas_draw', userId: window.myId, x0: window.lastX, y0: window.lastY, x1: currentX, y1: currentY, color: window.strokeColor, width: window.strokeWidth }));
    
    [window.lastX, window.lastY] = [currentX, currentY];
}

function stopDrawing() {
    if (window.isDrawing && window.ctx) { window.ctx.stroke(); window.ctx.beginPath(); }
    window.isDrawing = false;
}

if (window.vttChangeHandler) document.removeEventListener('change', window.vttChangeHandler);
window.vttChangeHandler = (e) => {
    if (e.target.id === 'stroke-color') { window.strokeColor = e.target.value; if (window.ctx) window.ctx.strokeStyle = window.strokeColor; }
    if (e.target.id === 'stroke-width') { window.strokeWidth = parseInt(e.target.value); if (window.ctx) { window.ctx.lineWidth = window.strokeWidth; window.ctx.lineCap = 'round'; window.ctx.lineJoin = 'round'; } }
    if (e.target.id === 'map-file-input') {
        const file = e.target.files[0]; if (!file) return;
        window.compressImageFile(file, 1600, 'image/jpeg', 0.72).then(res => {
            if (!res) return;
            if (window.setMapBackground) window.setMapBackground(res.dataUrl, res.width, res.height);
            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                window.socket.send(JSON.stringify({action: 'set_map_bg', image: res.dataUrl, w: res.width, h: res.height}));
            }
        });
    }
    if (e.target.id === 'token-upload') {
        const file = e.target.files[0]; if (!file) return;
        window.compressImageFile(file, 220, 'image/webp', 0.82).then(res => {
            if (!res) return;
            const asset = {
                id: window.myId + '-' + Math.random().toString(36).substring(2, 9),
                name: file.name.split('.')[0],
                src: res.dataUrl,
                type: 'token',
                ownerId: window.myId
            };
            window.vaultTokenLibrary.push(asset);
            localStorage.setItem('conflict_vault_tokens', JSON.stringify(window.vaultTokenLibrary));
            window.renderTokenVaultLibrary();
        });
    }
};
document.addEventListener('change', window.vttChangeHandler);

if (window.vttClickHandler) document.removeEventListener('click', window.vttClickHandler);
window.vttClickHandler = (e) => {
    if (e.target.closest('#selector-tool')) { window.setTool('selector'); return; }
    if (e.target.closest('#pen-tool')) { window.setTool('pen'); return; }
    if (e.target.closest('#eraser-tool')) { window.setTool('eraser'); return; }
    
    if (e.target.closest('#clear-canvas-btn')) {
        if (confirm('Clear the ink?')) {
            if (window.ctx) window.ctx.clearRect(0, 0, window.canvas.width, window.canvas.height);
            if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({action: 'canvas_clear', userId: window.myId}));
        }
        return;
    }
    if (e.target.closest('#toggle-tokens-btn')) {
        const panel = document.getElementById('floating-token-panel');
        if (panel) {
            panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
            if (panel.style.display === 'block') window.renderTokenVaultLibrary();
        }
        return;
    }
    const claimDmBtn = e.target.closest('#claim-dm-btn');
    if (claimDmBtn) {
        window.isDM = !window.isDM;
        const btn = document.getElementById('claim-dm-btn'); const controls = document.getElementById('dm-controls'); const sysSelect = document.getElementById('rpg-system-select'); const tabDm = document.getElementById('tab-dm-btn'); const tabStudio = document.getElementById('tab-mapmaker-btn'); const viewPartyBtn = document.getElementById('view-party-btn'); const dmForceSys = document.getElementById('dm-force-system'); const currentName = document.getElementById('display-username')?.textContent || 'DM'; 
        
        if (window.isDM) {
            document.body.classList.add('dm-mode');
            if (btn) { btn.innerText = "👑 Release DM"; btn.style.background = "#fbbf24"; btn.style.color = "#000"; }
            if (controls) controls.style.display = "flex";
            if (tabDm) tabDm.style.display = 'inline-block';
            if (tabStudio) tabStudio.style.display = 'inline-block';
            if (viewPartyBtn) viewPartyBtn.style.display = 'inline-block';
            if (dmForceSys) dmForceSys.style.display = 'inline-block'; 
            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                if (sysSelect) window.socket.send(JSON.stringify({ action: 'set_campaign_system', system: sysSelect.value }));
                window.socket.send(JSON.stringify({ action: 'request_sheets' })); window.socket.send(JSON.stringify({ action: 'claim_dm', userId: window.myId, username: currentName }));
            }
            if (window.fs && window.mapSavePath && window.fs.existsSync(window.mapSavePath)) {
                const restoreBtn = document.getElementById('restore-map-btn'); if (restoreBtn) restoreBtn.style.display = "block";
            }
        } else {
            document.body.classList.remove('dm-mode');
            window.dmSimulatePlayerVision = false;
            if (btn) { btn.innerText = "👑 Claim DM"; btn.style.background = "transparent"; btn.style.color = "#fbbf24"; }
            if (controls) controls.style.display = "none";
            if (tabDm) tabDm.style.display = 'none';
            if (viewPartyBtn) viewPartyBtn.style.display = 'none';
            if (window.viewingParty && viewPartyBtn) viewPartyBtn.click();
            if (typeof window.setTool === 'function') window.setTool('selector'); 
            if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({ action: 'release_dm', userId: window.myId, username: currentName }));
        }
        if (window.renderWallsOverlay) window.renderWallsOverlay();
        return;
    }
    if (e.target.closest('#restore-map-btn')) {
        if (window.fs && window.mapSavePath && window.fs.existsSync(window.mapSavePath)) {
            try {
                const savedData = window.fs.readFileSync(window.mapSavePath, 'utf-8');
                let parsed = JSON.parse(savedData);
                document.getElementById('token-layer').innerHTML = ''; window.mapAssets = {};
                if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({action: 'tokens_clear', userId: window.myId}));
                window.setMapBackground(parsed.img, parsed.w, parsed.h);
                if (window.socket && window.socket.readyState === WebSocket.OPEN) window.socket.send(JSON.stringify({action: 'set_map_bg', image: parsed.img, w: parsed.w, h: parsed.h}));
                if (parsed.assets) Object.values(parsed.assets).forEach(asset => window.placeTokenOnMap(asset, true));
                if (Array.isArray(parsed.walls)) {
                    window.vttWalls = parsed.walls;
                    if (window.broadcastWallsSync) window.broadcastWallsSync();
                    if (window.renderWallsOverlay) window.renderWallsOverlay();
                }
                if (window.addChatLine) window.addChatLine('System', "🗺️ Saved State restored from hard drive.", true);
            } catch (error) {}
        }
        return;
    }
    if (e.target.closest('#map-upload-btn')) { document.getElementById('map-file-input')?.click(); return; }
    if (e.target.closest('#add-token-btn')) { document.getElementById('token-upload')?.click(); return; }
};
document.addEventListener('click', window.vttClickHandler);

// ==========================================
// 2D RAYCASTING, SOLID PILLARS & ILLUMINATED PILLAR CAPS
// ==========================================
window.getObstacleSegments = function(excludeTokenId = null) {
    const segs = [];
    (window.vttWalls || []).forEach(w => {
        if (w.type === 'door' && w.open) return;
        segs.push(w);
    });

    Object.values(window.mapAssets || {}).forEach(a => {
        if (!a || !a.blocksLight || a.id === excludeTokenId) return;
        if (a.hidden && !window.isDM) return;
        const cx = parseFloat(a.x) || 0;
        const cy = parseFloat(a.y) || 0;
        const r = Math.max(15, ((parseFloat(a.w) || 48) * 0.40));
        const sides = 8;
        const pts = [];
        for (let i = 0; i < sides; i++) {
            const ang = (i / sides) * Math.PI * 2;
            pts.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r });
        }
        for (let i = 0; i < sides; i++) {
            const p1 = pts[i];
            const p2 = pts[(i + 1) % sides];
            segs.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, type: 'pillar', assetId: a.id });
        }
    });
    return segs;
};

window.segmentsIntersect = function(ax, ay, bx, by, cx, cy, dx, dy) {
    const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
        (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
    return (
        ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
        ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
    );
};

window.hasLineOfSight = function(x0, y0, x1, y1, ignoreAssetId = null) {
    const obstacles = window.getObstacleSegments(ignoreAssetId);
    for (let i = 0; i < obstacles.length; i++) {
        const w = obstacles[i];
        if (window.segmentsIntersect(x0, y0, x1, y1, w.x1, w.y1, w.x2, w.y2)) {
            return false;
        }
    }
    return true;
};

window.doesTokenPathCrossWall = function(x0, y0, x1, y1, movingTokenId = null) {
    if (window.isDM) return false;
    const allSegs = window.getObstacleSegments(movingTokenId);
    for (let i = 0; i < allSegs.length; i++) {
        const w = allSegs[i];
        if (window.segmentsIntersect(x0, y0, x1, y1, w.x1, w.y1, w.x2, w.y2)) {
            return true;
        }
    }
    return false;
};

function intersectRaySegment(ox, oy, dx, dy, x1, y1, x2, y2) {
    const s_dx = x2 - x1;
    const s_dy = y2 - y1;
    const denom = s_dx * dy - s_dy * dx;
    if (Math.abs(denom) < 1e-7) return null;

    const t2 = (dx * (y1 - oy) + dy * (ox - x1)) / denom;
    if (t2 < -0.0001 || t2 > 1.0001) return null;

    const actualT1 = Math.abs(dx) > Math.abs(dy)
        ? (x1 + s_dx * t2 - ox) / dx
        : (y1 + s_dy * t2 - oy) / dy;

    return actualT1 >= 0 ? actualT1 : null;
}

window.computeVisibilityPolygon = function(ox, oy, radius) {
    const activeWalls = window.getObstacleSegments();
    if (activeWalls.length === 0) return null;

    const rSq = (radius + 90) * (radius + 90);
    const localWalls = activeWalls.filter(w => {
        const d1 = (w.x1 - ox) ** 2 + (w.y1 - oy) ** 2;
        const d2 = (w.x2 - ox) ** 2 + (w.y2 - oy) ** 2;
        const midX = (w.x1 + w.x2) * 0.5;
        const midY = (w.y1 + w.y2) * 0.5;
        const dm = (midX - ox) ** 2 + (midY - oy) ** 2;
        return d1 <= rSq || d2 <= rSq || dm <= rSq;
    });

    if (localWalls.length === 0) return null;

    const angles = [];
    for (let i = 0; i < 64; i++) {
        angles.push((i / 64) * Math.PI * 2 - Math.PI);
    }

    localWalls.forEach(w => {
        const a1 = Math.atan2(w.y1 - oy, w.x1 - ox);
        const a2 = Math.atan2(w.y2 - oy, w.x2 - ox);
        angles.push(a1 - 0.0004, a1, a1 + 0.0004, a2 - 0.0004, a2, a2 + 0.0004);
    });

    angles.sort((a, b) => a - b);

    const poly = [];
    for (let i = 0; i < angles.length; i++) {
        const ang = angles[i];
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        let minDist = radius;

        for (let j = 0; j < localWalls.length; j++) {
            const w = localWalls[j];
            const dist = intersectRaySegment(ox, oy, dx, dy, w.x1, w.y1, w.x2, w.y2);
            if (dist !== null && dist < minDist) {
                minDist = dist;
            }
        }
        poly.push({ x: ox + dx * minDist, y: oy + dy * minDist });
    }
    return poly;
};

window.isDmFullSightActive = function() {
    return !!(window.isDM && !window.dmSimulatePlayerVision);
};

window.getActiveHeroTokens = function() {
    return Object.values(window.mapAssets || {}).filter(a =>
        a && a.category !== 'prop' && a.category !== 'tile' && !a.isAmbientLight && !a.isNpc && !a.hidden
    );
};

window.isPointVisibleToHeroes = function(px, py, ignoreAssetId = null) {
    if (window.isDmFullSightActive()) return true;
    const heroTokens = window.getActiveHeroTokens();
    if (heroTokens.length === 0) return false;

    const globalScale = (window.vttTorchRadius || 220) / 220;
    for (let i = 0; i < heroTokens.length; i++) {
        const h = heroTokens[i];
        const hx = parseFloat(h.x) || 0;
        const hy = parseFloat(h.y) || 0;
        const visionRange = Math.max(80, (parseFloat(h.w) || 100)) * (h.lightMult || 2.8) * globalScale;
        if (Math.hypot(px - hx, py - hy) <= visionRange) {
            if (window.hasLineOfSight(hx, hy, px, py, ignoreAssetId)) {
                return true;
            }
        }
    }
    return false;
};

setInterval(() => {
    const shroudActive = window.vttShroudMode && window.vttShroudMode !== 'none';
    const tokens = document.querySelectorAll('#token-layer .asset-item');
    if (!shroudActive || window.isDmFullSightActive()) {
        tokens.forEach(el => {
            el.style.opacity = '';
            el.style.pointerEvents = 'auto';
        });
        return;
    }

    tokens.forEach(el => {
        const tId = el.id.replace('map-token-', '');
        const a = window.mapAssets[tId];
        if (!a) return;

        const isHero = a.category !== 'prop' && a.category !== 'tile' && !a.isAmbientLight && !a.isNpc;
        if (isHero) {
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            return;
        }

        const ax = parseFloat(a.x) || 0;
        const ay = parseFloat(a.y) || 0;
        const visible = window.isPointVisibleToHeroes(ax, ay, a.id);

        el.style.opacity = visible ? '1' : '0';
        el.style.pointerEvents = (visible || window.isDM) ? 'auto' : 'none';
    });
}, 100);

window.broadcastWallsSync = function() {
    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({
            action: 'vtt_walls_sync',
            userId: window.myId,
            walls: window.vttWalls,
            ts: Date.now()
        }));
    }
    localStorage.setItem('conflict_vtt_walls', JSON.stringify(window.vttWalls));
    window.saveMapState();
};

window.renderWallsOverlay = function() {
    let wCanvas = document.getElementById('vtt-walls-canvas');
    const mapLayer = document.getElementById('vtt-map-layer');
    if (!mapLayer) return;

    if (!wCanvas) {
        wCanvas = document.createElement('canvas');
        wCanvas.id = 'vtt-walls-canvas';
        wCanvas.width = window.mapWidth || 2000;
        wCanvas.height = window.mapHeight || 1400;
        mapLayer.appendChild(wCanvas);
    }

    const showWallsAboveFog = window.isDmFullSightActive() || ['wall', 'door', 'delwall'].includes(window.currentTool);
    wCanvas.style.cssText = `position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:${showWallsAboveFog ? 16 : 5};`;

    const w = window.mapWidth || 2000;
    const h = window.mapHeight || 1400;
    if (wCanvas.width !== w || wCanvas.height !== h) {
        wCanvas.width = w;
        wCanvas.height = h;
    }

    const ctx = wCanvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    if (!window.vttWalls || window.vttWalls.length === 0) return;

    ctx.save();
    ctx.lineCap = 'square';

    // 1. Draw solid architectural walls (Dark drop-shadow + stone/timber core + top highlight)
    (window.vttWalls || []).forEach(seg => {
        if (seg.type === 'door') return;
        // Outer shadow casing
        ctx.lineWidth = 12;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        // Main stone/masonry body
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#1e242d';
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        // Subtle inner bevel highlight
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
    });

    // 2. Draw DM-Controlled Locked Doors
    ctx.lineCap = 'round';
    (window.vttWalls || []).forEach(seg => {
        if (seg.type !== 'door') return;
        ctx.lineWidth = 9;
        ctx.strokeStyle = seg.open ? 'rgba(16, 185, 129, 0.55)' : '#78350f';
        if (seg.open) ctx.setLineDash([6, 6]);
        else ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Gold/Iron Lock Clasp at midpoint
        const mx = (seg.x1 + seg.x2) * 0.5;
        const my = (seg.y1 + seg.y2) * 0.5;
        ctx.fillStyle = seg.open ? '#10b981' : '#f59e0b';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });

    if (window.isDrawingWall && window.wallStartPt && window.wallPreviewPt) {
        ctx.lineWidth = 6;
        ctx.strokeStyle = window.currentTool === 'door' ? '#fbbf24' : '#10b981';
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(window.wallStartPt.x, window.wallStartPt.y);
        ctx.lineTo(window.wallPreviewPt.x, window.wallPreviewPt.y);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    ctx.restore();
};

// Custom Raycasted Fog of War + Illuminated Pillar Cap Shader
(function installTrueRaycastedLightingEngine() {
    function renderCustomRaylightOverlay(ts) {
        requestAnimationFrame(renderCustomRaylightOverlay);

        const rpgView = document.getElementById('rpg-view');
        if (!rpgView || rpgView.style.display === 'none') return;

        let fxCanvas = document.getElementById('vtt-fx-canvas');
        if (!fxCanvas) return;

        if (!fxCanvas.dataset.raycastUpgraded) {
            const cleanCanvas = fxCanvas.cloneNode(false);
            cleanCanvas.dataset.raycastUpgraded = '1';
            fxCanvas.parentNode?.replaceChild(cleanCanvas, fxCanvas);
            fxCanvas = cleanCanvas;
        }

        const fxCtx = fxCanvas.getContext('2d');
        const mapLayer = document.getElementById('vtt-map-layer');
        const w = (mapLayer ? mapLayer.offsetWidth : 0) || window.mapWidth || 2000;
        const h = (mapLayer ? mapLayer.offsetHeight : 0) || window.mapHeight || 1400;

        if (fxCanvas.width !== w || fxCanvas.height !== h) {
            fxCanvas.width = w;
            fxCanvas.height = h;
        }

        fxCtx.clearRect(0, 0, w, h);

        const shroud = window.vttShroudMode || 'none';
        const dmFullSight = window.isDmFullSightActive();
        const density = dmFullSight ? 0.35 : 1.0;
        const globalScale = (window.vttTorchRadius || 220) / 220;
        const flicker = 1 + Math.sin(ts * 0.011) * 0.018 + Math.cos(ts * 0.023) * 0.01;

        const activeLights = [];
        Object.values(window.mapAssets || {}).forEach(a => {
            if (!a || !a.hasLight) return;
            if (a.hidden && !window.isDM) return;

            const lx = parseFloat(a.x) || 0;
            const ly = parseFloat(a.y) || 0;
            const isAmbient = a.isAmbientLight || a.category === 'prop' || a.category === 'tile';

            if (isAmbient && !dmFullSight) {
                if (!window.isPointVisibleToHeroes(lx, ly, a.id)) {
                    return;
                }
            }

            const objSize = Math.max(40, Math.max(parseFloat(a.w) || 50, parseFloat(a.h) || 50));
            const mult = isAmbient ? Math.min(2.2, a.lightMult || 2.0) : (a.lightMult || 2.8);
            const radius = objSize * mult * globalScale * flicker;
            const poly = window.computeVisibilityPolygon(lx, ly, radius);

            activeLights.push({ lx, ly, radius, poly, isAmbient });
        });

        const illuminatedPillars = [];
        Object.values(window.mapAssets || {}).forEach(a => {
            if (!a || !a.blocksLight) return;
            if (a.hidden && !window.isDM) return;
            const px = parseFloat(a.x) || 0;
            const py = parseFloat(a.y) || 0;
            const pr = Math.max(22, (parseFloat(a.w) || 48) * 0.54);

            for (let i = 0; i < activeLights.length; i++) {
                const L = activeLights[i];
                if (Math.hypot(px - L.lx, py - L.ly) <= L.radius) {
                    if (window.hasLineOfSight(L.lx, L.ly, px, py, a.id)) {
                        illuminatedPillars.push({ x: px, y: py, r: pr });
                        break;
                    }
                }
            }
        });

        if (shroud !== 'none') {
            fxCtx.save();
            const SHROUD_COLORS = {
                darkness: `rgba(3, 5, 8, ${density})`,
                mist:     `rgba(18, 24, 32, ${Math.min(0.96, density * 0.94)})`,
                twilight: `rgba(10, 12, 28, ${Math.min(0.98, density * 0.96)})`,
                smoke:    `rgba(16, 14, 12, ${Math.min(0.98, density * 0.96)})`,
                abyss:    `rgba(9, 4, 18, ${Math.min(0.98, density * 0.97)})`
            };
            fxCtx.fillStyle = SHROUD_COLORS[shroud] || SHROUD_COLORS.darkness;
            fxCtx.fillRect(0, 0, w, h);

            if (activeLights.length > 0) {
                fxCtx.globalCompositeOperation = 'destination-out';
                activeLights.forEach(L => {
                    fxCtx.save();
                    if (L.poly && L.poly.length > 2) {
                        fxCtx.beginPath();
                        fxCtx.moveTo(L.poly[0].x, L.poly[0].y);
                        for (let i = 1; i < L.poly.length; i++) {
                            fxCtx.lineTo(L.poly[i].x, L.poly[i].y);
                        }
                        fxCtx.closePath();
                        fxCtx.clip();
                    }

                    const grad = fxCtx.createRadialGradient(L.lx, L.ly, L.radius * 0.08, L.lx, L.ly, L.radius);
                    grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
                    grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.88)');
                    grad.addColorStop(0.82, 'rgba(0, 0, 0, 0.38)');
                    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

                    fxCtx.fillStyle = grad;
                    fxCtx.beginPath();
                    fxCtx.arc(L.lx, L.ly, L.radius, 0, Math.PI * 2);
                    fxCtx.fill();
                    fxCtx.restore();
                });

                // Carve illuminated Pillar caps so the Pillar sprite is visible while casting its back-shadow!
                illuminatedPillars.forEach(pil => {
                    const pGrad = fxCtx.createRadialGradient(pil.x, pil.y, pil.r * 0.3, pil.x, pil.y, pil.r);
                    pGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
                    pGrad.addColorStop(0.82, 'rgba(0, 0, 0, 0.92)');
                    pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                    fxCtx.fillStyle = pGrad;
                    fxCtx.beginPath();
                    fxCtx.arc(pil.x, pil.y, pil.r, 0, Math.PI * 2);
                    fxCtx.fill();
                });
            }
            fxCtx.restore();
        }

        if (activeLights.length > 0) {
            fxCtx.save();
            fxCtx.globalCompositeOperation = 'source-over';
            activeLights.forEach(L => {
                fxCtx.save();
                if (L.poly && L.poly.length > 2) {
                    fxCtx.beginPath();
                    fxCtx.moveTo(L.poly[0].x, L.poly[0].y);
                    for (let i = 1; i < L.poly.length; i++) {
                        fxCtx.lineTo(L.poly[i].x, L.poly[i].y);
                    }
                    fxCtx.closePath();
                    fxCtx.clip();
                }

                const tint = fxCtx.createRadialGradient(L.lx, L.ly, 4, L.lx, L.ly, L.radius * 0.85);
                tint.addColorStop(0, L.isAmbient ? 'rgba(251, 146, 60, 0.16)' : 'rgba(251, 191, 36, 0.10)');
                tint.addColorStop(0.5, 'rgba(245, 158, 11, 0.05)');
                tint.addColorStop(1, 'rgba(0, 0, 0, 0)');

                fxCtx.fillStyle = tint;
                fxCtx.beginPath();
                fxCtx.arc(L.lx, L.ly, L.radius * 0.85, 0, Math.PI * 2);
                fxCtx.fill();
                fxCtx.restore();
            });
            fxCtx.restore();
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => requestAnimationFrame(renderCustomRaylightOverlay), 200);
    });
})();

document.addEventListener('DOMContentLoaded', () => {
    const npcGrid = document.getElementById('npc-list-grid');
    if (npcGrid) {
        const obs = new MutationObserver(() => window.upgradeNpcCardsWithMultiSpawner());
        obs.observe(npcGrid, { childList: true });
        setTimeout(window.upgradeNpcCardsWithMultiSpawner, 300);
    }
});

document.addEventListener('click', (e) => {
    if (e.target.closest('[data-tab="rpg"]')) {
        if (!window.canvas || !window.canvas.dataset.initialized) {
            setTimeout(() => { if (window.initCanvas) window.initCanvas(); }, 100);
        }
        setTimeout(() => {
            if (window.initMapmakerToolkit) window.initMapmakerToolkit();
            if (window.initProjectileCasterUI) window.initProjectileCasterUI();
            if (window.renderWallsOverlay) window.renderWallsOverlay();
        }, 120);
    }
    if (e.target.closest('#tab-dm-btn') || e.target.closest('#add-npc-btn')) {
        setTimeout(window.upgradeNpcCardsWithMultiSpawner, 60);
    }
});