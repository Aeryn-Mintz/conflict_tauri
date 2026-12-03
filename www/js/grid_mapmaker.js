// ==========================================
// UNIFIED VTT & MAP MAKER SQUARE + HEX GRID ENGINE + EXPANDABLE MAP DIMENSIONS (UP TO 12,000x12,000)
// ==========================================
(function initVttSquareAndHexGridEngine() {
    window.vttGridConfig = JSON.parse(localStorage.getItem('conflict_vtt_grid_cfg') || JSON.stringify({
        type: 'square',        // 'none' | 'square' | 'hex-pointy' | 'hex-flat'
        size: 64,              // Square width/height OR Hex outer diameter (px)
        mapW: 4000,            // Expandable Map Width (default upgraded to 4000px!)
        mapH: 3000,            // Expandable Map Height (default upgraded to 3000px!)
        opacity: 0.35,         // Grid line opacity (0.05 - 0.90)
        color: '#ffffff',      // Grid line color
        snapTokens: true,      // Snap VTT tokens to cell centers on drop
        makerActive: false,    // Map Maker cell painter mode toggle
        makerTool: 'paint',    // 'paint' | 'erase'
        makerSwatch: '#334155' // Active terrain color
    }));

    if (!window.vttGridConfig.mapW) window.vttGridConfig.mapW = 4000;
    if (!window.vttGridConfig.mapH) window.vttGridConfig.mapH = 3000;

    window.vttPaintedCells = JSON.parse(localStorage.getItem('conflict_vtt_painted_cells') || '{}');

    const TERRAIN_SWATCHES = [
        { id: 'stone',  label: '🧱 Dungeon Stone', color: '#334155' },
        { id: 'floor',  label: '🪨 Carved Slate',  color: '#475569' },
        { id: 'grass',  label: '🌿 Wild Grass',    color: '#15803d' },
        { id: 'forest', label: '🌲 Deep Moss',     color: '#14532d' },
        { id: 'dirt',   label: '🟫 Dirt Road',     color: '#78350f' },
        { id: 'sand',   label: '🏜️ Desert Sand',   color: '#ca8a04' },
        { id: 'water',  label: '🌊 Deep Water',    color: '#0369a1' },
        { id: 'ice',    label: '❄️ Glacial Ice',   color: '#38bdf8' },
        { id: 'lava',   label: '🌋 Magma / Fire',  color: '#dc2626' },
        { id: 'void',   label: '🌑 Abyssal Pit',   color: '#09090b' }
    ];

    let gridCanvas = null;
    let gridCtx = null;
    let makerCanvas = null;
    let makerCtx = null;
    let hoverCell = null;
    let isPaintingMap = false;

    // Dynamically resizes all VTT DOM containers and 2D canvases without losing drawn strokes!
    window.applyVttMapDimensions = function(newW, newH) {
        const w = Math.max(1200, Math.min(12000, parseInt(newW, 10) || 4000));
        const h = Math.max(900,  Math.min(12000, parseInt(newH, 10) || 3000));

        window.mapWidth = w;
        window.mapHeight = h;
        window.vttGridConfig.mapW = w;
        window.vttGridConfig.mapH = h;

        const mapStage = document.getElementById('vtt-map-layer') || document.getElementById('token-layer')?.parentElement;
        const tokenLayer = document.getElementById('token-layer');
        const drawCanvas = document.getElementById('draw-canvas') || document.querySelector('#rpg-view canvas:not(#vtt-fx-canvas):not(#vtt-grid-overlay-canvas):not(#vtt-mapmaker-canvas)');

        if (mapStage) {
            mapStage.style.width = `${w}px`;
            mapStage.style.height = `${h}px`;
            mapStage.style.minWidth = `${w}px`;
            mapStage.style.minHeight = `${h}px`;
        }
        if (tokenLayer) {
            tokenLayer.style.width = `${w}px`;
            tokenLayer.style.height = `${h}px`;
        }

        // Preserve freehand drawing canvas contents when expanding map dimensions
        if (drawCanvas && (drawCanvas.width !== w || drawCanvas.height !== h)) {
            try {
                const temp = document.createElement('canvas');
                temp.width = drawCanvas.width;
                temp.height = drawCanvas.height;
                temp.getContext('2d').drawImage(drawCanvas, 0, 0);
                drawCanvas.width = w;
                drawCanvas.height = h;
                drawCanvas.style.width = `${w}px`;
                drawCanvas.style.height = `${h}px`;
                drawCanvas.getContext('2d').drawImage(temp, 0, 0);
            } catch (e) {
                drawCanvas.width = w;
                drawCanvas.height = h;
            }
        }
    };

    function saveGridConfig(broadcast = true) {
        localStorage.setItem('conflict_vtt_grid_cfg', JSON.stringify(window.vttGridConfig));
        window.applyVttMapDimensions(window.vttGridConfig.mapW, window.vttGridConfig.mapH);
        window.renderVttGridAndMaker();
        if (broadcast && window.socket && window.socket.readyState === WebSocket.OPEN) {
            window.socket.send(JSON.stringify({
                action: 'vtt_grid_sync',
                userId: window.myId,
                config: window.vttGridConfig,
                paintedCells: window.vttPaintedCells,
                ts: Date.now()
            }));
        }
    }

    // ==========================================
    // 1. AXIAL & CARTESIAN GEOMETRY MATH (SQUARE + HEX)
    // ==========================================
    function axialRound(qf, rf) {
        let sf = -qf - rf;
        let q = Math.round(qf);
        let r = Math.round(rf);
        let s = Math.round(sf);
        const qDiff = Math.abs(q - qf);
        const rDiff = Math.abs(r - rf);
        const sDiff = Math.abs(s - sf);
        if (qDiff > rDiff && qDiff > sDiff) {
            q = -r - s;
        } else if (rDiff > sDiff) {
            r = -q - s;
        }
        return { q, r };
    }

    window.pixelToGridCell = function(x, y) {
        const cfg = window.vttGridConfig;
        const size = Math.max(20, Number(cfg.size) || 64);

        if (cfg.type === 'hex-pointy') {
            const R = size / 2;
            const qf = (Math.sqrt(3) / 3 * x - 1 / 3 * y) / R;
            const rf = (2 / 3 * y) / R;
            return axialRound(qf, rf);
        } else if (cfg.type === 'hex-flat') {
            const R = size / 2;
            const qf = (2 / 3 * x) / R;
            const rf = (-1 / 3 * x + Math.sqrt(3) / 3 * y) / R;
            return axialRound(qf, rf);
        } else {
            return {
                q: Math.floor(x / size),
                r: Math.floor(y / size)
            };
        }
    };

    window.gridCellToPixelCenter = function(q, r) {
        const cfg = window.vttGridConfig;
        const size = Math.max(20, Number(cfg.size) || 64);

        if (cfg.type === 'hex-pointy') {
            const R = size / 2;
            const cx = R * Math.sqrt(3) * (q + r / 2);
            const cy = R * (3 / 2) * r;
            return { cx, cy };
        } else if (cfg.type === 'hex-flat') {
            const R = size / 2;
            const cx = R * (3 / 2) * q;
            const cy = R * Math.sqrt(3) * (r + q / 2);
            return { cx, cy };
        } else {
            return {
                cx: (q + 0.5) * size,
                cy: (r + 0.5) * size
            };
        }
    };

    window.snapPointToActiveGrid = function(x, y, tokenW = 0, tokenH = 0) {
        const cfg = window.vttGridConfig;
        if (!cfg.snapTokens || cfg.type === 'none') {
            return { x, y };
        }
        const centerX = x + tokenW / 2;
        const centerY = y + tokenH / 2;
        const cell = window.pixelToGridCell(centerX, centerY);
        const { cx, cy } = window.gridCellToPixelCenter(cell.q, cell.r);
        return {
            x: Math.round(cx - tokenW / 2),
            y: Math.round(cy - tokenH / 2)
        };
    };

    function traceCellPolygon(ctx, cx, cy, size, type) {
        ctx.beginPath();
        if (type === 'hex-pointy' || type === 'hex-flat') {
            const R = size / 2;
            const offsetDeg = (type === 'hex-pointy') ? 30 : 0;
            for (let i = 0; i < 6; i++) {
                const rad = (Math.PI / 180) * (60 * i - offsetDeg);
                const vx = cx + R * Math.cos(rad);
                const vy = cy + R * Math.sin(rad);
                if (i === 0) ctx.moveTo(vx, vy);
                else ctx.lineTo(vx, vy);
            }
            ctx.closePath();
        } else {
            ctx.rect(cx - size / 2, cy - size / 2, size, size);
        }
    }

    // ==========================================
    // 2. RENDER GRID OVERLAY & MAP MAKER CELLS
    // ==========================================
    window.renderVttGridAndMaker = function() {
        const mapStage = document.getElementById('vtt-map-layer') || document.getElementById('token-layer')?.parentElement;
        if (!mapStage) return;

        const cfg = window.vttGridConfig;
        const w = cfg.mapW || window.mapWidth || 4000;
        const h = cfg.mapH || window.mapHeight || 3000;

        window.applyVttMapDimensions(w, h);

        if (!makerCanvas) {
            makerCanvas = document.createElement('canvas');
            makerCanvas.id = 'vtt-mapmaker-canvas';
            makerCanvas.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:4;';
            const tokenLayer = document.getElementById('token-layer');
            if (tokenLayer) mapStage.insertBefore(makerCanvas, tokenLayer);
            else mapStage.appendChild(makerCanvas);
            makerCtx = makerCanvas.getContext('2d');
        }

        if (!gridCanvas) {
            gridCanvas = document.createElement('canvas');
            gridCanvas.id = 'vtt-grid-overlay-canvas';
            gridCanvas.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:5;';
            const tokenLayer = document.getElementById('token-layer');
            if (tokenLayer) mapStage.insertBefore(gridCanvas, tokenLayer);
            else mapStage.appendChild(gridCanvas);
            gridCtx = gridCanvas.getContext('2d');
        }

        if (makerCanvas.width !== w || makerCanvas.height !== h) {
            makerCanvas.width = w;
            makerCanvas.height = h;
        }
        if (gridCanvas.width !== w || gridCanvas.height !== h) {
            gridCanvas.width = w;
            gridCanvas.height = h;
        }

        const size = Math.max(20, Number(cfg.size) || 64);
        const renderType = cfg.type === 'none' ? 'square' : cfg.type;

        // 1. Draw Painted Map Maker Cells
        makerCtx.clearRect(0, 0, w, h);
        const cellEntries = Object.entries(window.vttPaintedCells || {});
        if (cellEntries.length > 0) {
            makerCtx.save();
            for (const [key, fillStyle] of cellEntries) {
                const [qStr, rStr] = key.split(',');
                const q = parseInt(qStr, 10);
                const r = parseInt(rStr, 10);
                if (isNaN(q) || isNaN(r)) continue;
                const { cx, cy } = window.gridCellToPixelCenter(q, r);
                if (cx < -size || cx > w + size || cy < -size || cy > h + size) continue;

                traceCellPolygon(makerCtx, cx, cy, size + 0.8, renderType);
                makerCtx.fillStyle = fillStyle;
                makerCtx.fill();

                makerCtx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
                makerCtx.lineWidth = 1.5;
                makerCtx.stroke();
            }
            makerCtx.restore();
        }

        // 2. Draw Geometric Grid Overlay (Square, Hex-Pointy, or Hex-Flat)
        gridCtx.clearRect(0, 0, w, h);
        if (cfg.type !== 'none') {
            gridCtx.save();
            gridCtx.strokeStyle = cfg.color || '#ffffff';
            gridCtx.globalAlpha = Math.max(0.05, Math.min(0.95, Number(cfg.opacity) || 0.35));
            gridCtx.lineWidth = 1.25;

            if (cfg.type === 'square') {
                gridCtx.beginPath();
                for (let x = 0; x <= w; x += size) {
                    gridCtx.moveTo(x, 0);
                    gridCtx.lineTo(x, h);
                }
                for (let y = 0; y <= h; y += size) {
                    gridCtx.moveTo(0, y);
                    gridCtx.lineTo(w, y);
                }
                gridCtx.stroke();
            } else if (cfg.type === 'hex-pointy') {
                const R = size / 2;
                const hexW = Math.sqrt(3) * R;
                const vertStep = 1.5 * R;
                const rows = Math.ceil(h / vertStep) + 2;
                const cols = Math.ceil(w / hexW) + 2;

                gridCtx.beginPath();
                for (let r = -1; r < rows; r++) {
                    const qOffset = Math.floor(r / 2);
                    for (let c = -1; c < cols; c++) {
                        const q = c - qOffset;
                        const { cx, cy } = window.gridCellToPixelCenter(q, r);
                        for (let i = 0; i < 6; i++) {
                            const rad = (Math.PI / 180) * (60 * i - 30);
                            const vx = cx + R * Math.cos(rad);
                            const vy = cy + R * Math.sin(rad);
                            if (i === 0) gridCtx.moveTo(vx, vy);
                            else gridCtx.lineTo(vx, vy);
                        }
                        gridCtx.closePath();
                    }
                }
                gridCtx.stroke();
            } else if (cfg.type === 'hex-flat') {
                const R = size / 2;
                const horizStep = 1.5 * R;
                const hexH = Math.sqrt(3) * R;
                const cols = Math.ceil(w / horizStep) + 2;
                const rows = Math.ceil(h / hexH) + 2;

                gridCtx.beginPath();
                for (let q = -1; q < cols; q++) {
                    const rOffset = Math.floor(q / 2);
                    for (let rIdx = -1; rIdx < rows; rIdx++) {
                        const r = rIdx - rOffset;
                        const { cx, cy } = window.gridCellToPixelCenter(q, r);
                        for (let i = 0; i < 6; i++) {
                            const rad = (Math.PI / 180) * (60 * i);
                            const vx = cx + R * Math.cos(rad);
                            const vy = cy + R * Math.sin(rad);
                            if (i === 0) gridCtx.moveTo(vx, vy);
                            else gridCtx.lineTo(vx, vy);
                        }
                        gridCtx.closePath();
                    }
                }
                gridCtx.stroke();
            }
            gridCtx.restore();
        }

        // 3. Draw Hover Cell Highlight when Map Maker Mode is Active
        if (cfg.makerActive && hoverCell) {
            const { cx, cy } = window.gridCellToPixelCenter(hoverCell.q, hoverCell.r);
            gridCtx.save();
            traceCellPolygon(gridCtx, cx, cy, size, renderType);
            gridCtx.fillStyle = cfg.makerTool === 'erase' ? 'rgba(239, 68, 68, 0.35)' : cfg.makerSwatch;
            gridCtx.globalAlpha = 0.65;
            gridCtx.fill();
            gridCtx.lineWidth = 2.5;
            gridCtx.strokeStyle = cfg.makerTool === 'erase' ? '#ef4444' : '#10b981';
            gridCtx.globalAlpha = 1.0;
            gridCtx.stroke();
            gridCtx.restore();
        }
    };

    // ==========================================
    // 3. MAP MAKER INTERACTIVE CELL PAINTING & TOKEN SNAP HOOK
    // ==========================================
    function getMapLocalCoords(e) {
        const targetCanvas = gridCanvas || document.getElementById('vtt-map-layer');
        if (!targetCanvas) return null;
        const rect = targetCanvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return null;
        const scaleX = (targetCanvas.width || targetCanvas.offsetWidth || 4000) / rect.width;
        const scaleY = (targetCanvas.height || targetCanvas.offsetHeight || 3000) / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }

    function applyCellPaintAtEvent(e) {
        const pt = getMapLocalCoords(e);
        if (!pt) return;
        const cell = window.pixelToGridCell(pt.x, pt.y);
        const key = `${cell.q},${cell.r}`;
        const cfg = window.vttGridConfig;

        if (cfg.makerTool === 'erase' || e.buttons === 2) {
            if (window.vttPaintedCells[key]) {
                delete window.vttPaintedCells[key];
                window.renderVttGridAndMaker();
            }
        } else {
            if (window.vttPaintedCells[key] !== cfg.makerSwatch) {
                window.vttPaintedCells[key] = cfg.makerSwatch;
                window.renderVttGridAndMaker();
            }
        }
    }

    function commitPaintedCellsToNetwork() {
        localStorage.setItem('conflict_vtt_painted_cells', JSON.stringify(window.vttPaintedCells));
        if (window.socket && window.socket.readyState === WebSocket.OPEN) {
            window.socket.send(JSON.stringify({
                action: 'vtt_grid_sync',
                userId: window.myId,
                config: window.vttGridConfig,
                paintedCells: window.vttPaintedCells,
                ts: Date.now()
            }));
        }
    }

    document.addEventListener('mouseup', () => {
        if (isPaintingMap) {
            isPaintingMap = false;
            commitPaintedCellsToNetwork();
        }

        if (!window.vttGridConfig.snapTokens || window.vttGridConfig.type === 'none') return;

        document.querySelectorAll('#token-layer [id^="map-token-"]').forEach(tok => {
            if (!tok.dataset.lastSnapCheck) tok.dataset.lastSnapCheck = '';
            const curLeft = parseFloat(tok.style.left);
            const curTop = parseFloat(tok.style.top);
            if (isNaN(curLeft) || isNaN(curTop)) return;

            const sig = `${Math.round(curLeft)},${Math.round(curTop)}`;
            if (tok.dataset.lastSnapCheck === sig) return;

            const w = tok.offsetWidth || parseFloat(tok.style.width) || 64;
            const h = tok.offsetHeight || parseFloat(tok.style.height) || 64;
            const snapped = window.snapPointToActiveGrid(curLeft, curTop, w, h);

            if (Math.abs(snapped.x - curLeft) > 1 || Math.abs(snapped.y - curTop) > 1) {
                tok.style.left = `${snapped.x}px`;
                tok.style.top = `${snapped.y}px`;
                tok.dataset.lastSnapCheck = `${snapped.x},${snapped.y}`;

                const tokenId = tok.id.replace('map-token-', '');
                if (window.mapAssets && window.mapAssets[tokenId]) {
                    window.mapAssets[tokenId].x = snapped.x;
                    window.mapAssets[tokenId].y = snapped.y;
                }
                if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                    window.socket.send(JSON.stringify({
                        action: 'token_move',
                        userId: window.myId,
                        tokenId,
                        x: snapped.x,
                        y: snapped.y,
                        ts: Date.now()
                    }));
                }
            } else {
                tok.dataset.lastSnapCheck = sig;
            }
        });
    });

    // ==========================================
    // 4. UI TOOLBAR & MAP SIZE EXPANDER
    // ==========================================
    function mountGridAndMapMakerUI() {
        const rpgView = document.getElementById('rpg-view');
        if (!rpgView || document.getElementById('vtt-grid-maker-bar')) return;

        const cfg = window.vttGridConfig;
        const curDimKey = `${cfg.mapW || 4000}x${cfg.mapH || 3000}`;

        const bar = document.createElement('div');
        bar.id = 'vtt-grid-maker-bar';
        bar.style.cssText = `
            position: absolute; top: 14px; left: 50%; transform: translateX(-50%);
            z-index: 125; display: flex; flex-direction: column; gap: 8px;
            padding: 8px 14px; border-radius: 12px; background: var(--panel-bg, rgba(10,15,22,0.90));
            border: 1px solid var(--border-color, rgba(255,255,255,0.16));
            backdrop-filter: blur(14px); box-shadow: 0 12px 34px rgba(0,0,0,0.65);
            max-width: 96vw;
        `;

        const swatchButtonsHtml = TERRAIN_SWATCHES.map(s => `
            <button type="button" class="vtt-maker-swatch-btn" data-color="${s.color}" title="${s.label}" style="
                width: 24px; height: 24px; border-radius: 6px; background: ${s.color};
                border: 2px solid ${cfg.makerSwatch === s.color ? '#10b981' : 'rgba(255,255,255,0.25)'};
                cursor: pointer; padding: 0; flex-shrink: 0;
            "></button>
        `).join('');

        bar.innerHTML = `
            <div style="display:flex; align-items:center; gap:9px; flex-wrap:wrap; justify-content:center;">
                <span style="font-size:11.5px; font-weight:900; color:var(--accent-main, #10b981); white-space:nowrap;">📐 Grid:</span>
                <select id="vtt-grid-type-select" class="config-select kokonut-select" style="padding:4px 8px !important; font-size:11.5px !important; width:auto; font-weight:700;">
                    <option value="square" ${cfg.type === 'square' ? 'selected' : ''}>⬛ Square Grid</option>
                    <option value="hex-pointy" ${cfg.type === 'hex-pointy' ? 'selected' : ''}>⬢ Hex (Pointy-Top)</option>
                    <option value="hex-flat" ${cfg.type === 'hex-flat' ? 'selected' : ''}>⬣ Hex (Flat-Top)</option>
                    <option value="none" ${cfg.type === 'none' ? 'selected' : ''}>🚫 No Grid</option>
                </select>

                <span style="font-size:11.5px; font-weight:900; color:#38bdf8; white-space:nowrap;" title="Expand VTT & Map Maker Canvas Dimensions">🗺️ Map Size:</span>
                <select id="vtt-map-dimensions-select" class="config-select kokonut-select" style="padding:4px 8px !important; font-size:11.5px !important; width:auto; font-weight:700;">
                    <option value="2400x1600" ${curDimKey === '2400x1600' ? 'selected' : ''}>Standard (2400 × 1600)</option>
                    <option value="4000x3000" ${curDimKey === '4000x3000' ? 'selected' : ''}>Large (4000 × 3000)</option>
                    <option value="6000x4500" ${curDimKey === '6000x4500' ? 'selected' : ''}>Huge (6000 × 4500)</option>
                    <option value="8000x6000" ${curDimKey === '8000x6000' ? 'selected' : ''}>Colossal (8000 × 6000)</option>
                    <option value="12000x8000" ${curDimKey === '12000x8000' ? 'selected' : ''}>World Map (12000 × 8000)</option>
                    <option value="custom">Custom W × H...</option>
                </select>

                <div style="display:flex; align-items:center; gap:5px;" title="Cell Size in Pixels">
                    <span style="font-size:10.5px; color:var(--text-muted); font-weight:700;">Cell</span>
                    <input type="range" id="vtt-grid-size-slider" class="kokonut-slider" min="28" max="140" step="4" value="${cfg.size || 64}" style="width:65px;">
                    <span id="vtt-grid-size-val" style="font-size:10.5px; font-family:monospace; color:var(--text-main); min-width:32px;">${cfg.size || 64}px</span>
                </div>

                <div style="display:flex; align-items:center; gap:5px;" title="Grid Line Opacity">
                    <span style="font-size:10.5px; color:var(--text-muted); font-weight:700;">Alpha</span>
                    <input type="range" id="vtt-grid-alpha-slider" class="kokonut-slider" min="5" max="90" step="5" value="${Math.round((cfg.opacity ?? 0.35) * 100)}" style="width:50px;">
                </div>

                <input type="color" id="vtt-grid-color-picker" value="${cfg.color || '#ffffff'}" title="Grid Line Color" style="width:22px; height:22px; border:none; background:transparent; cursor:pointer; padding:0;">

                <label style="display:flex; align-items:center; gap:4px; font-size:11px; font-weight:700; color:var(--text-main); cursor:pointer; user-select:none;" title="Automatically snap tokens to the center of Square or Hex cells">
                    <input type="checkbox" id="vtt-grid-snap-toggle" ${cfg.snapTokens ? 'checked' : ''} style="accent-color:var(--accent-main);">
                    🧲 Snap
                </label>

                <div style="width:1px; height:18px; background:var(--border-color);"></div>

                <button type="button" id="vtt-toggle-mapmaker-btn" class="secondary-btn kokonut-btn" style="padding:5px 10px; font-size:11.5px; font-weight:800;">
                    🖌️ Map Maker Painter
                </button>
            </div>

            <!-- Collapsible Map Maker Cell Painter Drawer -->
            <div id="vtt-mapmaker-drawer" style="display:none; align-items:center; justify-content:center; gap:8px; flex-wrap:wrap; padding-top:6px; border-top:1px solid rgba(255,255,255,0.1);">
                <button type="button" id="vtt-maker-paint-btn" class="secondary-btn kokonut-btn" style="padding:4px 9px; font-size:11px; border-color:#10b981; color:#10b981;">🖌️ Paint Cell</button>
                <button type="button" id="vtt-maker-erase-btn" class="secondary-btn kokonut-btn" style="padding:4px 9px; font-size:11px;">🧽 Erase Cell</button>
                <div style="display:flex; align-items:center; gap:5px;">${swatchButtonsHtml}</div>
                <input type="color" id="vtt-maker-custom-color" value="${cfg.makerSwatch || '#334155'}" title="Custom Tile Color" style="width:24px; height:24px; border:none; background:transparent; cursor:pointer;">
                <button type="button" id="vtt-maker-clear-all-btn" class="outline-btn kokonut-btn" style="padding:4px 8px; font-size:11px; color:#ef4444; border-color:#ef4444;">🗑️ Clear Tiles</button>
            </div>
        `;

        rpgView.appendChild(bar);

        // Wire Grid & Map Dimensions Controls
        document.getElementById('vtt-grid-type-select')?.addEventListener('change', (e) => {
            window.vttGridConfig.type = e.target.value;
            saveGridConfig(true);
        });

        document.getElementById('vtt-map-dimensions-select')?.addEventListener('change', (e) => {
            const val = e.target.value;
            if (val === 'custom') {
                const rawW = prompt('Enter Map Width in pixels (1200 to 12000):', String(window.vttGridConfig.mapW || 4000));
                const rawH = prompt('Enter Map Height in pixels (900 to 12000):', String(window.vttGridConfig.mapH || 3000));
                if (rawW && rawH) {
                    window.vttGridConfig.mapW = Math.max(1200, Math.min(12000, parseInt(rawW, 10) || 4000));
                    window.vttGridConfig.mapH = Math.max(900, Math.min(12000, parseInt(rawH, 10) || 3000));
                    saveGridConfig(true);
                }
            } else {
                const [wStr, hStr] = val.split('x');
                window.vttGridConfig.mapW = parseInt(wStr, 10) || 4000;
                window.vttGridConfig.mapH = parseInt(hStr, 10) || 3000;
                saveGridConfig(true);
            }
        });

        document.getElementById('vtt-grid-size-slider')?.addEventListener('input', (e) => {
            const v = parseInt(e.target.value, 10) || 64;
            window.vttGridConfig.size = v;
            const badge = document.getElementById('vtt-grid-size-val');
            if (badge) badge.textContent = `${v}px`;
            saveGridConfig(true);
        });

        document.getElementById('vtt-grid-alpha-slider')?.addEventListener('input', (e) => {
            window.vttGridConfig.opacity = (parseInt(e.target.value, 10) || 35) / 100;
            saveGridConfig(true);
        });

        document.getElementById('vtt-grid-color-picker')?.addEventListener('input', (e) => {
            window.vttGridConfig.color = e.target.value;
            saveGridConfig(true);
        });

        document.getElementById('vtt-grid-snap-toggle')?.addEventListener('change', (e) => {
            window.vttGridConfig.snapTokens = e.target.checked;
            saveGridConfig(false);
        });

        const makerBtn = document.getElementById('vtt-toggle-mapmaker-btn');
        const makerDrawer = document.getElementById('vtt-mapmaker-drawer');
        makerBtn?.addEventListener('click', () => {
            window.vttGridConfig.makerActive = !window.vttGridConfig.makerActive;
            const active = window.vttGridConfig.makerActive;
            if (makerDrawer) makerDrawer.style.display = active ? 'flex' : 'none';
            makerBtn.style.background = active ? 'var(--accent-main, #10b981)' : '';
            makerBtn.style.color = active ? '#000' : '';
            if (gridCanvas) {
                gridCanvas.style.pointerEvents = active ? 'auto' : 'none';
                gridCanvas.style.cursor = active ? 'crosshair' : 'default';
            }
            hoverCell = null;
            window.renderVttGridAndMaker();
        });

        const paintBtn = document.getElementById('vtt-maker-paint-btn');
        const eraseBtn = document.getElementById('vtt-maker-erase-btn');
        paintBtn?.addEventListener('click', () => {
            window.vttGridConfig.makerTool = 'paint';
            paintBtn.style.borderColor = '#10b981';
            paintBtn.style.color = '#10b981';
            if (eraseBtn) { eraseBtn.style.borderColor = ''; eraseBtn.style.color = ''; }
        });
        eraseBtn?.addEventListener('click', () => {
            window.vttGridConfig.makerTool = 'erase';
            eraseBtn.style.borderColor = '#ef4444';
            eraseBtn.style.color = '#ef4444';
            if (paintBtn) { paintBtn.style.borderColor = ''; paintBtn.style.color = ''; }
        });

        bar.querySelectorAll('.vtt-maker-swatch-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                window.vttGridConfig.makerSwatch = btn.getAttribute('data-color');
                window.vttGridConfig.makerTool = 'paint';
                paintBtn?.click();
                bar.querySelectorAll('.vtt-maker-swatch-btn').forEach(b => {
                    b.style.borderColor = (b === btn) ? '#10b981' : 'rgba(255,255,255,0.25)';
                });
            });
        });

        document.getElementById('vtt-maker-custom-color')?.addEventListener('input', (e) => {
            window.vttGridConfig.makerSwatch = e.target.value;
            window.vttGridConfig.makerTool = 'paint';
            paintBtn?.click();
        });

        document.getElementById('vtt-maker-clear-all-btn')?.addEventListener('click', () => {
            if (!confirm('Clear all painted Map Maker tiles?')) return;
            window.vttPaintedCells = {};
            window.renderVttGridAndMaker();
            commitPaintedCellsToNetwork();
        });

        window.renderVttGridAndMaker();

        if (gridCanvas && !gridCanvas.dataset.makerBound) {
            gridCanvas.dataset.makerBound = '1';
            gridCanvas.addEventListener('contextmenu', (e) => {
                if (window.vttGridConfig.makerActive) e.preventDefault();
            });
            gridCanvas.addEventListener('mousedown', (e) => {
                if (!window.vttGridConfig.makerActive) return;
                if (e.button === 0 || e.button === 2) {
                    e.stopPropagation();
                    isPaintingMap = true;
                    applyCellPaintAtEvent(e);
                }
            });
            gridCanvas.addEventListener('mousemove', (e) => {
                if (!window.vttGridConfig.makerActive) return;
                const pt = getMapLocalCoords(e);
                if (pt) {
                    hoverCell = window.pixelToGridCell(pt.x, pt.y);
                    if (isPaintingMap) {
                        applyCellPaintAtEvent(e);
                    } else {
                        window.renderVttGridAndMaker();
                    }
                }
            });
            gridCanvas.addEventListener('mouseleave', () => {
                hoverCell = null;
                if (window.vttGridConfig.makerActive) window.renderVttGridAndMaker();
            });
        }
    }

    function wireGridNetworkSync() {
        if (!window.socket || window.socket._gridSyncWired) return;
        window.socket._gridSyncWired = true;
        window.socket.addEventListener('message', (ev) => {
            try {
                const data = JSON.parse(ev.data);
                if (data.action === 'vtt_grid_sync' && data.userId !== window.myId) {
                    if (data.config) {
                        const keepMakerActive = window.vttGridConfig.makerActive;
                        window.vttGridConfig = { ...window.vttGridConfig, ...data.config, makerActive: keepMakerActive };
                        const sel = document.getElementById('vtt-grid-type-select');
                        if (sel) sel.value = window.vttGridConfig.type;
                        const dimSel = document.getElementById('vtt-map-dimensions-select');
                        if (dimSel) {
                            const dk = `${window.vttGridConfig.mapW}x${window.vttGridConfig.mapH}`;
                            if (Array.from(dimSel.options).some(o => o.value === dk)) dimSel.value = dk;
                        }
                        const sz = document.getElementById('vtt-grid-size-slider');
                        if (sz) sz.value = String(window.vttGridConfig.size);
                        const szVal = document.getElementById('vtt-grid-size-val');
                        if (szVal) szVal.textContent = `${window.vttGridConfig.size}px`;
                    }
                    if (data.paintedCells) {
                        window.vttPaintedCells = data.paintedCells;
                        localStorage.setItem('conflict_vtt_painted_cells', JSON.stringify(window.vttPaintedCells));
                    }
                    window.renderVttGridAndMaker();
                }
            } catch (e) {}
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(() => { mountGridAndMapMakerUI(); wireGridNetworkSync(); }, 300);
        });
    } else {
        setTimeout(() => { mountGridAndMapMakerUI(); wireGridNetworkSync(); }, 300);
    }

    document.addEventListener('click', (e) => {
        if (e.target && e.target.getAttribute?.('data-tab') === 'rpg') {
            setTimeout(() => {
                mountGridAndMapMakerUI();
                window.renderVttGridAndMaker();
            }, 120);
        }
    });
})();