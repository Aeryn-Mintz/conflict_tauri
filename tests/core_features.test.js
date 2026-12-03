const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Cria sandbox leve de DOM/Browser para carregar e testar os modulos reais da pasta www/js/
function createBrowserSandbox() {
    const store = new Map();
    const dummyEl = () => ({
        style: {},
        dataset: {},
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        appendChild() {},
        insertBefore() {},
        remove() {},
        addEventListener() {},
        removeEventListener() {},
        querySelector: () => null,
        querySelectorAll: () => [],
        getContext: () => ({ clearRect() {}, save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {}, fill() {}, rect() {}, drawImage() {} }),
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 800 })
    });

    const sandbox = {
        console,
        Math,
        Date,
        JSON,
        Set,
        Map,
        Array,
        Object,
        String,
        Number,
        RegExp,
        parseInt,
        parseFloat,
        isNaN,
        btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
        atob: (s) => Buffer.from(s, 'base64').toString('binary'),
        performance: { now: () => Date.now() },
        setTimeout: () => 1,
        clearTimeout: () => {},
        setInterval: () => 1,
        clearInterval: () => {},
        localStorage: {
            getItem: (k) => (store.has(k) ? store.get(k) : null),
            setItem: (k, v) => store.set(k, String(v)),
            removeItem: (k) => store.delete(k)
        },
        navigator: { mediaDevices: { enumerateDevices: async () => [], addEventListener() {} } },
        WebSocket: { OPEN: 1 },
        MediaStream: class { constructor(tracks = []) { this.id = 'ms-1'; this._t = tracks; } getTracks() { return this._t; } getVideoTracks() { return this._t; } getAudioTracks() { return this._t; } },
        document: {
            readyState: 'complete',
            head: dummyEl(),
            body: dummyEl(),
            createElement: () => dummyEl(),
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener() {}
        }
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    return sandbox;
}

test('RF-06 / H3 & H4 (rpg.js): normaliza chaves de sistemas e garante ficha Daggerheart com pips e SEM Fear', () => {
    const sb = createBrowserSandbox();
    const rpgCode = fs.readFileSync(path.join(__dirname, '../www/js/rpg.js'), 'utf8');
    vm.runInContext(rpgCode, sb);

    // Verifica normalizador Strategy de sistemas
    assert.equal(sb.normalizeSystemKey('DaggerHeart'), 'daggerheart');
    assert.equal(sb.normalizeSystemKey('dnd5e'), 'dnd');
    assert.equal(sb.normalizeSystemKey('Call of Cthulhu 7e'), 'coc');
    assert.equal(sb.normalizeSystemKey('cyberpunk_red'), 'cyberpunk');

    // Verifica fidelidade do template Daggerheart
    const dhHtml = sb.RPG_TEMPLATES.daggerheart;
    assert.ok(dhHtml.includes('data-key="agi"'), 'Deve conter atributo Agility');
    assert.ok(dhHtml.includes('data-key="evasion"'), 'Deve conter Evasion');
    assert.ok(dhHtml.includes('data-key="th_major"'), 'Deve conter limiar Major');
    assert.ok(dhHtml.includes('data-key="th_severe"'), 'Deve conter limiar Severe');
    assert.ok(dhHtml.includes('data-pip-key="hp"'), 'Deve conter trilha de Pips marcaveis de HP');
    assert.ok(dhHtml.includes('data-pip-key="stress"'), 'Deve conter trilha de Pips marcaveis de Stress');
    assert.ok(dhHtml.includes('data-pip-key="hope"'), 'Deve conter trilha de Pips marcaveis de Hope');

    // Criterio negativo (recusa da regra): Fear NAO entra na ficha do jogador!
    assert.equal(dhHtml.includes('data-key="fear"'), false, 'Fear NAO pode existir na ficha do jogador de Daggerheart');
    assert.equal(dhHtml.includes('data-pip-key="fear"'), false, 'Trilha de Fear NAO pode existir na ficha do jogador');
});

test('RF-07 & RNF-04 / H6 (grid_mapmaker.js): conversao reversivel exata (erro < 1px) em grades Square, Hex-Pointy e Hex-Flat', () => {
    const sb = createBrowserSandbox();
    const gridCode = fs.readFileSync(path.join(__dirname, '../www/js/grid_mapmaker.js'), 'utf8');
    vm.runInContext(gridCode, sb);

    for (const gridType of ['square', 'hex-pointy', 'hex-flat']) {
        sb.vttGridConfig.type = gridType;
        sb.vttGridConfig.size = 64;
        sb.vttGridConfig.snapTokens = true;

        for (let q = -10; q <= 10; q += 3) {
            for (let r = -10; r <= 10; r += 3) {
                const { cx, cy } = sb.gridCellToPixelCenter(q, r);
                const back = sb.pixelToGridCell(cx, cy);
                assert.equal(back.q, q, `Falha em q no modo ${gridType}`);
                assert.equal(back.r, r, `Falha em r no modo ${gridType}`);

                // Testa snap de um token deslocado levemente (+7px, -5px) do centro
                const snapped = sb.snapPointToActiveGrid(cx + 7 - 32, cy - 5 - 32, 64, 64);
                assert.ok(Math.abs(snapped.x - (cx - 32)) <= 1, `Erro radial X > 1px em ${gridType}`);
                assert.ok(Math.abs(snapped.y - (cy - 32)) <= 1, `Erro radial Y > 1px em ${gridType}`);
            }
        }
    }
});

test('RF-05, RNF-01 & RNF-02 / H2 (av.js): tuneOpusSender 60fps, SDP Opus estereo 48kHz valido e recusa de audio global do sistema', async () => {
    const sb = createBrowserSandbox();
    // Simula ambiente Tauri para testar o bloqueio de captura de tela inteira (PID 0 / system audio)
    let rustInvoked = false;
    sb.__TAURI__ = {
        core: { invoke: async () => { rustInvoked = true; } },
        event: { listen: async () => () => {} }
    };

    const avCode = fs.readFileSync(path.join(__dirname, '../www/js/av.js'), 'utf8');
    vm.runInContext(avCode, sb);

    // 1. Verifica otimizacao SDP Opus 48kHz Estereo 160kbps sem quebrar sintaxe RFC 4566
    const sampleSdp = [
        'v=0',
        'm=audio 9 UDP/TLS/RTP/SAVPF 111',
        'a=rtpmap:111 opus/48000/2',
        'a=fmtp:111 minptime=10;useinbandfec=1',
        'm=video 9 UDP/TLS/RTP/SAVPF 96',
        'c=IN IP4 0.0.0.0'
    ].join('\r\n');

    const tunedSdp = sb.prioritizeOpusInSdp(sampleSdp);
    assert.ok(tunedSdp.includes('maxaveragebitrate=160000'), 'SDP deve configurar Opus em 160kbps');
    assert.ok(tunedSdp.includes('stereo=1'), 'SDP deve habilitar estereo');
    assert.ok(tunedSdp.includes('usedtx=0'), 'SDP deve desativar DTX para nao cortar musica/fala');

    // 2. Verifica RNF-01: tuneOpusSender trava 60 FPS e maintain-framerate no modo screen
    let savedParams = null;
    const mockSender = {
        getParameters: () => ({ encodings: [{}] }),
        setParameters: async (p) => { savedParams = p; }
    };
    await sb.tuneOpusSender(mockSender, 'screen');
    assert.equal(savedParams.degradationPreference, 'maintain-framerate');
    assert.equal(savedParams.encodings[0].maxFramerate, 60);
    assert.equal(savedParams.encodings[0].maxBitrate, 6000000);

    // 3. Verifica RNF-02 (Caminho de recusa): compartilhar monitor inteiro ("screen:0:0" / "Entire screen") NUNCA captura audio global do sistema!
    const fullScreenTrack = await sb.createRustWasapiAudioTrack('screen:0:0');
    assert.equal(fullScreenTrack, null, 'Monitor inteiro deve retornar null para impedir eco do sistema');
    assert.equal(rustInvoked, false, 'Backend Rust nem deve ser acionado para screen:0:0');
});
