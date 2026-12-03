// ==========================================
// RPG ENGINE, 2D PHYSICS DICE & STUDIO CHARACTER VAULT (js/rpg.js)
// - Custom Glassmorphic System Dropdown Menu (Replaces pill bar & hides duplicate selects)
// - High-Craft Studio CSS Polish (Scrollbars, Card Depth, Tactile Pips & Medallions)
// - Authentic Daggerheart, D&D 5e, Call of Cthulhu 7e & Cyberpunk RED Sheets (No Fear on Player Sheet!)
// ==========================================

window.initiativeList = [];
window.initiativeTurn = 0;
window.npcRoster = JSON.parse(localStorage.getItem('conflict_npcs') || '[]');
window.currentRpgSystem = localStorage.getItem('conflict_active_rpg_sys') || 'daggerheart';

window.RPG_SYSTEM_META = {
    daggerheart: {
        key: 'daggerheart',
        icon: '🗡️',
        name: 'Daggerheart',
        badge: '2d12 Hope & Fear Duality',
        accent: '#fbbf24',
        desc: '6 Core Traits, Damage Threshold Ladder, Markable HP/Stress/Armor/Hope Pips'
    },
    dnd: {
        key: 'dnd',
        icon: '🐉',
        name: 'Dungeons & Dragons 5e',
        badge: '1d20 Core System',
        accent: '#10b981',
        desc: '6 Ability Scores, Saving Throws, Death Save Pips, Expended Spell Slots'
    },
    coc: {
        key: 'coc',
        icon: '🐙',
        name: 'Call of Cthulhu 7e',
        badge: '1d100 Percentile',
        accent: '#c084fc',
        desc: '1920s Investigator Dossier, Regular/Hard/Extreme d100 Checks, Sanity & Luck'
    },
    cyberpunk: {
        key: 'cyberpunk',
        icon: '🦾',
        name: 'Cyberpunk RED',
        badge: '1d10 Interlock',
        accent: '#f43f5e',
        desc: 'Edgerunner Dossier, 10 Core STATS, Head/Body Armor SP & Cyberware'
    }
};

window.normalizeSystemKey = function(rawVal) {
    const v = String(rawVal || '').trim().toLowerCase();
    if (v.includes('dagger') || v === 'dh') return 'daggerheart';
    if (v.includes('coc') || v.includes('cthulhu') || v.includes('call')) return 'coc';
    if (v.includes('cyber') || v.includes('red') || v.includes('cpr')) return 'cyberpunk';
    if (v.includes('dnd') || v.includes('d&d') || v.includes('5e') || v.includes('dungeon')) return 'dnd';
    return 'daggerheart';
};

// ==========================================
// 1. STUDIO CHARACTER SHEET DESIGN SYSTEM & CUSTOM DROPDOWN CSS
// ==========================================
(function injectStudioSheetDesignSystem() {
    let style = document.getElementById('conflict-rpg-pip-styles');
    if (!style) {
        style = document.createElement('style');
        style.id = 'conflict-rpg-pip-styles';
        document.head.appendChild(style);
    }
    style.textContent = `
        /* Global Scrollbar & Studio Polish */
        #sheet-view ::-webkit-scrollbar,
        #remote-sheet-modal ::-webkit-scrollbar {
            width: 7px;
            height: 7px;
        }
        #sheet-view ::-webkit-scrollbar-track,
        #remote-sheet-modal ::-webkit-scrollbar-track {
            background: rgba(0, 0, 0, 0.25);
            border-radius: 8px;
        }
        #sheet-view ::-webkit-scrollbar-thumb,
        #remote-sheet-modal ::-webkit-scrollbar-thumb {
            background: rgba(255, 255, 255, 0.18);
            border-radius: 8px;
        }
        #sheet-view ::-webkit-scrollbar-thumb:hover,
        #remote-sheet-modal ::-webkit-scrollbar-thumb:hover {
            background: var(--accent-main, #10b981);
        }

        /* Hide legacy duplicate native system select inside sheet-view so only our custom dropdown shows */
        #rpg-system-select {
            display: none !important;
        }

        #dynamic-sheet-container, #remote-sheet-content {
            display: flex !important;
            flex-direction: column !important;
            gap: 16px !important;
            width: 100% !important;
            box-sizing: border-box !important;
            padding-bottom: 32px !important;
        }

        /* Custom Glassmorphic System Dropdown Menu */
        .cfl-custom-dropdown-bar {
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            flex-wrap: wrap !important;
            gap: 12px !important;
            background: linear-gradient(180deg, rgba(18, 26, 38, 0.92) 0%, rgba(9, 13, 20, 0.95) 100%) !important;
            border: 1px solid rgba(255, 255, 255, 0.14) !important;
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
            border-radius: 12px !important;
            padding: 10px 16px !important;
            margin-bottom: 14px !important;
            width: 100% !important;
            box-sizing: border-box !important;
            position: relative !important;
            z-index: 90 !important;
        }
        .cfl-dropdown-label-group {
            display: flex !important;
            flex-direction: column !important;
            gap: 2px !important;
        }
        .cfl-dropdown-eyebrow {
            font-size: 10px !important;
            font-weight: 800 !important;
            text-transform: uppercase !important;
            letter-spacing: 0.09em !important;
            color: var(--text-muted, #94a3b8) !important;
        }
        .cfl-dropdown-sub {
            font-size: 11.5px !important;
            color: rgba(255, 255, 255, 0.65) !important;
        }
        .cfl-dropdown-wrapper {
            position: relative !important;
            min-width: 290px !important;
            flex: 0 1 340px !important;
        }
        .cfl-dropdown-trigger {
            width: 100% !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            gap: 10px !important;
            padding: 9px 14px !important;
            border-radius: 10px !important;
            background: rgba(0, 0, 0, 0.55) !important;
            border: 1px solid rgba(255, 255, 255, 0.2) !important;
            color: #ffffff !important;
            font-size: 13px !important;
            font-weight: 800 !important;
            cursor: pointer !important;
            transition: all 0.15s ease !important;
            box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.4) !important;
        }
        .cfl-dropdown-trigger:hover {
            border-color: var(--accent-main, #10b981) !important;
            background: rgba(0, 0, 0, 0.72) !important;
        }
        .cfl-dropdown-trigger-left {
            display: flex !important;
            align-items: center !important;
            gap: 10px !important;
            overflow: hidden !important;
        }
        .cfl-dropdown-badge {
            font-size: 10px !important;
            font-weight: 800 !important;
            padding: 2px 7px !important;
            border-radius: 999px !important;
            background: rgba(255, 255, 255, 0.1) !important;
            color: #e2e8f0 !important;
            white-space: nowrap !important;
        }
        .cfl-dropdown-chevron {
            font-size: 11px !important;
            color: var(--text-muted, #94a3b8) !important;
            transition: transform 0.18s ease !important;
        }
        .cfl-dropdown-wrapper.open .cfl-dropdown-chevron {
            transform: rotate(180deg) !important;
        }
        .cfl-dropdown-menu {
            position: absolute !important;
            top: calc(100% + 8px) !important;
            right: 0 !important;
            left: 0 !important;
            background: rgba(11, 16, 24, 0.98) !important;
            backdrop-filter: blur(20px) saturate(160%) !important;
            border: 1px solid rgba(255, 255, 255, 0.2) !important;
            border-radius: 12px !important;
            box-shadow: 0 22px 54px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255,255,255,0.06) !important;
            padding: 6px !important;
            display: none !important;
            flex-direction: column !important;
            gap: 4px !important;
            z-index: 99999 !important;
        }
        .cfl-dropdown-wrapper.open .cfl-dropdown-menu {
            display: flex !important;
        }
        .cfl-dropdown-option {
            display: flex !important;
            align-items: flex-start !important;
            gap: 10px !important;
            padding: 10px 12px !important;
            border-radius: 8px !important;
            cursor: pointer !important;
            transition: all 0.12s ease !important;
            border: 1px solid transparent !important;
            background: transparent !important;
            text-align: left !important;
            width: 100% !important;
            box-sizing: border-box !important;
        }
        .cfl-dropdown-option:hover {
            background: rgba(255, 255, 255, 0.07) !important;
            border-color: rgba(255, 255, 255, 0.12) !important;
        }
        .cfl-dropdown-option.selected {
            background: rgba(16, 185, 129, 0.12) !important;
            border-color: rgba(16, 185, 129, 0.4) !important;
        }
        .cfl-dropdown-opt-icon {
            font-size: 18px !important;
            line-height: 1.2 !important;
            flex-shrink: 0 !important;
        }
        .cfl-dropdown-opt-body {
            display: flex !important;
            flex-direction: column !important;
            gap: 2px !important;
            flex: 1 !important;
            min-width: 0 !important;
        }
        .cfl-dropdown-opt-title {
            font-size: 12.5px !important;
            font-weight: 800 !important;
            color: #ffffff !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            gap: 6px !important;
        }
        .cfl-dropdown-opt-desc {
            font-size: 10.5px !important;
            color: var(--text-muted, #94a3b8) !important;
            line-height: 1.3 !important;
        }

        /* Studio Sheet Cards */
        .cfl-sheet-card {
            background: linear-gradient(180deg, rgba(16, 23, 34, 0.84) 0%, rgba(9, 14, 21, 0.90) 100%) !important;
            border: 1px solid var(--border-color, rgba(255,255,255,0.14)) !important;
            border-radius: 14px !important;
            padding: 18px 20px !important;
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
            display: flex !important;
            flex-direction: column !important;
            gap: 14px !important;
            box-sizing: border-box !important;
        }
        .cfl-sheet-header {
            display: flex !important;
            justify-content: space-between !important;
            align-items: center !important;
            flex-wrap: wrap !important;
            gap: 10px !important;
            padding-bottom: 11px !important;
            border-bottom: 1px solid rgba(255, 255, 255, 0.09) !important;
        }
        .cfl-sheet-title {
            margin: 0 !important;
            font-size: 13.5px !important;
            font-weight: 900 !important;
            letter-spacing: 0.06em !important;
            text-transform: uppercase !important;
            display: flex !important;
            align-items: center !important;
            gap: 8px !important;
        }
        .cfl-grid-2 {
            display: grid !important;
            grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)) !important;
            gap: 12px !important;
            width: 100% !important;
        }
        .cfl-grid-3 {
            display: grid !important;
            grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)) !important;
            gap: 12px !important;
            width: 100% !important;
        }
        .cfl-grid-4 {
            display: grid !important;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)) !important;
            gap: 12px !important;
            width: 100% !important;
        }
        .cfl-traits-grid {
            display: grid !important;
            grid-template-columns: repeat(auto-fit, minmax(132px, 1fr)) !important;
            gap: 10px !important;
            width: 100% !important;
        }
        .cfl-field {
            display: flex !important;
            flex-direction: column !important;
            gap: 5px !important;
            min-width: 0 !important;
        }
        .cfl-field label {
            font-size: 10.5px !important;
            font-weight: 800 !important;
            text-transform: uppercase !important;
            letter-spacing: 0.05em !important;
            color: var(--text-muted, #94a3b8) !important;
            margin: 0 !important;
        }
        .cfl-field input.sheet-input,
        .cfl-field textarea.sheet-input {
            width: 100% !important;
            box-sizing: border-box !important;
            padding: 9px 12px !important;
            font-size: 13px !important;
            font-weight: 600 !important;
            color: var(--text-main, #f8fafc) !important;
            background: rgba(0, 0, 0, 0.52) !important;
            border: 1px solid rgba(255, 255, 255, 0.15) !important;
            border-radius: 8px !important;
            outline: none !important;
            transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease !important;
        }
        .cfl-field textarea.sheet-input {
            resize: vertical !important;
            line-height: 1.5 !important;
            min-height: 82px !important;
        }
        .cfl-field input.sheet-input:focus,
        .cfl-field textarea.sheet-input:focus {
            background: rgba(0, 0, 0, 0.72) !important;
            border-color: var(--accent-main, #10b981) !important;
            box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.22) !important;
        }

        /* Trait Medallions */
        .cfl-trait-box {
            background: linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(0,0,0,0.48) 100%) !important;
            border: 1px solid rgba(255,255,255,0.14) !important;
            border-radius: 12px !important;
            padding: 12px 10px !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: space-between !important;
            gap: 6px !important;
            text-align: center !important;
            transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease !important;
        }
        .cfl-trait-box:hover {
            border-color: rgba(251, 191, 36, 0.6) !important;
            transform: translateY(-2px) !important;
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.4) !important;
        }
        .cfl-trait-name {
            font-size: 11.5px !important;
            font-weight: 900 !important;
            letter-spacing: 0.08em !important;
            text-transform: uppercase !important;
            color: #fbbf24 !important;
        }
        .cfl-trait-input {
            width: 70px !important;
            height: 42px !important;
            text-align: center !important;
            font-size: 20px !important;
            font-weight: 900 !important;
            color: #ffffff !important;
            background: rgba(0, 0, 0, 0.62) !important;
            border: 1px solid rgba(255, 255, 255, 0.22) !important;
            border-radius: 9px !important;
        }
        .cfl-trait-verbs {
            font-size: 10px !important;
            color: var(--text-muted, #94a3b8) !important;
            line-height: 1.25 !important;
            min-height: 24px !important;
            display: flex !important;
            align-items: center !important;
        }
        .cfl-roll-chip {
            width: 100% !important;
            padding: 6px 8px !important;
            font-size: 11px !important;
            font-weight: 800 !important;
            border-radius: 7px !important;
            background: rgba(255, 255, 255, 0.08) !important;
            color: var(--text-main, #f8fafc) !important;
            border: 1px solid rgba(255, 255, 255, 0.14) !important;
            cursor: pointer !important;
            transition: all 0.12s ease !important;
        }
        .cfl-roll-chip:hover {
            background: var(--accent-main, #10b981) !important;
            color: #000 !important;
            border-color: transparent !important;
        }

        /* Markable Pip Tracks */
        .cfl-track-box {
            background: rgba(0, 0, 0, 0.42) !important;
            border: 1px solid rgba(255, 255, 255, 0.13) !important;
            border-radius: 11px !important;
            padding: 12px 14px !important;
            display: flex !important;
            flex-direction: column !important;
            gap: 8px !important;
        }
        .cfl-track-top {
            display: flex !important;
            justify-content: space-between !important;
            align-items: center !important;
            gap: 8px !important;
            flex-wrap: wrap !important;
        }
        .cfl-pip-row {
            display: flex !important;
            flex-wrap: wrap !important;
            gap: 7px !important;
            align-items: center !important;
        }
        .cfl-pip {
            width: 24px !important;
            height: 24px !important;
            border-radius: 6px !important;
            border: 2px solid rgba(255, 255, 255, 0.25) !important;
            background: rgba(0, 0, 0, 0.55) !important;
            cursor: pointer !important;
            transition: all 0.12s ease !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            font-size: 10px !important;
            font-weight: 900 !important;
            color: rgba(255, 255, 255, 0.3) !important;
            user-select: none !important;
            padding: 0 !important;
            box-sizing: border-box !important;
        }
        .cfl-pip.round { border-radius: 50% !important; }
        .cfl-pip.diamond {
            transform: rotate(45deg) !important;
            border-radius: 4px !important;
            width: 20px !important;
            height: 20px !important;
            margin: 2px 3px !important;
        }
        .cfl-pip.diamond span { transform: rotate(-45deg) !important; display: block !important; }
        .cfl-pip:hover {
            border-color: #ffffff !important;
            transform: scale(1.12) !important;
        }
        .cfl-pip.diamond:hover {
            border-color: #ffffff !important;
            transform: rotate(45deg) scale(1.12) !important;
        }
        .cfl-pip.marked-hp {
            background: linear-gradient(135deg, #ef4444, #991b1b) !important;
            border-color: #fca5a5 !important;
            color: #fff !important;
            box-shadow: 0 0 10px rgba(239, 68, 68, 0.55) !important;
        }
        .cfl-pip.marked-stress {
            background: linear-gradient(135deg, #a855f7, #6b21a8) !important;
            border-color: #e9d5ff !important;
            color: #fff !important;
            box-shadow: 0 0 10px rgba(168, 85, 247, 0.55) !important;
        }
        .cfl-pip.marked-armor {
            background: linear-gradient(135deg, #38bdf8, #0284c7) !important;
            border-color: #bae6fd !important;
            color: #000 !important;
            box-shadow: 0 0 10px rgba(56, 189, 248, 0.55) !important;
        }
        .cfl-pip.marked-hope {
            background: linear-gradient(135deg, #fbbf24, #d97706) !important;
            border-color: #fef08a !important;
            color: #000 !important;
            box-shadow: 0 0 12px rgba(251, 191, 36, 0.65) !important;
        }
        .cfl-pip.marked-prof {
            background: linear-gradient(135deg, #10b981, #047857) !important;
            border-color: #a7f3d0 !important;
            color: #000 !important;
            box-shadow: 0 0 10px rgba(16, 185, 129, 0.55) !important;
        }
        .cfl-threshold-ladder {
            display: grid !important;
            grid-template-columns: 1fr auto 1fr auto 1fr !important;
            align-items: center !important;
            gap: 8px !important;
            background: rgba(0, 0, 0, 0.45) !important;
            border: 1px solid rgba(239, 68, 68, 0.3) !important;
            border-radius: 10px !important;
            padding: 10px 12px !important;
        }
        @media (max-width: 720px) {
            .cfl-threshold-ladder {
                grid-template-columns: 1fr !important;
            }
        }
    `;
})();

window.buildPipTrackerHtml = function(key, count, colorClass, shapeClass = '', label = '') {
    let pipsHtml = '';
    for (let i = 1; i <= count; i++) {
        pipsHtml += `<div class="cfl-pip ${shapeClass}" data-pip-key="${key}" data-pip-idx="${i}" data-pip-color="${colorClass}" title="${label} #${i} (Click to Mark / Unmark)"><span>${i}</span></div>`;
    }
    return `
        <div class="cfl-pip-track-wrap" data-track-wrap="${key}">
            <input type="hidden" class="sheet-input" data-key="${key}" value="0">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                <div class="cfl-pip-row" data-pip-container="${key}">${pipsHtml}</div>
                <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                    <span class="cfl-pip-counter" data-pip-counter="${key}" style="font-size:11px; font-family:monospace; font-weight:800; color:var(--text-muted);">0/${count}</span>
                    <button type="button" class="cfl-pip-clear-btn" data-pip-clear="${key}" style="background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.14); color:var(--text-muted); border-radius:5px; padding:2px 6px; font-size:10px; cursor:pointer;" title="Clear all marked ${label} slots">↺</button>
                </div>
            </div>
        </div>
    `;
};

window.wireInteractiveSheetPips = function(container, readOnly = false) {
    if (!container) return;

    const refreshTrackVisuals = (key, val) => {
        const pips = container.querySelectorAll(`.cfl-pip[data-pip-key="${key}"]`);
        const total = pips.length;
        pips.forEach(pip => {
            const idx = parseInt(pip.getAttribute('data-pip-idx'), 10);
            const cls = pip.getAttribute('data-pip-color');
            pip.classList.toggle(cls, idx <= val);
            if (readOnly) pip.style.pointerEvents = 'none';
        });
        const counter = container.querySelector(`.cfl-pip-counter[data-pip-counter="${key}"]`);
        if (counter) counter.textContent = `${val}/${total}`;
    };

    container.querySelectorAll('input.sheet-input[type="hidden"]').forEach(inp => {
        const key = inp.getAttribute('data-key');
        const val = parseInt(inp.value, 10) || 0;
        refreshTrackVisuals(key, val);
    });

    if (readOnly) {
        container.querySelectorAll('.cfl-pip-clear-btn').forEach(b => { b.style.display = 'none'; });
        return;
    }

    container.querySelectorAll('.cfl-pip').forEach(pip => {
        if (pip.dataset.bound) return;
        pip.dataset.bound = '1';
        pip.addEventListener('click', () => {
            const key = pip.getAttribute('data-pip-key');
            const idx = parseInt(pip.getAttribute('data-pip-idx'), 10);
            const inp = container.querySelector(`input.sheet-input[data-key="${key}"]`);
            if (!inp) return;

            const currentVal = parseInt(inp.value, 10) || 0;
            const nextVal = (currentVal === idx) ? (idx - 1) : idx;
            inp.value = String(nextVal);
            refreshTrackVisuals(key, nextVal);

            if (window.saveCharacterSheet) window.saveCharacterSheet(window.currentRpgSystem);
        });
    });

    container.querySelectorAll('.cfl-pip-clear-btn').forEach(btn => {
        if (btn.dataset.bound) return;
        btn.dataset.bound = '1';
        btn.addEventListener('click', () => {
            const key = btn.getAttribute('data-pip-clear');
            const inp = container.querySelector(`input.sheet-input[data-key="${key}"]`);
            if (!inp) return;
            inp.value = '0';
            refreshTrackVisuals(key, 0);
            if (window.saveCharacterSheet) window.saveCharacterSheet(window.currentRpgSystem);
        });
    });
};

// ==========================================
// 2. LOYAL CHARACTER SHEET TEMPLATES (DAGGERHEART, D&D 5E, COC 7E, CYBERPUNK RED)
// ==========================================
window.RPG_TEMPLATES = {
    daggerheart: `
        <!-- 1. DAGGERHEART CHARACTER BANNER -->
        <div class="cfl-sheet-card" style="border-top: 3px solid #fbbf24 !important;">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title" style="color:#fbbf24;">🗡️ Daggerheart Character Sheet</h3>
                <div style="display:flex; align-items:center; gap:10px;">
                    <div style="display:flex; align-items:center; gap:6px; background:rgba(251,191,36,0.12); border:1px solid rgba(251,191,36,0.4); padding:4px 10px; border-radius:8px;">
                        <span style="font-size:10.5px; font-weight:900; color:#fbbf24; text-transform:uppercase;">Level</span>
                        <input type="number" class="sheet-input" data-key="level" value="1" min="1" max="10" style="width:46px; background:transparent; border:none; color:#fff; font-size:16px; font-weight:900; text-align:center; outline:none;">
                    </div>
                </div>
            </div>
            <div class="cfl-grid-4">
                <div class="cfl-field"><label>Character Name & Pronouns</label><input type="text" class="sheet-input" data-key="name" placeholder="e.g. Vaelen (he/they)"></div>
                <div class="cfl-field"><label>Class & Subclass</label><input type="text" class="sheet-input" data-key="class" placeholder="e.g. Guardian • Vengeance"></div>
                <div class="cfl-field"><label>Heritage (Ancestry)</label><input type="text" class="sheet-input" data-key="ancestry" placeholder="e.g. Katari / Galapa / Ribbet"></div>
                <div class="cfl-field"><label>Heritage (Community)</label><input type="text" class="sheet-input" data-key="community" placeholder="e.g. Wildborne / Loreborne"></div>
            </div>
        </div>

        <!-- 2. SIX CORE TRAITS + 2d12 DUALITY DICE ROLLERS -->
        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title" style="color:#f8fafc;">⚡ Character Traits (2d12 Hope & Fear Duality)</h3>
                <button type="button" class="primary-btn glow-btn kokonut-btn" style="padding:6px 14px; font-size:11.5px; background:linear-gradient(135deg, #fbbf24, #a855f7); color:#000; font-weight:900; border:none; border-radius:8px; cursor:pointer;" onclick="window.rollDualityDice(0, 'Raw Duality Roll')">☯️ Roll 2d12 Duality</button>
            </div>
            <div class="cfl-traits-grid">
                <div class="cfl-trait-box">
                    <span class="cfl-trait-name">AGILITY</span>
                    <input type="number" class="sheet-input cfl-trait-input" data-key="agi" value="1">
                    <span class="cfl-trait-verbs">Sprint • Leap • Maneuver</span>
                    <button type="button" class="cfl-roll-chip" onclick="window.rollDualityTrait('agi', 'Agility')">🎲 Roll 2d12</button>
                </div>
                <div class="cfl-trait-box">
                    <span class="cfl-trait-name">STRENGTH</span>
                    <input type="number" class="sheet-input cfl-trait-input" data-key="str" value="0">
                    <span class="cfl-trait-verbs">Lift • Smash • Grapple</span>
                    <button type="button" class="cfl-roll-chip" onclick="window.rollDualityTrait('str', 'Strength')">🎲 Roll 2d12</button>
                </div>
                <div class="cfl-trait-box">
                    <span class="cfl-trait-name">FINESSE</span>
                    <input type="number" class="sheet-input cfl-trait-input" data-key="fin" value="0">
                    <span class="cfl-trait-verbs">Control • Hide • Tinker</span>
                    <button type="button" class="cfl-roll-chip" onclick="window.rollDualityTrait('fin', 'Finesse')">🎲 Roll 2d12</button>
                </div>
                <div class="cfl-trait-box">
                    <span class="cfl-trait-name">INSTINCT</span>
                    <input type="number" class="sheet-input cfl-trait-input" data-key="ins" value="1">
                    <span class="cfl-trait-verbs">Perceive • Sense • Navigate</span>
                    <button type="button" class="cfl-roll-chip" onclick="window.rollDualityTrait('ins', 'Instinct')">🎲 Roll 2d12</button>
                </div>
                <div class="cfl-trait-box">
                    <span class="cfl-trait-name">PRESENCE</span>
                    <input type="number" class="sheet-input cfl-trait-input" data-key="pre" value="0">
                    <span class="cfl-trait-verbs">Charm • Perform • Deceive</span>
                    <button type="button" class="cfl-roll-chip" onclick="window.rollDualityTrait('pre', 'Presence')">🎲 Roll 2d12</button>
                </div>
                <div class="cfl-trait-box">
                    <span class="cfl-trait-name">KNOWLEDGE</span>
                    <input type="number" class="sheet-input cfl-trait-input" data-key="kno" value="0">
                    <span class="cfl-trait-verbs">Recall • Analyze • Comprehend</span>
                    <button type="button" class="cfl-roll-chip" onclick="window.rollDualityTrait('kno', 'Knowledge')">🎲 Roll 2d12</button>
                </div>
            </div>
        </div>

        <!-- 3. DEFENSE, DAMAGE THRESHOLDS & MARKABLE VITAL TRACKS (NO FEAR ON PLAYER SHEET!) -->
        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title" style="color:#38bdf8;">🛡️ Defense, Thresholds & Markable Tracks</h3>
                <span style="font-size:11px; color:var(--text-muted);">Click any numbered box/diamond below to mark or unmark it</span>
            </div>

            <!-- Evasion & Armor Slots -->
            <div class="cfl-grid-2">
                <div class="cfl-track-box" style="justify-content:center;">
                    <div class="cfl-track-top">
                        <div>
                            <div style="font-size:13px; font-weight:900; color:var(--accent-main, #10b981);">💨 EVASION SCORE</div>
                            <div style="font-size:10.5px; color:var(--text-muted);">Difficulty for adversaries to hit you</div>
                        </div>
                        <input type="number" class="sheet-input cfl-trait-input" data-key="evasion" value="10" style="border-color:var(--accent-main, #10b981) !important;">
                    </div>
                </div>

                <div class="cfl-track-box">
                    <div class="cfl-track-top">
                        <div>
                            <div style="font-size:13px; font-weight:900; color:#38bdf8;">🛡️ ARMOR SCORE & ARMOR SLOTS</div>
                            <div style="font-size:10.5px; color:var(--text-muted);">Mark an Armor Slot to reduce incoming HP loss by 1</div>
                        </div>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <span style="font-size:10px; font-weight:800; color:#38bdf8;">SCORE</span>
                            <input type="number" class="sheet-input cfl-trait-input" data-key="armor" value="3" style="width:56px !important; height:34px !important; font-size:17px !important; border-color:#38bdf8 !important;">
                        </div>
                    </div>
                    ${window.buildPipTrackerHtml('dh_armor_slots', 12, 'marked-armor', '', 'Armor Slot')}
                </div>
            </div>

            <!-- Damage Thresholds Ladder -->
            <div class="cfl-field">
                <label style="color:#fca5a5 !important;">🩸 Damage Thresholds (Compare Incoming Damage to Your Thresholds)</label>
                <div class="cfl-threshold-ladder">
                    <div style="text-align:center; background:rgba(239,68,68,0.12); padding:8px; border-radius:8px; border:1px solid rgba(239,68,68,0.3);">
                        <div style="font-size:11.5px; font-weight:900; color:#fca5a5;">MINOR DAMAGE</div>
                        <div style="font-size:10.5px; color:var(--text-muted);">Below Major ➔ Mark <strong style="color:#fff;">1 HP</strong></div>
                    </div>
                    <div style="display:flex; flex-direction:column; align-items:center; gap:3px;">
                        <span style="font-size:9.5px; color:#fbbf24; font-weight:900;">MAJOR THRESHOLD</span>
                        <input type="number" class="sheet-input cfl-trait-input" data-key="th_major" value="7" style="width:60px !important; height:36px !important; font-size:17px !important; border-color:#fbbf24 !important;">
                    </div>
                    <div style="text-align:center; background:rgba(239,68,68,0.22); padding:8px; border-radius:8px; border:1px solid rgba(239,68,68,0.45);">
                        <div style="font-size:11.5px; font-weight:900; color:#f87171;">MAJOR DAMAGE</div>
                        <div style="font-size:10.5px; color:var(--text-muted);">Major to Severe ➔ Mark <strong style="color:#fff;">2 HP</strong></div>
                    </div>
                    <div style="display:flex; flex-direction:column; align-items:center; gap:3px;">
                        <span style="font-size:9.5px; color:#ef4444; font-weight:900;">SEVERE THRESHOLD</span>
                        <input type="number" class="sheet-input cfl-trait-input" data-key="th_severe" value="14" style="width:60px !important; height:36px !important; font-size:17px !important; border-color:#ef4444 !important;">
                    </div>
                    <div style="text-align:center; background:rgba(239,68,68,0.35); padding:8px; border-radius:8px; border:1px solid #ef4444;">
                        <div style="font-size:11.5px; font-weight:900; color:#fecaca;">SEVERE DAMAGE</div>
                        <div style="font-size:10.5px; color:var(--text-muted);">Severe or Higher ➔ Mark <strong style="color:#fff;">3 HP</strong></div>
                    </div>
                </div>
            </div>

            <!-- Hit Points & Stress Slots -->
            <div class="cfl-grid-2">
                <div class="cfl-track-box">
                    <div class="cfl-track-top">
                        <span style="font-size:12.5px; font-weight:900; color:#ef4444;">❤️ HIT POINTS (MARK DAMAGE)</span>
                        <div style="display:flex; align-items:center; gap:5px;">
                            <span style="font-size:10px; color:var(--text-muted); font-weight:700;">MAX SLOTS:</span>
                            <input type="number" class="sheet-input" data-key="hp_max" value="6" style="width:46px; padding:3px 6px; text-align:center; background:rgba(0,0,0,0.5); border:1px solid var(--border-color); color:#fff; border-radius:6px; font-weight:800;">
                        </div>
                    </div>
                    ${window.buildPipTrackerHtml('hp', 12, 'marked-hp', '', 'Hit Point')}
                </div>

                <div class="cfl-track-box">
                    <div class="cfl-track-top">
                        <span style="font-size:12.5px; font-weight:900; color:#c084fc;">💢 STRESS (MARK STRESS)</span>
                        <div style="display:flex; align-items:center; gap:5px;">
                            <span style="font-size:10px; color:var(--text-muted); font-weight:700;">MAX SLOTS:</span>
                            <input type="number" class="sheet-input" data-key="stress_max" value="6" style="width:46px; padding:3px 6px; text-align:center; background:rgba(0,0,0,0.5); border:1px solid var(--border-color); color:#fff; border-radius:6px; font-weight:800;">
                        </div>
                    </div>
                    ${window.buildPipTrackerHtml('stress', 12, 'marked-stress', '', 'Stress')}
                </div>
            </div>

            <!-- Hope (6 Diamonds) & Weapon Proficiency (6 Circles) -->
            <div class="cfl-grid-2">
                <div class="cfl-track-box" style="background:rgba(251, 191, 36, 0.07) !important; border-color:rgba(251, 191, 36, 0.35) !important;">
                    <div class="cfl-track-top">
                        <div>
                            <div style="font-size:12.5px; font-weight:900; color:#fbbf24;">✨ HOPE (MAX 6)</div>
                            <div style="font-size:10px; color:var(--text-muted);">Spend Hope to Help an Ally, utilize an Experience, or trigger a Hope Feature</div>
                        </div>
                    </div>
                    ${window.buildPipTrackerHtml('hope', 6, 'marked-hope', 'diamond', 'Hope')}
                </div>

                <div class="cfl-track-box" style="background:rgba(16, 185, 129, 0.07) !important; border-color:rgba(16, 185, 129, 0.35) !important;">
                    <div class="cfl-track-top">
                        <div>
                            <div style="font-size:12.5px; font-weight:900; color:#10b981;">⚔️ PROFICIENCY (1 TO 6)</div>
                            <div style="font-size:10px; color:var(--text-muted);">Determines how many weapon damage dice you roll on a hit</div>
                        </div>
                    </div>
                    ${window.buildPipTrackerHtml('proficiency', 6, 'marked-prof', 'round', 'Proficiency')}
                </div>
            </div>
        </div>

        <!-- 4. ACTIVE WEAPONS, EXPERIENCES & GOLD -->
        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title" style="color:#fbbf24;">⚔️ Active Weapons, Experiences & Gold</h3>
            </div>
            <div class="cfl-grid-2">
                <div class="cfl-field">
                    <label>Primary Weapon (Name • Trait • Range • Damage Dice & Feature)</label>
                    <input type="text" class="sheet-input" data-key="weapon_primary" placeholder="e.g. Broadsword • Agility • Melee • d8+2 Physical (Reliable)">
                </div>
                <div class="cfl-field">
                    <label>Secondary Weapon (Name • Trait • Range • Damage Dice & Feature)</label>
                    <input type="text" class="sheet-input" data-key="weapon_secondary" placeholder="e.g. Tower Shield (+3 Armor Score) or Shortsword • d6">
                </div>
            </div>
            <div class="cfl-grid-2">
                <div class="cfl-field">
                    <label>Experiences (Spend 1 Hope before rolling to add +Modifier)</label>
                    <textarea class="sheet-input" data-key="experiences" rows="4" placeholder="• Royal Bodyguard (+2)\n• Navigating the Wilds (+2)\n• Silver Tongue (+2)"></textarea>
                </div>
                <div class="cfl-track-box">
                    <div style="font-size:11.5px; font-weight:900; color:#fde047; text-transform:uppercase;">💰 Gold Stash (Handfuls • Bags • Chest)</div>
                    <div>
                        <span style="font-size:10.5px; color:var(--text-muted); font-weight:700;">🪙 Handfuls of Gold (Mark up to 9):</span>
                        ${window.buildPipTrackerHtml('gold_handfuls', 9, 'marked-hope', 'round', 'Handful of Gold')}
                    </div>
                    <div>
                        <span style="font-size:10.5px; color:var(--text-muted); font-weight:700;">💰 Bags of Gold (Mark up to 9):</span>
                        ${window.buildPipTrackerHtml('gold_bags', 9, 'marked-hope', 'round', 'Bag of Gold')}
                    </div>
                </div>
            </div>
        </div>

        <!-- 5. DOMAIN LOADOUT, SUBCLASS FEATURES & INVENTORY -->
        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title" style="color:#c084fc;">🃏 Domain Loadout (Up to 5 Active Cards), Class Features & Inventory</h3>
            </div>
            <div class="cfl-grid-2">
                <div class="cfl-field">
                    <label>Active Domain Cards & Class / Ancestry Features</label>
                    <textarea class="sheet-input" data-key="features" rows="5" placeholder="• Unstoppable (Class Feature)\n• Blade Domain: Whirlwind\n• Bone Domain: I See It Coming..."></textarea>
                </div>
                <div class="cfl-field">
                    <label>Inventory, Consumables & Domain Vault Cards</label>
                    <textarea class="sheet-input" data-key="inventory" rows="5" placeholder="• Minor Health Potion (Clear 1d4 HP)\n• Minor Stamina Potion (Clear 1d4 Stress)\n• Adventurer's Pack..."></textarea>
                </div>
            </div>
        </div>
    `,

    dnd: `
        <div class="cfl-sheet-card" style="border-top: 3px solid var(--accent-main, #10b981) !important;">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title" style="color:var(--accent-main, #10b981);">🐉 D&D 5e Character Sheet</h3>
            </div>
            <div class="cfl-grid-4">
                <div class="cfl-field"><label>Character Name</label><input type="text" class="sheet-input" data-key="name" placeholder="Name..."></div>
                <div class="cfl-field"><label>Class & Level</label><input type="text" class="sheet-input" data-key="class" placeholder="e.g. Paladin 5"></div>
                <div class="cfl-field"><label>Species / Race</label><input type="text" class="sheet-input" data-key="race" placeholder="e.g. Tiefling"></div>
                <div class="cfl-field"><label>Background & Alignment</label><input type="text" class="sheet-input" data-key="alignment" placeholder="e.g. Noble / Chaotic Good"></div>
            </div>
        </div>

        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title">⚡ Ability Scores & 1d20 Check Rollers</h3>
            </div>
            <div class="cfl-traits-grid">
                <div class="cfl-trait-box"><span class="cfl-trait-name">STRENGTH</span><input type="number" class="sheet-input cfl-trait-input" data-key="str" value="10"><span class="cfl-trait-verbs">Athletics • Melee</span><button type="button" class="cfl-roll-chip" onclick="window.rollDndStat('str', 'Strength')">🎲 Roll d20</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">DEXTERITY</span><input type="number" class="sheet-input cfl-trait-input" data-key="dex" value="10"><span class="cfl-trait-verbs">Acrobatics • Stealth</span><button type="button" class="cfl-roll-chip" onclick="window.rollDndStat('dex', 'Dexterity')">🎲 Roll d20</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">CONSTITUTION</span><input type="number" class="sheet-input cfl-trait-input" data-key="con" value="10"><span class="cfl-trait-verbs">Endurance • Concentration</span><button type="button" class="cfl-roll-chip" onclick="window.rollDndStat('con', 'Constitution')">🎲 Roll d20</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">INTELLIGENCE</span><input type="number" class="sheet-input cfl-trait-input" data-key="int" value="10"><span class="cfl-trait-verbs">Arcana • Investigation</span><button type="button" class="cfl-roll-chip" onclick="window.rollDndStat('int', 'Intelligence')">🎲 Roll d20</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">WISDOM</span><input type="number" class="sheet-input cfl-trait-input" data-key="wis" value="10"><span class="cfl-trait-verbs">Perception • Insight</span><button type="button" class="cfl-roll-chip" onclick="window.rollDndStat('wis', 'Wisdom')">🎲 Roll d20</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">CHARISMA</span><input type="number" class="sheet-input cfl-trait-input" data-key="cha" value="10"><span class="cfl-trait-verbs">Persuasion • Deception</span><button type="button" class="cfl-roll-chip" onclick="window.rollDndStat('cha', 'Charisma')">🎲 Roll d20</button></div>
            </div>
        </div>

        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title">🛡️ Combat Vitals, Death Saves & Spell Slots</h3>
            </div>
            <div class="cfl-grid-4">
                <div class="cfl-field"><label>❤️ Current / Max HP</label><input type="text" class="sheet-input" data-key="hp" value="12/12"></div>
                <div class="cfl-field"><label>🛡️ Armor Class (AC)</label><input type="number" class="sheet-input" data-key="ac" value="15"></div>
                <div class="cfl-field"><label>⚡ Proficiency Bonus</label><input type="text" class="sheet-input" data-key="prof" value="+2"></div>
                <div class="cfl-field"><label>👟 Speed & Initiative</label><input type="text" class="sheet-input" data-key="speed" value="30ft / +2"></div>
            </div>
            <div class="cfl-grid-2">
                <div class="cfl-track-box">
                    <div style="font-size:11.5px; font-weight:900; color:#10b981;">🌟 DEATH SAVING THROWS</div>
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                        <span style="font-size:11px; color:#10b981; font-weight:700;">Successes:</span>
                        ${window.buildPipTrackerHtml('death_success', 3, 'marked-prof', 'round', 'Death Save Success')}
                    </div>
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                        <span style="font-size:11px; color:#ef4444; font-weight:700;">Failures:</span>
                        ${window.buildPipTrackerHtml('death_fail', 3, 'marked-hp', 'round', 'Death Save Failure')}
                    </div>
                </div>
                <div class="cfl-track-box">
                    <div style="font-size:11.5px; font-weight:900; color:#38bdf8;">🔮 EXPENDED SPELL SLOTS & CLASS CHARGES</div>
                    ${window.buildPipTrackerHtml('dnd_spell_slots', 9, 'marked-armor', '', 'Spell Slot')}
                    <div style="font-size:11px; color:#fbbf24; font-weight:700; margin-top:4px;">⚡ Inspiration / Heroic Inspiration:</div>
                    ${window.buildPipTrackerHtml('dnd_inspiration', 3, 'marked-hope', 'diamond', 'Inspiration')}
                </div>
            </div>
        </div>

        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title">⚔️ Attacks, Spellbook, Proficiencies & Equipment</h3>
            </div>
            <div class="cfl-grid-2">
                <div class="cfl-field"><label>Weapons, Attacks & Cantrips</label><textarea class="sheet-input" data-key="attacks" rows="5" placeholder="• Longsword: +5 to hit, 1d8+3 slashing..."></textarea></div>
                <div class="cfl-field"><label>Feats, Spells & Inventory</label><textarea class="sheet-input" data-key="inventory" rows="5" placeholder="• Divine Smite, Lay on Hands\n• Chain Mail, Explorer's Pack, 50 GP..."></textarea></div>
            </div>
        </div>
    `,

    coc: `
        <div class="cfl-sheet-card" style="border-top: 3px solid #a855f7 !important;">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title" style="color:#c084fc;">🐙 1920s Investigator Dossier (Call of Cthulhu 7e)</h3>
            </div>
            <div class="cfl-grid-3">
                <div class="cfl-field"><label>Investigator Name</label><input type="text" class="sheet-input" data-key="name" placeholder="Name..."></div>
                <div class="cfl-field"><label>Occupation</label><input type="text" class="sheet-input" data-key="occupation" placeholder="e.g. Antiquarian / Private Eye"></div>
                <div class="cfl-field"><label>Age & Residence</label><input type="text" class="sheet-input" data-key="age" placeholder="e.g. 38 / Arkham, MA"></div>
            </div>
        </div>

        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title">📊 Characteristics (Click 🎲 to Roll 1d100 vs Regular / Hard / Extreme)</h3>
            </div>
            <div class="cfl-traits-grid">
                <div class="cfl-trait-box"><span class="cfl-trait-name">STR</span><input type="number" class="sheet-input cfl-trait-input" data-key="str" value="50"><button type="button" class="cfl-roll-chip" onclick="window.rollCoCPercentile('str', 'STR')">🎲 Roll d100</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">CON</span><input type="number" class="sheet-input cfl-trait-input" data-key="con" value="50"><button type="button" class="cfl-roll-chip" onclick="window.rollCoCPercentile('con', 'CON')">🎲 Roll d100</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">DEX</span><input type="number" class="sheet-input cfl-trait-input" data-key="dex" value="50"><button type="button" class="cfl-roll-chip" onclick="window.rollCoCPercentile('dex', 'DEX')">🎲 Roll d100</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">INT</span><input type="number" class="sheet-input cfl-trait-input" data-key="int" value="60"><button type="button" class="cfl-roll-chip" onclick="window.rollCoCPercentile('int', 'INT')">🎲 Roll d100</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">POW</span><input type="number" class="sheet-input cfl-trait-input" data-key="pow" value="60"><button type="button" class="cfl-roll-chip" onclick="window.rollCoCPercentile('pow', 'POW')">🎲 Roll d100</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">APP</span><input type="number" class="sheet-input cfl-trait-input" data-key="app" value="50"><button type="button" class="cfl-roll-chip" onclick="window.rollCoCPercentile('app', 'APP')">🎲 Roll d100</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">SIZ</span><input type="number" class="sheet-input cfl-trait-input" data-key="siz" value="55"><button type="button" class="cfl-roll-chip" onclick="window.rollCoCPercentile('siz', 'SIZ')">🎲 Roll d100</button></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">EDU</span><input type="number" class="sheet-input cfl-trait-input" data-key="edu" value="70"><button type="button" class="cfl-roll-chip" onclick="window.rollCoCPercentile('edu', 'EDU')">🎲 Roll d100</button></div>
            </div>
        </div>

        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title">🧠 Sanity, Hit Points & Luck</h3>
            </div>
            <div class="cfl-grid-3">
                <div class="cfl-field"><label>🧠 Sanity (Current / Start)</label><input type="text" class="sheet-input" data-key="san" value="60/60"></div>
                <div class="cfl-field"><label>❤️ Hit Points</label><input type="text" class="sheet-input" data-key="hp" value="11/11"></div>
                <div class="cfl-field"><label>🍀 Luck Score</label><input type="number" class="sheet-input" data-key="luck" value="55"></div>
            </div>
        </div>

        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title">🔍 Investigator Skills, Phobias & Gear</h3>
            </div>
            <div class="cfl-grid-2">
                <div class="cfl-field"><label>Investigator Skills (Spot Hidden, Library Use, Occult...)</label><textarea class="sheet-input" data-key="skills" rows="5"></textarea></div>
                <div class="cfl-field"><label>Weapons, Mythos Tomes & Backstory</label><textarea class="sheet-input" data-key="inventory" rows="5"></textarea></div>
            </div>
        </div>
    `,

    cyberpunk: `
        <div class="cfl-sheet-card" style="border-top: 3px solid #f43f5e !important;">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title" style="color:#f43f5e;">🦾 Edgerunner Dossier (Cyberpunk RED)</h3>
            </div>
            <div class="cfl-grid-3">
                <div class="cfl-field"><label>Handle</label><input type="text" class="sheet-input" data-key="name" placeholder="Handle..."></div>
                <div class="cfl-field"><label>Role & Role Ability Rank</label><input type="text" class="sheet-input" data-key="role" placeholder="e.g. Solo (Combat Awareness 4)"></div>
                <div class="cfl-field"><label>Humanity & Empathy</label><input type="text" class="sheet-input" data-key="humanity" value="44 / EMP 4"></div>
            </div>
        </div>

        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title">⚡ Edgerunner STATS</h3>
            </div>
            <div class="cfl-traits-grid">
                <div class="cfl-trait-box"><span class="cfl-trait-name">INT</span><input type="number" class="sheet-input cfl-trait-input" data-key="int" value="6"></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">REF</span><input type="number" class="sheet-input cfl-trait-input" data-key="ref" value="7"></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">DEX</span><input type="number" class="sheet-input cfl-trait-input" data-key="dex" value="7"></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">TECH</span><input type="number" class="sheet-input cfl-trait-input" data-key="tech" value="5"></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">COOL</span><input type="number" class="sheet-input cfl-trait-input" data-key="cool" value="6"></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">WILL</span><input type="number" class="sheet-input cfl-trait-input" data-key="will" value="6"></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">LUCK</span><input type="number" class="sheet-input cfl-trait-input" data-key="luck" value="6"></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">MOVE</span><input type="number" class="sheet-input cfl-trait-input" data-key="move" value="6"></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">BODY</span><input type="number" class="sheet-input cfl-trait-input" data-key="body" value="7"></div>
                <div class="cfl-trait-box"><span class="cfl-trait-name">EMP</span><input type="number" class="sheet-input cfl-trait-input" data-key="emp" value="5"></div>
            </div>
        </div>

        <div class="cfl-sheet-card">
            <div class="cfl-sheet-header">
                <h3 class="cfl-sheet-title">🩸 Hit Points, Armor SP & Cyberware</h3>
            </div>
            <div class="cfl-grid-3">
                <div class="cfl-field"><label>❤️ Hit Points (Current / Max)</label><input type="text" class="sheet-input" data-key="hp" value="40/40"></div>
                <div class="cfl-field"><label>🪖 Head Armor SP</label><input type="number" class="sheet-input" data-key="sp_head" value="11"></div>
                <div class="cfl-field"><label>🦺 Body Armor SP</label><input type="number" class="sheet-input" data-key="sp_body" value="11"></div>
            </div>
            <div class="cfl-grid-2">
                <div class="cfl-field"><label>Cyberware & Borgware</label><textarea class="sheet-input" data-key="cyberware" rows="4"></textarea></div>
                <div class="cfl-field"><label>Weapons, Programs & Eurodollars</label><textarea class="sheet-input" data-key="inventory" rows="4"></textarea></div>
            </div>
        </div>
    `
};

window.RPG_TEMPLATES.dnd5e = window.RPG_TEMPLATES.dnd;
window.RPG_TEMPLATES.coc7e = window.RPG_TEMPLATES.coc;
window.RPG_TEMPLATES.cyberpunk_red = window.RPG_TEMPLATES.cyberpunk;

// ==========================================
// 3. SYSTEM ROLL HELPERS
// ==========================================
window.rollDualityTrait = function(traitKey, traitLabel) {
    const inp = document.querySelector(`#dynamic-sheet-container input.sheet-input[data-key="${traitKey}"]`);
    const mod = parseInt(inp?.value, 10) || 0;
    window.rollDualityDice(mod, traitLabel);
};

window.rollDualityDice = function(mod = 0, label = 'Duality Roll') {
    const hopeDie = Math.floor(Math.random() * 12) + 1;
    const fearDie = Math.floor(Math.random() * 12) + 1;
    const isCrit = hopeDie === fearDie;
    const withHope = hopeDie > fearDie;
    const total = hopeDie + fearDie + (parseInt(mod, 10) || 0);
    const modStr = mod !== 0 ? (mod > 0 ? ` + ${mod}` : ` - ${Math.abs(mod)}`) : '';

    const outcomeText = isCrit
        ? '🌟 CRITICAL SUCCESS! (Gain 1 Hope & Clear 1 Stress!)'
        : (withHope ? '✨ WITH HOPE! (Gain 1 Hope)' : '💀 WITH FEAR! (GM Gains 1 Fear)');
    const badgeColor = isCrit ? '#10b981' : (withHope ? '#fbbf24' : '#a855f7');

    if (window.animateDiceRoll2D) {
        window.animateDiceRoll2D([hopeDie, fearDie], ['d12', 'd12'], ['hope-die', 'fear-die']);
    }
    if (isCrit && window.triggerFireworks) window.triggerFireworks();

    const username = document.querySelector('#dynamic-sheet-container input[data-key="name"]')?.value ||
                     document.getElementById('display-username')?.textContent || 'Player';
    const chatHtml = `
        <div style="background:rgba(0,0,0,0.45); border:1px solid var(--border-color); border-left:4px solid ${badgeColor}; padding:8px 12px; border-radius:8px; margin-top:4px;">
            <div style="font-size:11px; color:var(--text-muted); font-weight:700; text-transform:uppercase;">🗡️ ${label} (2d12${modStr})</div>
            <div style="font-size:13px; margin-top:4px;">
                <span style="color:#fbbf24; font-weight:bold;">Hope [${hopeDie}]</span> +
                <span style="color:#c084fc; font-weight:bold;">Fear [${fearDie}]</span>${modStr} =
                <strong style="font-size:17px; color:#fff;">${total}</strong>
            </div>
            <div style="font-size:12px; font-weight:800; color:${badgeColor}; margin-top:2px;">${outcomeText}</div>
        </div>
    `;

    if (window.addChatLine) window.addChatLine(username, chatHtml, 'dice', window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar);
    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({
            action: 'dice_roll',
            userId: window.myId,
            results: [hopeDie, fearDie],
            type: ['d12', 'd12'],
            customClasses: ['hope-die', 'fear-die']
        }));
        window.socket.send(JSON.stringify({
            action: 'dice_chat_message',
            userId: window.myId,
            username,
            text: chatHtml,
            avatar: window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar
        }));
    }
};

window.rollDndStat = function(statKey, statLabel) {
    const inp = document.querySelector(`#dynamic-sheet-container input.sheet-input[data-key="${statKey}"]`);
    const score = parseInt(inp?.value, 10) || 10;
    const mod = Math.floor((score - 10) / 2);
    const nat = Math.floor(Math.random() * 20) + 1;
    const total = nat + mod;
    const modStr = mod >= 0 ? `+${mod}` : `${mod}`;

    if (window.animateDiceRoll2D) window.animateDiceRoll2D([nat], 'd20');
    if (nat === 20 && window.triggerFireworks) window.triggerFireworks();

    const username = document.querySelector('#dynamic-sheet-container input[data-key="name"]')?.value ||
                     document.getElementById('display-username')?.textContent || 'Player';
    const chatHtml = `🎲 **${statLabel} Check (1d20${modStr}):** Rolled [${nat}] ${modStr} = **${total}** ${nat === 20 ? '💥 **NAT 20!**' : (nat === 1 ? '💀 **NAT 1!**' : '')}`;

    if (window.addChatLine) window.addChatLine(username, chatHtml, 'dice', window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar);
    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({ action: 'dice_roll', userId: window.myId, results: [nat], type: 'd20' }));
        window.socket.send(JSON.stringify({ action: 'dice_chat_message', userId: window.myId, username, text: chatHtml, avatar: window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar }));
    }
};

window.rollCoCPercentile = function(statKey, statLabel) {
    const inp = document.querySelector(`#dynamic-sheet-container input.sheet-input[data-key="${statKey}"]`);
    const target = parseInt(inp?.value, 10) || 50;
    const roll = Math.floor(Math.random() * 100) + 1;

    let tier = '❌ Failure';
    let color = '#ef4444';
    if (roll === 1) { tier = '🌟 Critical Success (01)!'; color = '#fbbf24'; }
    else if (roll <= Math.floor(target / 5)) { tier = '⚡ Extreme Success!'; color = '#10b981'; }
    else if (roll <= Math.floor(target / 2)) { tier = '✨ Hard Success!'; color = '#38bdf8'; }
    else if (roll <= target) { tier = '✓ Regular Success'; color = '#a7f3d0'; }
    else if (roll >= 96) { tier = '💀 Fumble!'; color = '#f43f5e'; }

    if (window.animateDiceRoll2D) window.animateDiceRoll2D([roll], 'd100');

    const username = document.querySelector('#dynamic-sheet-container input[data-key="name"]')?.value ||
                     document.getElementById('display-username')?.textContent || 'Investigator';
    const chatHtml = `🐙 **${statLabel} (${target}%):** Rolled **[${roll}]** — <span style="color:${color}; font-weight:bold;">${tier}</span>`;

    if (window.addChatLine) window.addChatLine(username, chatHtml, 'dice', window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar);
    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({ action: 'dice_roll', userId: window.myId, results: [roll], type: 'd100' }));
        window.socket.send(JSON.stringify({ action: 'dice_chat_message', userId: window.myId, username, text: chatHtml, avatar: window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar }));
    }
};

// ==========================================
// 4. SHEET PERSISTENCE, SYNC & CUSTOM GLASS DROPDOWN MENU
// ==========================================
window.saveCharacterSheet = function(systemKey) {
    const sys = window.normalizeSystemKey(systemKey || window.currentRpgSystem);
    const container = document.getElementById('dynamic-sheet-container');
    if (!container) return;

    const data = {};
    container.querySelectorAll('.sheet-input').forEach(inp => {
        const key = inp.getAttribute('data-key');
        if (key) data[key] = inp.type === 'checkbox' ? inp.checked : inp.value;
    });

    localStorage.setItem(`conflict_sheet_${sys}`, JSON.stringify(data));

    const portrait = document.getElementById('char-portrait-img')?.src || localStorage.getItem('appCharPortrait') || window.defaultAvatar;
    const username = document.getElementById('display-username')?.textContent || localStorage.getItem('appUsername') || 'Player';

    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({
            action: 'sheet_update',
            userId: window.myId,
            username,
            system: sys,
            charName: data.name || username,
            data,
            portrait,
            ts: Date.now()
        }));
    }
};

window.loadCharacterSheet = function(systemKey) {
    const sys = window.normalizeSystemKey(systemKey || window.currentRpgSystem);
    const container = document.getElementById('dynamic-sheet-container');
    if (!container) return;

    const saved = JSON.parse(localStorage.getItem(`conflict_sheet_${sys}`) || '{}');
    container.querySelectorAll('.sheet-input').forEach(inp => {
        const key = inp.getAttribute('data-key');
        if (key && saved[key] !== undefined) {
            if (inp.type === 'checkbox') inp.checked = !!saved[key];
            else inp.value = saved[key];
        }
        inp.addEventListener('input', () => window.saveCharacterSheet(sys));
        inp.addEventListener('change', () => window.saveCharacterSheet(sys));
    });

    const savedPortrait = localStorage.getItem('appCharPortrait');
    const portraitImg = document.getElementById('char-portrait-img');
    if (savedPortrait && portraitImg) portraitImg.src = savedPortrait;

    window.wireInteractiveSheetPips(container, false);
};

// Mounts a sleek Custom Glassmorphic Dropdown Menu above the sheet
window.ensureCustomSystemDropdown = function() {
    const container = document.getElementById('dynamic-sheet-container');
    if (!container || !container.parentNode) return;

    // Remove older pill switcher if present
    document.getElementById('cfl-visual-sys-switcher')?.remove();

    const curMeta = window.RPG_SYSTEM_META[window.currentRpgSystem] || window.RPG_SYSTEM_META.daggerheart;

    let bar = document.getElementById('cfl-custom-dropdown-bar');
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'cfl-custom-dropdown-bar';
        bar.className = 'cfl-custom-dropdown-bar';

        const optionsHtml = Object.values(window.RPG_SYSTEM_META).map(m => `
            <button type="button" class="cfl-dropdown-option" data-sys="${m.key}">
                <span class="cfl-dropdown-opt-icon">${m.icon}</span>
                <div class="cfl-dropdown-opt-body">
                    <div class="cfl-dropdown-opt-title">
                        <span>${m.name}</span>
                        <span class="cfl-dropdown-badge" style="color:${m.accent}; border:1px solid ${m.accent}55;">${m.badge}</span>
                    </div>
                    <div class="cfl-dropdown-opt-desc">${m.desc}</div>
                </div>
            </button>
        `).join('');

        bar.innerHTML = `
            <div class="cfl-dropdown-label-group">
                <span class="cfl-dropdown-eyebrow">📜 Active Ruleset & Character Sheet</span>
                <span class="cfl-dropdown-sub" id="cfl-dropdown-active-desc">${curMeta.desc}</span>
            </div>
            <div class="cfl-dropdown-wrapper" id="cfl-sys-dropdown-wrap">
                <button type="button" class="cfl-dropdown-trigger" id="cfl-sys-dropdown-btn">
                    <div class="cfl-dropdown-trigger-left">
                        <span id="cfl-dropdown-active-icon" style="font-size:17px;">${curMeta.icon}</span>
                        <span id="cfl-dropdown-active-name">${curMeta.name}</span>
                        <span class="cfl-dropdown-badge" id="cfl-dropdown-active-badge" style="color:${curMeta.accent};">${curMeta.badge}</span>
                    </div>
                    <span class="cfl-dropdown-chevron">▼</span>
                </button>
                <div class="cfl-dropdown-menu" id="cfl-sys-dropdown-menu">
                    ${optionsHtml}
                </div>
            </div>
        `;
        container.parentNode.insertBefore(bar, container);

        const wrap = document.getElementById('cfl-sys-dropdown-wrap');
        const triggerBtn = document.getElementById('cfl-sys-dropdown-btn');

        triggerBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            wrap?.classList.toggle('open');
        });

        bar.querySelectorAll('.cfl-dropdown-option').forEach(optBtn => {
            optBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const targetSys = optBtn.getAttribute('data-sys');
                wrap?.classList.remove('open');
                window.applyCampaignSystem(targetSys, !!window.isDM);
            });
        });

        document.addEventListener('click', (e) => {
            if (wrap && !wrap.contains(e.target)) {
                wrap.classList.remove('open');
            }
        });
    }

    // Update active state visuals on the dropdown trigger & options
    const iconEl = document.getElementById('cfl-dropdown-active-icon');
    const nameEl = document.getElementById('cfl-dropdown-active-name');
    const badgeEl = document.getElementById('cfl-dropdown-active-badge');
    const descEl = document.getElementById('cfl-dropdown-active-desc');

    if (iconEl) iconEl.textContent = curMeta.icon;
    if (nameEl) nameEl.textContent = curMeta.name;
    if (badgeEl) {
        badgeEl.textContent = curMeta.badge;
        badgeEl.style.color = curMeta.accent;
    }
    if (descEl) descEl.textContent = curMeta.desc;

    bar.querySelectorAll('.cfl-dropdown-option').forEach(optBtn => {
        optBtn.classList.toggle('selected', optBtn.getAttribute('data-sys') === window.currentRpgSystem);
    });
};

window.applyCampaignSystem = function(systemKey, broadcast = true) {
    const sys = window.normalizeSystemKey(systemKey);
    window.currentRpgSystem = sys;
    localStorage.setItem('conflict_active_rpg_sys', sys);

    const select = document.getElementById('rpg-system-select');
    if (select) {
        select.disabled = false;
        const matchingOpt = Array.from(select.options).find(opt => window.normalizeSystemKey(opt.value || opt.textContent) === sys);
        if (matchingOpt && select.value !== matchingOpt.value) {
            select.value = matchingOpt.value;
        }
    }

    window.ensureCustomSystemDropdown();

    const container = document.getElementById('dynamic-sheet-container');
    if (container) {
        container.innerHTML = window.RPG_TEMPLATES[sys] || window.RPG_TEMPLATES.daggerheart;
        window.loadCharacterSheet(sys);
    }

    if (broadcast && window.isDM && window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({ action: 'set_campaign_system', system: sys }));
    }
};

// ==========================================
// 5. 2D PHYSICS DICE TRAY & CUSTOM FORMULA PARSER
// ==========================================
window.animateDiceRoll2D = function(results, type = 'd20', customClasses = []) {
    const tray = document.getElementById('dice-tray');
    if (!tray || !Array.isArray(results)) return;
    tray.innerHTML = '';

    results.forEach((val, i) => {
        const dieType = Array.isArray(type) ? (type[i] || 'd20') : type;
        const sides = parseInt(String(dieType).replace(/\D/g, ''), 10) || 20;
        const extraCls = Array.isArray(customClasses) ? (customClasses[i] || '') : '';

        const die = document.createElement('div');
        die.className = `die-3d rolling ${extraCls}`;
        die.style.cssText = `
            width: 54px; height: 54px; border-radius: ${sides === 12 ? '14px' : (sides === 6 ? '8px' : '50%')};
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            font-weight: 900; font-size: 18px; position: relative;
            background: ${extraCls === 'hope-die' ? 'linear-gradient(135deg, #fbbf24, #d97706)' : (extraCls === 'fear-die' ? 'linear-gradient(135deg, #7e22ce, #3b0764)' : 'rgba(15,23,42,0.92)')};
            color: ${extraCls === 'hope-die' ? '#000' : '#fff'};
            border: 2px solid ${val === sides ? '#fbbf24' : (val === 1 ? '#ef4444' : 'var(--accent-main)')};
            box-shadow: 0 8px 24px rgba(0,0,0,0.65);
        `;
        die.innerHTML = `
            <span style="font-size:9px; opacity:0.75; text-transform:uppercase;">${extraCls === 'hope-die' ? 'HOPE' : (extraCls === 'fear-die' ? 'FEAR' : dieType)}</span>
            <span>${val}</span>
        `;
        tray.appendChild(die);
        setTimeout(() => die.classList.remove('rolling'), 550);
    });
};

window.triggerFireworks = function() {
    if (window.playUiSound) window.playUiSound('crit');
};

// ==========================================
// 6. INITIATIVE TRACKER & DM NPC / PARTY MANAGER
// ==========================================
window.addInitiativeEntry = function(name, roll, avatar) {
    window.initiativeList.push({
        name: name || 'Combatant',
        roll: parseInt(roll, 10) || 0,
        avatar: avatar || window.defaultAvatar
    });
    window.initiativeList.sort((a, b) => b.roll - a.roll);
    window.renderInitiativeList();
};

window.renderInitiativeList = function() {
    const listEl = document.getElementById('initiative-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    window.initiativeList.forEach((item, idx) => {
        const isTurn = idx === window.initiativeTurn;
        const row = document.createElement('div');
        row.style.cssText = `display:flex; justify-content:space-between; align-items:center; padding:6px 10px; border-radius:6px; background:${isTurn ? 'rgba(16,185,129,0.22)' : 'rgba(0,0,0,0.35)'}; border:1px solid ${isTurn ? 'var(--accent-main)' : 'var(--border-color)'};`;
        row.innerHTML = `
            <div style="display:flex; align-items:center; gap:8px;">
                <img src="${item.avatar || window.defaultAvatar}" style="width:24px; height:24px; border-radius:50%; object-fit:cover;">
                <span style="font-size:12px; font-weight:${isTurn ? '800' : '600'}; color:${isTurn ? 'var(--accent-main)' : 'var(--text-main)'};">${isTurn ? '▶ ' : ''}${item.name}</span>
            </div>
            <span style="font-weight:900; font-size:13px; color:#fbbf24;">${item.roll}</span>
        `;
        listEl.appendChild(row);
    });
};

window.renderPartyList = function() {
    const grid = document.getElementById('party-list-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const entries = Object.entries(window.partySheets || {});
    if (entries.length === 0) {
        grid.innerHTML = `<div style="color:var(--text-muted); font-size:12px;">No party sheets received yet.</div>`;
        return;
    }

    entries.forEach(([uid, info]) => {
        const card = document.createElement('div');
        card.className = 'panel glass-panel';
        card.style.cssText = 'padding:12px; display:flex; align-items:center; gap:10px; cursor:pointer;';
        card.innerHTML = `
            <img src="${info.portrait || window.defaultAvatar}" style="width:46px; height:46px; border-radius:50%; object-fit:cover; border:2px solid var(--accent-main);">
            <div>
                <div style="font-weight:800; font-size:14px;">${info.charName || info.username}</div>
                <div style="font-size:11px; color:var(--text-muted);">${(info.system || 'daggerheart').toUpperCase()} • ${info.username}</div>
            </div>
        `;
        card.onclick = () => window.renderRemoteSheet(uid);
        grid.appendChild(card);
    });
};

window.renderRemoteSheet = function(uid) {
    const info = window.partySheets?.[uid];
    if (!info) return;
    window.viewingRemoteUid = uid;

    const modal = document.getElementById('remote-sheet-modal');
    const title = document.getElementById('remote-sheet-title');
    const content = document.getElementById('remote-sheet-content');
    if (!modal || !content) return;

    const sys = window.normalizeSystemKey(info.system);
    if (title) title.textContent = `📜 ${info.charName || info.username}'s Sheet (${sys.toUpperCase()})`;
    content.innerHTML = window.RPG_TEMPLATES[sys] || window.RPG_TEMPLATES.daggerheart;

    content.querySelectorAll('.sheet-input').forEach(inp => {
        const k = inp.getAttribute('data-key');
        if (k && info.data && info.data[k] !== undefined) {
            if (inp.type === 'checkbox') inp.checked = !!info.data[k];
            else inp.value = info.data[k];
        }
        inp.disabled = true;
    });

    window.wireInteractiveSheetPips(content, true);
    modal.style.display = 'block';
};

window.renderNpcRoster = function() {
    const grid = document.getElementById('npc-list-grid');
    if (!grid) return;
    grid.innerHTML = '';

    window.npcRoster.forEach((npc) => {
        const card = document.createElement('div');
        card.className = 'panel glass-panel';
        card.style.cssText = 'padding:14px; display:flex; flex-direction:column; gap:8px;';
        card.innerHTML = `
            <div style="display:flex; gap:10px; align-items:center;">
                <img src="${npc.portrait || window.defaultAvatar}" style="width:48px; height:48px; border-radius:50%; object-fit:cover; border:2px solid var(--accent-alert); cursor:pointer;" onclick="window.uploadNpcPortrait('${npc.id}')" title="Click to change portrait">
                <input type="text" class="kokonut-input npc-input" data-id="${npc.id}" data-field="name" value="${npc.name || ''}" placeholder="NPC / Adversary Name..." style="font-weight:bold; flex:1;">
                <button type="button" class="outline-btn kokonut-btn" style="padding:4px 8px; color:var(--accent-alert);" onclick="window.deleteNpc('${npc.id}')">✕</button>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
                <div><label style="font-size:10px;">❤️ HP / Stress</label><input type="text" class="kokonut-input npc-input" data-id="${npc.id}" data-field="hp" value="${npc.hp || '6 HP / 3 Stress'}"></div>
                <div><label style="font-size:10px;">🛡️ Difficulty / Thresholds</label><input type="text" class="kokonut-input npc-input" data-id="${npc.id}" data-field="ac" value="${npc.ac || 'Diff 13 (7/14)'}"></div>
            </div>
            <textarea class="kokonut-input npc-input" data-id="${npc.id}" data-field="notes" rows="3" placeholder="Moves, Fear Features, Attack Dice...">${npc.notes || ''}</textarea>
            <button type="button" class="primary-btn glow-btn kokonut-btn" onclick="window.spawnNpc('${npc.id}')">🗺️ Spawn on VTT</button>
        `;
        grid.appendChild(card);
    });

    grid.querySelectorAll('.npc-input').forEach(inp => {
        inp.addEventListener('input', (e) => {
            const id = e.target.getAttribute('data-id');
            const field = e.target.getAttribute('data-field');
            const target = window.npcRoster.find(n => n.id === id);
            if (target && field) {
                target[field] = e.target.value;
                localStorage.setItem('conflict_npcs', JSON.stringify(window.npcRoster));
            }
        });
    });

    if (window.upgradeNpcCardsWithMultiSpawner) window.upgradeNpcCardsWithMultiSpawner();
};

window.deleteNpc = function(id) {
    window.npcRoster = window.npcRoster.filter(n => n.id !== id);
    localStorage.setItem('conflict_npcs', JSON.stringify(window.npcRoster));
    window.renderNpcRoster();
};

window.uploadNpcPortrait = function(id) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const res = window.compressImageFile ? await window.compressImageFile(file, 220, 'image/webp', 0.82) : null;
        const npc = window.npcRoster.find(n => n.id === id);
        if (npc && res?.dataUrl) {
            npc.portrait = res.dataUrl;
            localStorage.setItem('conflict_npcs', JSON.stringify(window.npcRoster));
            window.renderNpcRoster();
        }
    };
    inp.click();
};

// ==========================================
// 7. DOM INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const savedSys = window.normalizeSystemKey(localStorage.getItem('conflict_active_rpg_sys') || 'daggerheart');
    window.applyCampaignSystem(savedSys, false);
    window.renderNpcRoster();

    document.querySelector('[data-tab="sheet"]')?.addEventListener('click', () => {
        setTimeout(() => {
            window.ensureCustomSystemDropdown();
            const container = document.getElementById('dynamic-sheet-container');
            if (container && container.children.length === 0) {
                window.applyCampaignSystem(window.currentRpgSystem, false);
            }
        }, 50);
    });

    // Inject GM Fear Pool Tracker inside the DM / Party Inspector View
    const addNpcBtn = document.getElementById('add-npc-btn');
    if (addNpcBtn && !document.getElementById('gm-fear-pool-bar')) {
        const gmFearBar = document.createElement('div');
        gmFearBar.id = 'gm-fear-pool-bar';
        gmFearBar.className = 'cfl-track-box';
        gmFearBar.style.cssText = 'margin-bottom:14px; background:rgba(168,85,247,0.1) !important; border:1px solid rgba(168,85,247,0.4) !important;';
        gmFearBar.innerHTML = `
            <div class="cfl-track-top">
                <div>
                    <div style="font-size:12.5px; font-weight:900; color:#c084fc;">💀 GM FEAR POOL (DAGGERHEART GM RESOURCE)</div>
                    <div style="font-size:10px; color:var(--text-muted);">Gain 1 Fear whenever a player rolls With Fear. Spend Fear to trigger Adversary & Environment moves!</div>
                </div>
            </div>
            ${window.buildPipTrackerHtml('gm_fear_pool', 12, 'marked-stress', 'diamond', 'GM Fear')}
        `;
        addNpcBtn.parentElement?.insertBefore(gmFearBar, addNpcBtn);
        const savedFear = parseInt(localStorage.getItem('conflict_gm_fear') || '0', 10);
        const fearInp = gmFearBar.querySelector('input[data-key="gm_fear_pool"]');
        if (fearInp) fearInp.value = String(savedFear);
        window.wireInteractiveSheetPips(gmFearBar, false);
        gmFearBar.addEventListener('click', () => {
            if (fearInp) localStorage.setItem('conflict_gm_fear', fearInp.value);
        });
    }

    document.getElementById('upload-portrait-btn')?.addEventListener('click', () => {
        document.getElementById('portrait-upload-input')?.click();
    });
    document.getElementById('portrait-upload-input')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const res = window.compressImageFile ? await window.compressImageFile(file, 260, 'image/webp', 0.85) : null;
        if (res?.dataUrl) {
            const img = document.getElementById('char-portrait-img');
            if (img) img.src = res.dataUrl;
            localStorage.setItem('appCharPortrait', res.dataUrl);
            window.saveCharacterSheet();
        }
    });

    document.getElementById('spawn-my-char-btn')?.addEventListener('click', () => {
        const name = document.querySelector('#dynamic-sheet-container input[data-key="name"]')?.value ||
                     document.getElementById('display-username')?.textContent || 'Hero';
        const src = document.getElementById('char-portrait-img')?.src || localStorage.getItem('appCharPortrait') || window.defaultAvatar;
        document.querySelector('[data-tab="rpg"]')?.click();
        setTimeout(() => {
            if (window.initCanvas) window.initCanvas();
            if (window.placeTokenOnMap) {
                window.placeTokenOnMap({
                    id: `${window.myId}-hero`,
                    name,
                    src,
                    type: 'token',
                    category: 'token',
                    isHero: true,
                    hasLight: true,
                    lightMult: 2.8,
                    ownerId: window.myId,
                    w: 65,
                    h: 65,
                    z: 12
                }, true);
            }
        }, 80);
    });

    document.querySelectorAll('.dice-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const sides = parseInt(btn.getAttribute('data-sides'), 10) || 20;
            const qty = Math.max(1, Math.min(20, parseInt(document.getElementById('dice-qty')?.value, 10) || 1));
            const results = [];
            for (let i = 0; i < qty; i++) results.push(Math.floor(Math.random() * sides) + 1);
            const sum = results.reduce((a, b) => a + b, 0);

            window.animateDiceRoll2D(results, `d${sides}`);
            if (results.includes(sides)) window.triggerFireworks();

            const username = document.getElementById('display-username')?.textContent || 'Player';
            const text = `🎲 Rolled **${qty}d${sides}**: [${results.join(', ')}] = **${sum}**`;
            if (window.addChatLine) window.addChatLine(username, text, 'dice', window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar);
            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                window.socket.send(JSON.stringify({ action: 'dice_roll', userId: window.myId, results, type: `d${sides}` }));
                window.socket.send(JSON.stringify({ action: 'dice_chat_message', userId: window.myId, username, text, avatar: window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar }));
            }
        });
    });

    document.getElementById('duality-roll-btn')?.addEventListener('click', () => {
        window.rollDualityDice(0, 'Duality Roll');
    });

    document.getElementById('roll-formula-btn')?.addEventListener('click', () => {
        const raw = document.getElementById('dice-formula-input')?.value || '1d20';
        const match = raw.trim().toLowerCase().match(/^(\d*)d(\d+)([+-]\d+)?$/);
        const qty = match ? (parseInt(match[1], 10) || 1) : 1;
        const sides = match ? (parseInt(match[2], 10) || 20) : 20;
        const mod = (match && match[3]) ? parseInt(match[3], 10) : 0;

        const results = [];
        for (let i = 0; i < qty; i++) results.push(Math.floor(Math.random() * sides) + 1);
        const total = results.reduce((a, b) => a + b, 0) + mod;
        const modStr = mod !== 0 ? (mod > 0 ? `+${mod}` : `${mod}`) : '';

        window.animateDiceRoll2D(results, `d${sides}`);
        const username = document.getElementById('display-username')?.textContent || 'Player';
        const text = `🎲 Rolled **${qty}d${sides}${modStr}**: [${results.join(', ')}]${modStr} = **${total}**`;
        if (window.addChatLine) window.addChatLine(username, text, 'dice', window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar);
        if (window.socket && window.socket.readyState === WebSocket.OPEN) {
            window.socket.send(JSON.stringify({ action: 'dice_roll', userId: window.myId, results, type: `d${sides}` }));
            window.socket.send(JSON.stringify({ action: 'dice_chat_message', userId: window.myId, username, text, avatar: window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar }));
        }
    });

    document.getElementById('roll-init-btn')?.addEventListener('click', () => {
        const roll = Math.floor(Math.random() * 20) + 1;
        const name = document.querySelector('#dynamic-sheet-container input[data-key="name"]')?.value ||
                     document.getElementById('display-username')?.textContent || 'Player';
        const avatar = window.getMySyncAvatar ? window.getMySyncAvatar() : window.defaultAvatar;
        window.addInitiativeEntry(name, roll, avatar);
        if (window.socket && window.socket.readyState === WebSocket.OPEN) {
            window.socket.send(JSON.stringify({ action: 'add_initiative', name, roll, avatar }));
        }
    });

    document.getElementById('init-next-btn')?.addEventListener('click', () => {
        if (window.initiativeList.length === 0) return;
        window.initiativeTurn = (window.initiativeTurn + 1) % window.initiativeList.length;
        window.renderInitiativeList();
        if (window.socket && window.socket.readyState === WebSocket.OPEN) {
            window.socket.send(JSON.stringify({ action: 'sync_initiative', list: window.initiativeList, turn: window.initiativeTurn }));
        }
    });

    document.getElementById('init-clear-btn')?.addEventListener('click', () => {
        window.initiativeList = [];
        window.initiativeTurn = 0;
        window.renderInitiativeList();
        if (window.socket && window.socket.readyState === WebSocket.OPEN) {
            window.socket.send(JSON.stringify({ action: 'sync_initiative', list: [], turn: 0 }));
        }
    });

    document.getElementById('view-party-btn')?.addEventListener('click', (e) => {
        window.viewingParty = !window.viewingParty;
        const mySheet = document.getElementById('my-sheet-wrapper');
        const partyView = document.getElementById('party-inspector-wrapper');
        if (window.viewingParty) {
            if (mySheet) mySheet.style.display = 'none';
            if (partyView) partyView.style.display = 'block';
            e.target.textContent = '🧙‍♂️ View My Sheet';
            if (window.socket && window.socket.readyState === WebSocket.OPEN) {
                window.socket.send(JSON.stringify({ action: 'request_sheets' }));
            }
            window.renderPartyList();
        } else {
            if (mySheet) mySheet.style.display = 'flex';
            if (partyView) partyView.style.display = 'none';
            e.target.textContent = '👁️ Inspect Party Sheets';
        }
    });

    document.getElementById('add-npc-btn')?.addEventListener('click', () => {
        window.npcRoster.push({
            id: 'npc-' + Date.now(),
            name: 'New Adversary',
            hp: '6 HP / 3 Stress',
            ac: 'Diff 13 (7/14)',
            notes: '',
            portrait: window.defaultAvatar
        });
        localStorage.setItem('conflict_npcs', JSON.stringify(window.npcRoster));
        window.renderNpcRoster();
    });
});