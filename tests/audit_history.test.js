const test = require('node:test');
const assert = require('node:assert/strict');
const { AuditHistoryService } = require('../www/js/audit_history.js');

function createMemoryStorage() {
    const store = new Map();
    return {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v))
    };
}

test('RF-09 (Criacao): registra quem, quando e o estado criado', () => {
    const svc = new AuditHistoryService(createMemoryStorage());
    const entry = svc.recordChange({
        action: 'create',
        entityType: 'ficha',
        entityId: 'daggerheart:Vaelen',
        actorId: 'u1',
        actorName: 'Marcelo',
        after: { name: 'Vaelen', level: 1, hope: 2 }
    });

    assert.equal(entry.action, 'create');
    assert.equal(entry.actorName, 'Marcelo');
    assert.ok(entry.timestamp.includes('T'));
    assert.deepEqual(entry.changes.after, { name: 'Vaelen', level: 1, hope: 2 });
    assert.equal(entry.changes.before, null);
});

test('RF-09 (Edicao): calcula delta exato entre before e after', () => {
    const svc = new AuditHistoryService(createMemoryStorage());
    const entry = svc.recordChange({
        action: 'update',
        entityType: 'ficha',
        entityId: 'daggerheart:Vaelen',
        actorId: 'u1',
        actorName: 'Marcelo',
        before: { hp: 1, stress: 2 },
        after: { hp: 3, stress: 2 }
    });

    assert.equal(entry.action, 'update');
    assert.deepEqual(entry.changes.delta, {
        hp: { from: 1, to: 3 }
    });
});

test('RF-09 (Exclusao): registra quem excluiu e preserva snapshot anterior', () => {
    const svc = new AuditHistoryService(createMemoryStorage());
    const entry = svc.recordChange({
        action: 'delete',
        entityType: 'npc',
        entityId: 'npc-101',
        actorId: 'u1',
        actorName: 'Marcelo',
        before: { name: 'Dragao Cinzento', hp: '25/25' }
    });

    assert.equal(entry.action, 'delete');
    assert.equal(entry.changes.after, null);
    assert.equal(entry.changes.before.name, 'Dragao Cinzento');
});

test('RF-09 (Recusa de regra / Caminho triste): rejeita acao invalida ou sem autor', () => {
    const svc = new AuditHistoryService(createMemoryStorage());
    assert.throws(() => {
        svc.recordChange({ action: 'hack', entityType: 'ficha', entityId: '1', actorName: 'Marcelo' });
    }, /Invalid audit action/);

    assert.throws(() => {
        svc.recordChange({ action: 'create', entityType: 'ficha', entityId: '1', actorName: '' });
    }, /actorName or actorId/);
});

test('RF-09 & RNF-06 (Consulta e Desempenho): filtra registros e responde em menos de 50ms com 1.000 itens', () => {
    const svc = new AuditHistoryService(createMemoryStorage(), 1500);
    for (let i = 0; i < 1000; i++) {
        svc.recordChange({
            action: i % 3 === 0 ? 'create' : (i % 3 === 1 ? 'update' : 'delete'),
            entityType: i % 2 === 0 ? 'ficha' : 'npc',
            entityId: `id-${i}`,
            actorId: 'u1',
            actorName: i === 500 ? 'MestreEspecial' : 'JogadorPadrao',
            before: { hp: i },
            after: { hp: i + 1 }
        });
    }

    const t0 = performance.now();
    const allNpcDeletes = svc.queryHistory({ entityType: 'npc', action: 'delete', limit: 500 });
    const byAuthor = svc.queryHistory({ actorName: 'MestreEspecial' });
    const elapsedMs = performance.now() - t0;

    assert.ok(allNpcDeletes.length > 150);
    assert.equal(byAuthor.length, 1);
    assert.equal(byAuthor[0].actorName, 'MestreEspecial');
    assert.ok(elapsedMs < 50, `Consulta demorou ${elapsedMs}ms (limite RNF-06: 50ms)`);
});
