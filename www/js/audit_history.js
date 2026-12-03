// ==========================================
// CENTRALIZED AUDIT & CHANGE HISTORY SERVICE (www/js/audit_history.js)
// Implements RF-09 & RNF-06 (ADR-002: Centralized Audit Log)
// Tracks Creation, Edition, Deletion & Querying (Who, When, What Changed)
// ==========================================
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        const api = factory();
        root.AuditHistoryService = api.AuditHistoryService;
        root.auditLog = api.defaultInstance;
        api.mountBrowserAuditIntegration(root);
    }
})(typeof window !== 'undefined' ? window : globalThis, function () {

    const VALID_ACTIONS = new Set(['create', 'update', 'delete']);

    class AuditHistoryService {
        constructor(storageAdapter = null, maxEntries = 2000) {
            this.storageKey = 'conflict_audit_history_v1';
            this.maxEntries = maxEntries;
            this.storage = storageAdapter;
            this.entries = this._loadInitial();
        }

        _loadInitial() {
            try {
                if (this.storage && typeof this.storage.getItem === 'function') {
                    const raw = this.storage.getItem(this.storageKey);
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (Array.isArray(parsed)) return parsed;
                    }
                }
            } catch (e) {}
            return [];
        }

        _persist() {
            try {
                if (this.storage && typeof this.storage.setItem === 'function') {
                    this.storage.setItem(this.storageKey, JSON.stringify(this.entries));
                }
            } catch (e) {}
        }

        /**
         * Registra uma operacao de criacao, edicao ou exclusao (RF-09)
         */
        recordChange({ action, entityType, entityId, actorId, actorName, before = null, after = null, summary = '' }) {
            if (!VALID_ACTIONS.has(action)) {
                throw new Error(`Invalid audit action: "${action}". Must be create, update, or delete.`);
            }
            if (!entityType || typeof entityType !== 'string') {
                throw new Error('entityType is required for audit logging.');
            }
            if (!entityId && entityId !== 0) {
                throw new Error('entityId is required for audit logging.');
            }
            const whoName = String(actorName || actorId || '').trim();
            if (!whoName) {
                throw new Error('actorName or actorId (who) is required for audit logging.');
            }

            const entry = {
                id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                action,
                entityType: String(entityType).trim(),
                entityId: String(entityId).trim(),
                actorId: String(actorId || whoName),
                actorName: whoName,
                timestamp: new Date().toISOString(),
                epochMs: Date.now(),
                changes: this._computeDiff(action, before, after),
                summary: summary || this._buildDefaultSummary(action, entityType, entityId, before, after)
            };

            this.entries.unshift(entry);
            if (this.entries.length > this.maxEntries) {
                this.entries.length = this.maxEntries;
            }
            this._persist();
            return entry;
        }

        _computeDiff(action, before, after) {
            if (action === 'create') {
                return { before: null, after: after ?? null };
            }
            if (action === 'delete') {
                return { before: before ?? null, after: null };
            }
            // action === 'update': compute field-level delta if objects are passed
            if (before && after && typeof before === 'object' && typeof after === 'object') {
                const delta = {};
                const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
                for (const k of keys) {
                    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) {
                        delta[k] = { from: before[k] ?? null, to: after[k] ?? null };
                    }
                }
                return { before, after, delta };
            }
            return { before: before ?? null, after: after ?? null };
        }

        _buildDefaultSummary(action, entityType, entityId, before, after) {
            const verb = action === 'create' ? 'Criou' : (action === 'update' ? 'Editou' : 'Excluiu');
            if (action === 'update' && before && after && typeof before === 'object' && typeof after === 'object') {
                const changedKeys = Object.keys({ ...before, ...after }).filter(k => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
                if (changedKeys.length > 0) {
                    const preview = changedKeys.slice(0, 3).map(k => `${k}: "${before[k] ?? ''}" -> "${after[k] ?? ''}"`).join(', ');
                    return `${verb} ${entityType} (${entityId}) [${preview}]`;
                }
            }
            return `${verb} ${entityType} (${entityId})`;
        }

        /**
         * Consulta o historico com filtros opcionais por entidade, acao, autor ou texto (RF-09 / RNF-06)
         */
        queryHistory({ entityType = '', action = '', actorName = '', search = '', limit = 200 } = {}) {
            const et = entityType.trim().toLowerCase();
            const act = action.trim().toLowerCase();
            const actor = actorName.trim().toLowerCase();
            const q = search.trim().toLowerCase();
            const max = Math.max(1, Math.min(2000, Number(limit) || 200));

            const out = [];
            for (let i = 0; i < this.entries.length; i++) {
                const item = this.entries[i];
                if (et && item.entityType.toLowerCase() !== et) continue;
                if (act && item.action !== act) continue;
                if (actor && !item.actorName.toLowerCase().includes(actor)) continue;
                if (q) {
                    const hay = `${item.summary} ${item.entityType} ${item.entityId} ${item.actorName}`.toLowerCase();
                    if (!hay.includes(q)) continue;
                }
                out.push(item);
                if (out.length >= max) break;
            }
            return out;
        }

        clearAll() {
            this.entries = [];
            this._persist();
        }
    }

    const browserStorage = (typeof localStorage !== 'undefined') ? localStorage : null;
    const defaultInstance = new AuditHistoryService(browserStorage);

    // ==========================================
    // BROWSER HOOKS & CONSULTATION MODAL UI
    // ==========================================
    function mountBrowserAuditIntegration(win) {
        if (!win || !win.document) return;

        const getActor = () => ({
            actorId: win.myId || 'local-user',
            actorName: win.document.getElementById('display-username')?.textContent?.trim() ||
                       (typeof localStorage !== 'undefined' && localStorage.getItem('appUsername')) ||
                       'Jogador Local'
        });

        const broadcastAuditEntry = (entry) => {
            if (win.socket && win.socket.readyState === 1) {
                try {
                    win.socket.send(JSON.stringify({
                        action: 'audit_log_entry',
                        userId: win.myId,
                        entry,
                        ts: Date.now()
                    }));
                } catch (e) {}
            }
        };

        win.recordAppChange = function (params, syncNetwork = true) {
            try {
                const actor = getActor();
                const entry = defaultInstance.recordChange({
                    actorId: actor.actorId,
                    actorName: actor.actorName,
                    ...params
                });
                if (syncNetwork) broadcastAuditEntry(entry);
                if (win.renderAuditModalList) win.renderAuditModalList();
                return entry;
            } catch (e) {
                console.warn('[AuditHistory Warning]:', e);
                return null;
            }
        };

        const installHooksAndUi = () => {
            // 1. Hook Character Sheet Creation / Edition (saveCharacterSheet)
            let lastSheetSnapshots = {};
            if (typeof win.saveCharacterSheet === 'function' && !win.saveCharacterSheet._auditWrapped) {
                const origSaveSheet = win.saveCharacterSheet;
                const wrappedSave = function (systemKey) {
                    const sys = (win.normalizeSystemKey ? win.normalizeSystemKey(systemKey || win.currentRpgSystem) : (systemKey || 'daggerheart'));
                    const prevRaw = localStorage.getItem(`conflict_sheet_${sys}`);
                    const prevObj = prevRaw ? JSON.parse(prevRaw) : null;

                    const res = origSaveSheet.apply(this, arguments);

                    const nextRaw = localStorage.getItem(`conflict_sheet_${sys}`);
                    const nextObj = nextRaw ? JSON.parse(nextRaw) : {};
                    const prevSnap = lastSheetSnapshots[sys] ?? prevObj;

                    if (JSON.stringify(prevSnap) !== JSON.stringify(nextObj)) {
                        const isCreate = !prevSnap || Object.keys(prevSnap).length === 0;
                        lastSheetSnapshots[sys] = JSON.parse(JSON.stringify(nextObj));
                        win.recordAppChange({
                            action: isCreate ? 'create' : 'update',
                            entityType: 'ficha',
                            entityId: `${sys}:${nextObj.name || 'Personagem'}`,
                            before: prevSnap,
                            after: nextObj
                        });
                    }
                    return res;
                };
                wrappedSave._auditWrapped = true;
                win.saveCharacterSheet = wrappedSave;
            }

            // 2. Hook NPC Creation & Deletion
            const addNpcBtn = win.document.getElementById('add-npc-btn');
            if (addNpcBtn && !addNpcBtn.dataset.auditBound) {
                addNpcBtn.dataset.auditBound = '1';
                addNpcBtn.addEventListener('click', () => {
                    setTimeout(() => {
                        const newest = win.npcRoster?.[win.npcRoster.length - 1];
                        if (newest) {
                            win.recordAppChange({
                                action: 'create',
                                entityType: 'npc',
                                entityId: newest.id,
                                after: { name: newest.name, hp: newest.hp, ac: newest.ac }
                            });
                        }
                    }, 30);
                });
            }

            if (typeof win.deleteNpc === 'function' && !win.deleteNpc._auditWrapped) {
                const origDelNpc = win.deleteNpc;
                const wrappedDelNpc = function (id) {
                    const target = (win.npcRoster || []).find(n => n.id === id);
                    const res = origDelNpc.apply(this, arguments);
                    if (target) {
                        win.recordAppChange({
                            action: 'delete',
                            entityType: 'npc',
                            entityId: id,
                            before: { name: target.name, hp: target.hp, ac: target.ac },
                            summary: `Excluiu NPC "${target.name || id}"`
                        });
                    }
                    return res;
                };
                wrappedDelNpc._auditWrapped = true;
                win.deleteNpc = wrappedDelNpc;
            }

            // 3. Hook VTT Token Placement & Deletion
            if (typeof win.placeTokenOnMap === 'function' && !win.placeTokenOnMap._auditWrapped) {
                const origPlace = win.placeTokenOnMap;
                const wrappedPlace = function (tokenData, sync) {
                    const existed = !!(tokenData?.id && win.mapAssets?.[tokenData.id]);
                    const res = origPlace.apply(this, arguments);
                    if (sync && tokenData?.id) {
                        win.recordAppChange({
                            action: existed ? 'update' : 'create',
                            entityType: 'token',
                            entityId: tokenData.name || tokenData.id,
                            after: { x: tokenData.x, y: tokenData.y, name: tokenData.name }
                        });
                    }
                    return res;
                };
                wrappedPlace._auditWrapped = true;
                win.placeTokenOnMap = wrappedPlace;
            }

            // 4. Listen for Remote Peer Audit Events
            if (win.socket && !win.socket._auditSocketWired) {
                win.socket._auditSocketWired = true;
                win.socket.addEventListener('message', (ev) => {
                    try {
                        const data = JSON.parse(ev.data);
                        if (data.action === 'audit_log_entry' && data.entry && data.userId !== win.myId) {
                            const exists = defaultInstance.entries.some(e => e.id === data.entry.id);
                            if (!exists) {
                                defaultInstance.entries.unshift(data.entry);
                                defaultInstance._persist();
                                if (win.renderAuditModalList) win.renderAuditModalList();
                            }
                        }
                    } catch (e) {}
                });
            }

            // 5. Inject Consultation Button ("📜 Histórico") & Modal UI
            if (!win.document.getElementById('open-audit-history-btn')) {
                const navContainer = win.document.querySelector('.sidebar-nav, .nav-tabs, header, #sheet-view') || win.document.body;
                const btn = win.document.createElement('button');
                btn.id = 'open-audit-history-btn';
                btn.type = 'button';
                btn.className = 'secondary-btn kokonut-btn';
                btn.style.cssText = 'position:fixed; bottom:16px; right:16px; z-index:9990; padding:8px 14px; border-radius:10px; font-size:12px; font-weight:800; background:rgba(10,15,24,0.92); color:#10b981; border:1px solid rgba(16,185,129,0.45); box-shadow:0 8px 24px rgba(0,0,0,0.6); cursor:pointer;';
                btn.innerHTML = '📜 Histórico de Alterações';
                btn.onclick = () => {
                    const modal = win.document.getElementById('conflict-audit-modal');
                    if (modal) {
                        modal.style.display = 'flex';
                        win.renderAuditModalList();
                    }
                };
                win.document.body.appendChild(btn);
            }

            if (!win.document.getElementById('conflict-audit-modal')) {
                const modal = win.document.createElement('div');
                modal.id = 'conflict-audit-modal';
                modal.style.cssText = 'display:none; position:fixed; inset:0; z-index:100000; background:rgba(0,0,0,0.75); backdrop-filter:blur(8px); align-items:center; justify-content:center; padding:20px;';
                modal.innerHTML = `
                    <div style="width:min(780px, 95vw); max-height:85vh; background:#0b1018; border:1px solid rgba(255,255,255,0.18); border-radius:14px; padding:18px 20px; display:flex; flex-direction:column; gap:12px; box-shadow:0 24px 60px rgba(0,0,0,0.85); color:#f8fafc;">
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:10px;">
                            <div>
                                <h3 style="margin:0; font-size:15px; color:#10b981;">📜 Histórico de Alterações (Auditoria RF-09)</h3>
                                <span style="font-size:11px; color:#94a3b8;">Registra quem, quando e o que mudou em criações, edições e exclusões</span>
                            </div>
                            <button type="button" id="close-audit-modal-btn" style="background:transparent; border:1px solid rgba(255,255,255,0.2); color:#fff; border-radius:8px; padding:4px 10px; cursor:pointer;">✕</button>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <select id="audit-filter-action" style="padding:6px 10px; border-radius:8px; background:#111827; color:#fff; border:1px solid rgba(255,255,255,0.18); font-size:12px;">
                                <option value="">Todas as Ações</option>
                                <option value="create">➕ Criação (create)</option>
                                <option value="update">✏️ Edição (update)</option>
                                <option value="delete">🗑️ Exclusão (delete)</option>
                            </select>
                            <select id="audit-filter-entity" style="padding:6px 10px; border-radius:8px; background:#111827; color:#fff; border:1px solid rgba(255,255,255,0.18); font-size:12px;">
                                <option value="">Todos os Itens</option>
                                <option value="ficha">📜 Fichas</option>
                                <option value="npc">👹 NPCs</option>
                                <option value="token">♟️ Tokens / Mapa</option>
                            </select>
                            <input type="text" id="audit-filter-search" placeholder="Filtrar por autor ou detalhe..." style="flex:1; min-width:180px; padding:6px 10px; border-radius:8px; background:#111827; color:#fff; border:1px solid rgba(255,255,255,0.18); font-size:12px;">
                        </div>
                        <div id="audit-history-list" style="overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:8px; min-height:240px; padding-right:4px;"></div>
                    </div>
                `;
                win.document.body.appendChild(modal);

                modal.querySelector('#close-audit-modal-btn').onclick = () => { modal.style.display = 'none'; };
                modal.querySelector('#audit-filter-action').onchange = () => win.renderAuditModalList();
                modal.querySelector('#audit-filter-entity').onchange = () => win.renderAuditModalList();
                modal.querySelector('#audit-filter-search').oninput = () => win.renderAuditModalList();
            }

            win.renderAuditModalList = function () {
                const listEl = win.document.getElementById('audit-history-list');
                if (!listEl) return;
                const action = win.document.getElementById('audit-filter-action')?.value || '';
                const entityType = win.document.getElementById('audit-filter-entity')?.value || '';
                const search = win.document.getElementById('audit-filter-search')?.value || '';

                const rows = defaultInstance.queryHistory({ action, entityType, search, limit: 150 });
                if (rows.length === 0) {
                    listEl.innerHTML = `<div style="color:#94a3b8; font-size:12.5px; text-align:center; padding:32px;">Nenhum registro encontrado para os filtros selecionados.</div>`;
                    return;
                }

                const badgeColors = { create: '#10b981', update: '#fbbf24', delete: '#ef4444' };
                const badgeLabels = { create: 'CRIAÇÃO', update: 'EDIÇÃO', delete: 'EXCLUSÃO' };

                listEl.innerHTML = rows.map(r => {
                    const dt = new Date(r.timestamp).toLocaleString('pt-BR');
                    const color = badgeColors[r.action] || '#38bdf8';
                    return `
                        <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.1); border-left:4px solid ${color}; border-radius:8px; padding:8px 12px; font-size:12px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                                <span><strong style="color:${color};">[${badgeLabels[r.action] || r.action}]</strong> <strong>${r.actorName}</strong></span>
                                <span style="font-family:monospace; font-size:11px; color:#94a3b8;">🕒 ${dt}</span>
                            </div>
                            <div style="color:#e2e8f0;">${r.summary}</div>
                        </div>
                    `;
                }).join('');
            };
        };

        if (win.document.readyState === 'loading') {
            win.document.addEventListener('DOMContentLoaded', () => setTimeout(installHooksAndUi, 350));
        } else {
            setTimeout(installHooksAndUi, 350);
        }
    }

    return { AuditHistoryService, defaultInstance, mountBrowserAuditIntegration };
});
