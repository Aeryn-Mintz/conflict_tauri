// ==========================================
// VTT MAP STUDIO, MULTI-FLOOR LEVEL ENGINE & PROCEDURAL ARCHITECT (js/vtt_mapmaker.js)
// - 3 Interconnected Vertical Levels (B1 Basement/Crypt, 1F Main Floor, 2F Upper Gallery)
// - Distinct Procedural Generators:
//     * Haunted Mansion: 4 Randomized Contiguous Wing Topologies (Courtyard, L-Manor, Cloister, Cross-Estate)
//     * Royal Catacombs: Subterranean Labyrinth of Crypts, Rotundas, Burial Niches & Sarcophagi
// - Interactive Staircases (Double-click on Live VTT or use Floor Bar to switch levels!)
// ==========================================

window.STUDIO_PROP_DEFS = null;
window._studioPropImages = {};
window.PILLAR_VARIANT_KEYS = ['pillar', 'pillar_cracked', 'pillar_mossy', 'pillar_ruined'];
window.activeVttFloorLevels = null;
window.currentVttFloorIdx = 1;

window.getStudioPropCatalog = function() {
    if (window.STUDIO_PROP_DEFS) return window.STUDIO_PROP_DEFS;
    const svgUrl = (s) => 'data:image/svg+xml;utf8,' + encodeURIComponent(s.trim());

    window.STUDIO_PROP_DEFS = {
        stairs_up: {
            name: "Staircase Up ( Ascend )",
            category: "prop",
            stairDir: 1,
            w: 84, h: 84, z: 6,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90" viewBox="0 0 90 90">
                <rect x="6" y="6" width="78" height="78" rx="6" fill="#1e242d" stroke="#090d14" stroke-width="3"/>
                <g stroke="#0f172a" stroke-width="2">
                    <rect x="12" y="64" width="66" height="12" fill="#334155"/>
                    <rect x="15" y="52" width="60" height="12" fill="#475569"/>
                    <rect x="18" y="40" width="54" height="12" fill="#64748b"/>
                    <rect x="21" y="28" width="48" height="12" fill="#94a3b8"/>
                    <rect x="24" y="16" width="42" height="12" fill="#cbd5e1"/>
                </g>
                <line x1="12" y1="76" x2="24" y2="16" stroke="#d97706" stroke-width="3.5" stroke-linecap="round"/>
                <line x1="78" y1="76" x2="66" y2="16" stroke="#d97706" stroke-width="3.5" stroke-linecap="round"/>
                <polygon points="45,8 55,20 49,20 49,32 41,32 41,20 35,20" fill="#10b981" stroke="#052e16" stroke-width="1.5"/>
            </svg>`)
        },
        stairs_down: {
            name: "Staircase Down ( Descend )",
            category: "prop",
            stairDir: -1,
            w: 84, h: 84, z: 6,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90" viewBox="0 0 90 90">
                <rect x="6" y="6" width="78" height="78" rx="6" fill="#090c10" stroke="#1e293b" stroke-width="3"/>
                <g stroke="#05070a" stroke-width="2">
                    <rect x="12" y="14" width="66" height="12" fill="#64748b"/>
                    <rect x="16" y="26" width="58" height="12" fill="#475569"/>
                    <rect x="20" y="38" width="50" height="12" fill="#334155"/>
                    <rect x="24" y="50" width="42" height="12" fill="#1e293b"/>
                    <rect x="28" y="62" width="34" height="12" fill="#0f172a"/>
                </g>
                <polygon points="45,82 55,70 49,70 49,58 41,58 41,70 35,70" fill="#f59e0b" stroke="#451a03" stroke-width="1.5"/>
            </svg>`)
        },
        sarcophagus: {
            name: "Carved Stone Sarcophagus",
            category: "prop",
            blocksLight: true,
            w: 52, h: 92, z: 8,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="100" viewBox="0 0 60 100">
                <rect x="8" y="8" width="48" height="86" rx="5" fill="rgba(0,0,0,0.68)"/>
                <polygon points="12,6 48,6 54,22 50,90 10,90 6,22" fill="#334155" stroke="#0f172a" stroke-width="3"/>
                <polygon points="16,12 44,12 48,24 45,84 15,84 12,24" fill="#475569" stroke="#1e293b" stroke-width="2"/>
                <line x1="30" y1="18" x2="30" y2="76" stroke="#cbd5e1" stroke-width="2.5" opacity="0.6"/>
                <line x1="18" y1="32" x2="42" y2="32" stroke="#cbd5e1" stroke-width="2.5" opacity="0.6"/>
                <path d="M14,52 L28,58 L24,66" fill="none" stroke="#0f172a" stroke-width="2"/>
            </svg>`)
        },
        pillar: {
            name: "Intact Fluted Column",
            category: "prop",
            blocksLight: true,
            w: 50, h: 50, z: 8,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
                <defs>
                    <radialGradient id="pilShadow" cx="55%" cy="55%" r="50%">
                        <stop offset="0%" stop-color="#000" stop-opacity="0.75"/>
                        <stop offset="70%" stop-color="#000" stop-opacity="0.35"/>
                        <stop offset="100%" stop-color="#000" stop-opacity="0"/>
                    </radialGradient>
                    <linearGradient id="plinthGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#64748b"/>
                        <stop offset="50%" stop-color="#334155"/>
                        <stop offset="100%" stop-color="#0f172a"/>
                    </linearGradient>
                    <radialGradient id="colCore" cx="35%" cy="32%" r="65%">
                        <stop offset="0%" stop-color="#e2e8f0"/>
                        <stop offset="35%" stop-color="#94a3b8"/>
                        <stop offset="75%" stop-color="#475569"/>
                        <stop offset="100%" stop-color="#1e293b"/>
                    </radialGradient>
                </defs>
                <circle cx="43" cy="44" r="34" fill="url(#pilShadow)"/>
                <rect x="10" y="10" width="60" height="60" rx="8" fill="url(#plinthGrad)" stroke="#090d16" stroke-width="2.5"/>
                <rect x="14" y="14" width="52" height="52" rx="6" fill="none" stroke="#94a3b8" stroke-width="1" opacity="0.35"/>
                <circle cx="40" cy="40" r="25" fill="url(#colCore)" stroke="#0f172a" stroke-width="2.5"/>
                <g stroke="#1e293b" stroke-width="1.8" opacity="0.65">
                    <line x1="40" y1="15" x2="40" y2="21"/>
                    <line x1="40" y1="59" x2="40" y2="65"/>
                    <line x1="15" y1="40" x2="21" y2="40"/>
                    <line x1="59" y1="40" x2="65" y2="40"/>
                    <line x1="22" y1="22" x2="27" y2="27"/>
                    <line x1="58" y1="58" x2="53" y2="53"/>
                    <line x1="58" y1="22" x2="53" y2="27"/>
                    <line x1="22" y1="58" x2="27" y2="53"/>
                </g>
                <circle cx="40" cy="40" r="18" fill="none" stroke="#e2e8f0" stroke-width="1.2" opacity="0.45"/>
                <ellipse cx="33" cy="32" rx="9" ry="7" fill="#ffffff" opacity="0.22" transform="rotate(-25 33 32)"/>
            </svg>`)
        },
        pillar_cracked: {
            name: "Fractured Stone Column",
            category: "prop",
            blocksLight: true,
            w: 50, h: 50, z: 8,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
                <defs>
                    <radialGradient id="pilShadow2" cx="55%" cy="55%" r="50%">
                        <stop offset="0%" stop-color="#000" stop-opacity="0.75"/>
                        <stop offset="70%" stop-color="#000" stop-opacity="0.35"/>
                        <stop offset="100%" stop-color="#000" stop-opacity="0"/>
                    </radialGradient>
                    <radialGradient id="colCore2" cx="35%" cy="32%" r="65%">
                        <stop offset="0%" stop-color="#cbd5e1"/>
                        <stop offset="40%" stop-color="#64748b"/>
                        <stop offset="85%" stop-color="#334155"/>
                        <stop offset="100%" stop-color="#0f172a"/>
                    </radialGradient>
                </defs>
                <circle cx="43" cy="44" r="34" fill="url(#pilShadow2)"/>
                <polygon points="10,16 16,10 54,10 70,26 70,64 64,70 16,70 10,64" fill="#334155" stroke="#090d16" stroke-width="2.5"/>
                <polygon points="64,12 73,15 70,22 62,18" fill="#475569" stroke="#0f172a" stroke-width="1.5"/>
                <polygon points="8,58 14,62 11,69 5,64" fill="#475569" stroke="#0f172a" stroke-width="1.5"/>
                <circle cx="40" cy="40" r="25" fill="url(#colCore2)" stroke="#0f172a" stroke-width="2.5"/>
                <path d="M22,22 L33,31 L29,39 L41,45 L48,62" fill="none" stroke="#090d16" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M33,31 L45,27 L54,19" fill="none" stroke="#090d16" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M29,39 L18,46" fill="none" stroke="#090d16" stroke-width="1.8" stroke-linecap="round"/>
                <path d="M23,21 L34,30 L30,38 L42,44" fill="none" stroke="#cbd5e1" stroke-width="0.9" opacity="0.5"/>
            </svg>`)
        },
        pillar_mossy: {
            name: "Moss-Overgrown Column",
            category: "prop",
            blocksLight: true,
            w: 50, h: 50, z: 8,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
                <defs>
                    <radialGradient id="pilShadow3" cx="55%" cy="55%" r="50%">
                        <stop offset="0%" stop-color="#000" stop-opacity="0.75"/>
                        <stop offset="100%" stop-color="#000" stop-opacity="0"/>
                    </radialGradient>
                    <radialGradient id="colCore3" cx="35%" cy="32%" r="65%">
                        <stop offset="0%" stop-color="#94a3b8"/>
                        <stop offset="60%" stop-color="#475569"/>
                        <stop offset="100%" stop-color="#1e293b"/>
                    </radialGradient>
                </defs>
                <circle cx="43" cy="44" r="34" fill="url(#pilShadow3)"/>
                <rect x="10" y="10" width="60" height="60" rx="8" fill="#27323f" stroke="#090d16" stroke-width="2.5"/>
                <circle cx="40" cy="40" r="25" fill="url(#colCore3)" stroke="#0f172a" stroke-width="2.5"/>
                <path d="M16,28 C22,18 35,14 44,20 C52,25 46,35 36,34 C26,33 20,42 16,28 Z" fill="#15803d" opacity="0.9"/>
                <path d="M20,26 C26,20 34,18 40,22 C44,26 38,31 32,30 Z" fill="#22c55e" opacity="0.65"/>
                <path d="M46,58 C56,56 64,45 60,35 C56,28 48,38 50,46 C52,52 38,54 46,58 Z" fill="#166534" opacity="0.9"/>
                <path d="M12,52 C18,62 28,68 36,62 C38,56 26,54 20,48 Z" fill="#15803d" opacity="0.85"/>
                <path d="M35,28 Q42,40 30,52 M50,36 Q42,45 52,56" fill="none" stroke="#14532d" stroke-width="2.2" stroke-linecap="round"/>
            </svg>`)
        },
        pillar_ruined: {
            name: "Shattered Pillar Ruin",
            category: "prop",
            blocksLight: true,
            w: 50, h: 50, z: 8,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
                <circle cx="42" cy="43" r="34" fill="rgba(0,0,0,0.65)"/>
                <polygon points="12,14 56,10 68,28 62,66 18,70 10,48" fill="#1e293b" stroke="#090d16" stroke-width="2.5"/>
                <polygon points="22,26 42,16 58,28 54,52 36,60 18,46" fill="#475569" stroke="#0f172a" stroke-width="2.5"/>
                <polygon points="26,30 40,22 50,32 44,48 30,50" fill="#64748b" stroke="#334155" stroke-width="1.5"/>
                <polygon points="60,52 72,56 68,68 56,63" fill="#475569" stroke="#0f172a" stroke-width="1.8"/>
                <polygon points="8,20 18,16 20,26 10,28" fill="#64748b" stroke="#0f172a" stroke-width="1.5"/>
                <circle cx="55" cy="16" r="4.5" fill="#475569" stroke="#0f172a" stroke-width="1.5"/>
                <circle cx="24" cy="64" r="5" fill="#334155" stroke="#0f172a" stroke-width="1.5"/>
            </svg>`)
        },
        bookshelf: {
            name: "Mahogany Manor Bookshelf",
            category: "prop",
            blocksLight: true,
            w: 96, h: 44, z: 8,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="48" viewBox="0 0 100 48">
                <rect x="4" y="8" width="94" height="36" rx="4" fill="rgba(0,0,0,0.65)"/>
                <rect x="2" y="4" width="94" height="36" rx="3" fill="#3b1909" stroke="#170802" stroke-width="2.5"/>
                <rect x="6" y="9" width="86" height="11" fill="#1f0d05"/>
                <rect x="6" y="23" width="86" height="11" fill="#1f0d05"/>
                <g stroke="#000" stroke-width="0.6">
                    <rect x="8" y="10" width="5" height="9" fill="#991b1b"/>
                    <rect x="14" y="10" width="4" height="9" fill="#1e40af"/>
                    <rect x="19" y="10" width="6" height="9" fill="#065f46"/>
                    <rect x="26" y="10" width="4" height="9" fill="#92400e"/>
                    <rect x="31" y="10" width="5" height="9" fill="#581c87"/>
                    <rect x="42" y="10" width="6" height="9" fill="#7f1d1d"/>
                    <rect x="49" y="10" width="4" height="9" fill="#b45309"/>
                    <rect x="54" y="10" width="5" height="9" fill="#1e3a8a"/>
                    <rect x="65" y="10" width="6" height="9" fill="#14532d"/>
                    <rect x="72" y="10" width="5" height="9" fill="#831843"/>
                    <rect x="78" y="10" width="6" height="9" fill="#78350f"/>
                    <rect x="85" y="10" width="5" height="9" fill="#991b1b"/>
                    <rect x="10" y="24" width="6" height="9" fill="#1e3a8a"/>
                    <rect x="17" y="24" width="5" height="9" fill="#991b1b"/>
                    <rect x="23" y="24" width="5" height="9" fill="#b45309"/>
                    <rect x="34" y="24" width="6" height="9" fill="#065f46"/>
                    <rect x="41" y="24" width="5" height="9" fill="#581c87"/>
                    <rect x="52" y="24" width="6" height="9" fill="#92400e"/>
                    <rect x="59" y="24" width="5" height="9" fill="#7f1d1d"/>
                    <rect x="70" y="24" width="6" height="9" fill="#1e40af"/>
                    <rect x="77" y="24" width="5" height="9" fill="#065f46"/>
                </g>
                <rect x="4" y="5" width="90" height="3" fill="#5c2810" opacity="0.6"/>
            </svg>`)
        },
        bed: {
            name: "Four-Poster Velvet Bed",
            category: "prop",
            w: 74, h: 92, z: 7,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="100" viewBox="0 0 80 100">
                <rect x="10" y="10" width="64" height="84" rx="6" fill="rgba(0,0,0,0.65)"/>
                <rect x="6" y="6" width="64" height="84" rx="5" fill="#3b1909" stroke="#170802" stroke-width="3"/>
                <rect x="11" y="12" width="54" height="72" rx="3" fill="#e2e8f0"/>
                <rect x="14" y="15" width="21" height="13" rx="4" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.2"/>
                <rect x="41" y="15" width="21" height="13" rx="4" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.2"/>
                <rect x="11" y="34" width="54" height="50" rx="3" fill="#7f1d1d" stroke="#450a0a" stroke-width="1.5"/>
                <rect x="11" y="34" width="54" height="7" fill="#eab308" opacity="0.8"/>
                <circle cx="10" cy="10" r="5" fill="#78350f" stroke="#170802" stroke-width="1.5"/>
                <circle cx="66" cy="10" r="5" fill="#78350f" stroke="#170802" stroke-width="1.5"/>
                <circle cx="10" cy="86" r="5" fill="#78350f" stroke="#170802" stroke-width="1.5"/>
                <circle cx="66" cy="86" r="5" fill="#78350f" stroke="#170802" stroke-width="1.5"/>
            </svg>`)
        },
        tree: {
            name: "Ancient Canopy Oak",
            category: "prop",
            blocksLight: true,
            w: 76, h: 76, z: 9,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
                <defs>
                    <radialGradient id="treeShad" cx="54%" cy="54%" r="48%">
                        <stop offset="0%" stop-color="#000" stop-opacity="0.75"/>
                        <stop offset="75%" stop-color="#000" stop-opacity="0.3"/>
                        <stop offset="100%" stop-color="#000" stop-opacity="0"/>
                    </radialGradient>
                    <radialGradient id="leafBase" cx="38%" cy="35%" r="65%">
                        <stop offset="0%" stop-color="#22543d"/>
                        <stop offset="60%" stop-color="#143524"/>
                        <stop offset="100%" stop-color="#081c11"/>
                    </radialGradient>
                    <radialGradient id="leafMid" cx="35%" cy="32%" r="60%">
                        <stop offset="0%" stop-color="#2f855a"/>
                        <stop offset="65%" stop-color="#1e4e35"/>
                        <stop offset="100%" stop-color="#0f291b"/>
                    </radialGradient>
                    <radialGradient id="leafTop" cx="35%" cy="30%" r="55%">
                        <stop offset="0%" stop-color="#48bb78"/>
                        <stop offset="60%" stop-color="#276749"/>
                        <stop offset="100%" stop-color="#184530"/>
                    </radialGradient>
                </defs>
                <circle cx="51" cy="53" r="42" fill="url(#treeShad)"/>
                <path d="M48,48 L22,74 M48,48 L74,70 M48,48 L46,82 M48,48 L20,36" stroke="#3b2314" stroke-width="5" stroke-linecap="round"/>
                <circle cx="48" cy="48" r="37" fill="url(#leafBase)" stroke="#05120a" stroke-width="2"/>
                <circle cx="31" cy="36" r="22" fill="url(#leafMid)"/>
                <circle cx="63" cy="37" r="21" fill="url(#leafMid)"/>
                <circle cx="34" cy="61" r="21" fill="url(#leafMid)"/>
                <circle cx="61" cy="59" r="20" fill="url(#leafMid)"/>
                <circle cx="47" cy="45" r="23" fill="url(#leafTop)"/>
                <circle cx="37" cy="34" r="12" fill="#68d391" opacity="0.28"/>
                <circle cx="54" cy="38" r="10" fill="#68d391" opacity="0.22"/>
                <circle cx="43" cy="52" r="11" fill="#68d391" opacity="0.18"/>
            </svg>`)
        },
        crystal: {
            name: "Distortion Void Crystal",
            category: "prop",
            blocksLight: true,
            hasLight: true, isAmbientLight: true, lightMult: 2.3,
            w: 58, h: 58, z: 9,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
                <defs>
                    <radialGradient id="crysGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stop-color="#e879f9" stop-opacity="0.75"/>
                        <stop offset="50%" stop-color="#7e22ce" stop-opacity="0.35"/>
                        <stop offset="100%" stop-color="#3b0764" stop-opacity="0"/>
                    </radialGradient>
                    <linearGradient id="shard1" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#f0abfc"/>
                        <stop offset="40%" stop-color="#a855f7"/>
                        <stop offset="100%" stop-color="#3b0764"/>
                    </linearGradient>
                    <linearGradient id="shard2" x1="100%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#38bdf8"/>
                        <stop offset="50%" stop-color="#6366f1"/>
                        <stop offset="100%" stop-color="#1e1b4b"/>
                    </linearGradient>
                </defs>
                <circle cx="40" cy="40" r="38" fill="url(#crysGlow)"/>
                <ellipse cx="40" cy="46" rx="26" ry="20" fill="#090414" stroke="#4c1d95" stroke-width="2"/>
                <polygon points="18,46 10,22 28,28 32,46" fill="url(#shard2)" stroke="#e0e7ff" stroke-width="1"/>
                <polygon points="62,48 70,22 50,30 48,48" fill="url(#shard2)" stroke="#e0e7ff" stroke-width="1"/>
                <polygon points="40,6 56,28 48,64 32,64 24,28" fill="url(#shard1)" stroke="#fdf4ff" stroke-width="1.5"/>
                <polygon points="40,6 56,28 40,44 24,28" fill="#f5d0fe" opacity="0.5"/>
                <polygon points="40,6 40,64 32,64 24,28" fill="#ffffff" opacity="0.25"/>
                <circle cx="20" cy="16" r="2.5" fill="#38bdf8"/>
                <circle cx="64" cy="18" r="2" fill="#f472b6"/>
                <circle cx="40" cy="28" r="4" fill="#ffffff" opacity="0.85"/>
            </svg>`)
        },
        statue: {
            name: "Winged Gargoyle Pedestal",
            category: "prop",
            blocksLight: true,
            w: 54, h: 54, z: 8,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
                <defs>
                    <linearGradient id="wingG" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#94a3b8"/>
                        <stop offset="50%" stop-color="#475569"/>
                        <stop offset="100%" stop-color="#1e293b"/>
                    </linearGradient>
                </defs>
                <rect x="14" y="14" width="52" height="52" rx="7" fill="#1e293b" stroke="#090d14" stroke-width="3"/>
                <rect x="19" y="19" width="42" height="42" rx="4" fill="#334155" stroke="#475569" stroke-width="1.5"/>
                <path d="M40,34 C26,14 10,18 12,38 C18,35 26,38 32,44 Z" fill="url(#wingG)" stroke="#0f172a" stroke-width="2"/>
                <path d="M40,34 C54,14 70,18 68,38 C62,35 54,38 48,44 Z" fill="url(#wingG)" stroke="#0f172a" stroke-width="2"/>
                <ellipse cx="40" cy="43" rx="11" ry="13" fill="#475569" stroke="#0f172a" stroke-width="2"/>
                <circle cx="40" cy="31" r="8.5" fill="#64748b" stroke="#0f172a" stroke-width="2"/>
                <polygon points="33,25 29,16 37,23" fill="#94a3b8" stroke="#0f172a" stroke-width="1.2"/>
                <polygon points="47,25 51,16 43,23" fill="#94a3b8" stroke="#0f172a" stroke-width="1.2"/>
                <circle cx="37" cy="29" r="1.8" fill="#ef4444"/>
                <circle cx="43" cy="29" r="1.8" fill="#ef4444"/>
            </svg>`)
        },
        brazier: {
            name: "Wrought-Iron Ember Brazier",
            category: "prop",
            hasLight: true, isAmbientLight: true, lightMult: 2.2,
            w: 46, h: 46, z: 8,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
                <defs>
                    <radialGradient id="fireHalo" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stop-color="#fde047" stop-opacity="0.95"/>
                        <stop offset="35%" stop-color="#f97316" stop-opacity="0.75"/>
                        <stop offset="70%" stop-color="#dc2626" stop-opacity="0.35"/>
                        <stop offset="100%" stop-color="#7c2d12" stop-opacity="0"/>
                    </radialGradient>
                    <radialGradient id="ironPan" cx="35%" cy="35%" r="65%">
                        <stop offset="0%" stop-color="#57534e"/>
                        <stop offset="65%" stop-color="#292524"/>
                        <stop offset="100%" stop-color="#0c0a09"/>
                    </radialGradient>
                </defs>
                <circle cx="36" cy="36" r="34" fill="url(#fireHalo)"/>
                <g stroke="#0c0a09" stroke-width="2.5" fill="#292524">
                    <rect x="33" y="4" width="6" height="10" rx="2"/>
                    <rect x="33" y="58" width="6" height="10" rx="2"/>
                    <rect x="4" y="33" width="10" height="6" rx="2"/>
                    <rect x="58" y="33" width="10" height="6" rx="2"/>
                </g>
                <circle cx="36" cy="36" r="24" fill="url(#ironPan)" stroke="#0c0a09" stroke-width="3"/>
                <circle cx="36" cy="36" r="19" fill="#451a03" stroke="#78350f" stroke-width="1.5"/>
                <g fill="#991b1b">
                    <circle cx="28" cy="30" r="5"/>
                    <circle cx="43" cy="29" r="5.5"/>
                    <circle cx="30" cy="43" r="5.5"/>
                    <circle cx="42" cy="42" r="5"/>
                </g>
                <path d="M36,14 C44,22 52,26 47,39 C53,36 51,48 40,51 C34,53 23,49 22,39 C19,31 27,23 31,26 C30,19 33,16 36,14 Z" fill="#ea580c" opacity="0.92"/>
                <path d="M36,19 C42,25 46,30 42,40 C40,46 31,46 28,39 C26,33 32,26 36,19 Z" fill="#f97316"/>
                <path d="M36,24 C40,29 41,35 38,40 C35,43 31,40 32,35 C32,30 34,27 36,24 Z" fill="#fde047"/>
                <circle cx="36" cy="35" r="4.5" fill="#ffffff" opacity="0.9"/>
            </svg>`)
        },
        candelabra: {
            name: "Gothic Brass Candelabra",
            category: "prop",
            hasLight: true, isAmbientLight: true, lightMult: 2.1,
            w: 44, h: 44, z: 8,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="68" viewBox="0 0 68 68">
                <defs>
                    <radialGradient id="ghostGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stop-color="#fde047" stop-opacity="0.75"/>
                        <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.28"/>
                        <stop offset="100%" stop-color="#b45309" stop-opacity="0"/>
                    </radialGradient>
                </defs>
                <circle cx="34" cy="34" r="32" fill="url(#ghostGlow)"/>
                <circle cx="34" cy="34" r="16" fill="#271c19" stroke="#b45309" stroke-width="2.5"/>
                <path d="M14,34 L54,34 M34,14 L34,54 M20,20 L48,48 M48,20 L20,48" stroke="#d97706" stroke-width="3" stroke-linecap="round"/>
                <g fill="#f8fafc" stroke="#cbd5e1" stroke-width="1">
                    <circle cx="34" cy="34" r="5.5"/>
                    <circle cx="14" cy="34" r="4.5"/>
                    <circle cx="54" cy="34" r="4.5"/>
                    <circle cx="34" cy="14" r="4.5"/>
                    <circle cx="34" cy="54" r="4.5"/>
                </g>
                <g fill="#f59e0b">
                    <circle cx="34" cy="34" r="3.5"/>
                    <circle cx="14" cy="34" r="3"/>
                    <circle cx="54" cy="34" r="3"/>
                    <circle cx="34" cy="14" r="3"/>
                    <circle cx="34" cy="54" r="3"/>
                </g>
                <g fill="#fef08a">
                    <circle cx="34" cy="34" r="1.8"/>
                    <circle cx="14" cy="34" r="1.3"/>
                    <circle cx="54" cy="34" r="1.3"/>
                    <circle cx="34" cy="14" r="1.3"/>
                    <circle cx="34" cy="54" r="1.3"/>
                </g>
            </svg>`)
        },
        chest: {
            name: "Ornate Royal Treasure Chest",
            category: "prop",
            w: 48, h: 48, z: 8,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
                <defs>
                    <linearGradient id="woodLid" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#451a03"/>
                        <stop offset="28%" stop-color="#9a3412"/>
                        <stop offset="50%" stop-color="#c2410c"/>
                        <stop offset="72%" stop-color="#7c2d12"/>
                        <stop offset="100%" stop-color="#291002"/>
                    </linearGradient>
                    <linearGradient id="goldBand" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#fef08a"/>
                        <stop offset="45%" stop-color="#eab308"/>
                        <stop offset="80%" stop-color="#a16207"/>
                        <stop offset="100%" stop-color="#713f12"/>
                    </linearGradient>
                </defs>
                <rect x="9" y="19" width="56" height="40" rx="7" fill="rgba(0,0,0,0.68)"/>
                <rect x="8" y="16" width="56" height="40" rx="6" fill="url(#woodLid)" stroke="#1c0a00" stroke-width="2.5"/>
                <line x1="10" y1="26" x2="62" y2="26" stroke="#291002" stroke-width="1.5" opacity="0.7"/>
                <line x1="10" y1="46" x2="62" y2="46" stroke="#291002" stroke-width="1.5" opacity="0.7"/>
                <rect x="11" y="31" width="50" height="6" rx="3" fill="#fdba74" opacity="0.22"/>
                <line x1="8" y1="36" x2="64" y2="36" stroke="#0c0400" stroke-width="3"/>
                <rect x="8" y="16" width="56" height="40" rx="6" fill="none" stroke="url(#goldBand)" stroke-width="3.5"/>
                <rect x="17" y="16" width="7" height="40" fill="url(#goldBand)" stroke="#422006" stroke-width="1.2"/>
                <rect x="48" y="16" width="7" height="40" fill="url(#goldBand)" stroke="#422006" stroke-width="1.2"/>
                <polygon points="30,30 42,30 44,36 40,44 32,44 28,36" fill="url(#goldBand)" stroke="#1c0a00" stroke-width="1.8"/>
                <circle cx="36" cy="35" r="2.2" fill="#090d14"/>
                <polygon points="36,35 34.5,40 37.5,40" fill="#090d14"/>
                <circle cx="36" cy="25" r="2.5" fill="#ef4444" stroke="#fef08a" stroke-width="1"/>
            </svg>`)
        },
        table: {
            name: "Grand Banquet Table",
            category: "prop",
            w: 100, h: 52, z: 7,
            src: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="110" height="60" viewBox="0 0 110 60">
                <defs>
                    <linearGradient id="oakTop" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#6b3410"/>
                        <stop offset="50%" stop-color="#54270b"/>
                        <stop offset="100%" stop-color="#3b1a06"/>
                    </linearGradient>
                </defs>
                <g fill="#451a03" stroke="#1c0a00" stroke-width="2">
                    <circle cx="26" cy="7" r="7"/>
                    <circle cx="55" cy="7" r="7"/>
                    <circle cx="84" cy="7" r="7"/>
                    <circle cx="26" cy="53" r="7"/>
                    <circle cx="55" cy="53" r="7"/>
                    <circle cx="84" cy="53" r="7"/>
                </g>
                <rect x="9" y="13" width="96" height="38" rx="6" fill="rgba(0,0,0,0.65)"/>
                <rect x="7" y="10" width="96" height="40" rx="5" fill="url(#oakTop)" stroke="#1c0a00" stroke-width="2.5"/>
                <line x1="9" y1="20" x2="101" y2="20" stroke="#291002" stroke-width="1.4" opacity="0.65"/>
                <line x1="9" y1="30" x2="101" y2="30" stroke="#291002" stroke-width="1.4" opacity="0.65"/>
                <line x1="9" y1="40" x2="101" y2="40" stroke="#291002" stroke-width="1.4" opacity="0.65"/>
                <rect x="20" y="23" width="70" height="14" fill="#7f1d1d" stroke="#eab308" stroke-width="1.2"/>
                <circle cx="26" cy="17" r="5" fill="#94a3b8" stroke="#334155" stroke-width="1.2"/>
                <circle cx="84" cy="43" r="5" fill="#94a3b8" stroke="#334155" stroke-width="1.2"/>
                <ellipse cx="55" cy="30" rx="10" ry="6" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/>
                <ellipse cx="55" cy="30" rx="7" ry="4" fill="#b45309"/>
                <circle cx="43" cy="27" r="3" fill="#f8fafc"/>
                <circle cx="43" cy="27" r="1.5" fill="#fde047"/>
            </svg>`)
        }
    };

    Object.entries(window.STUDIO_PROP_DEFS).forEach(([k, def]) => {
        const img = new Image();
        img.onload = () => {
            window._studioPropImages[k] = img;
            if (window.renderMapStudioPreview) window.renderMapStudioPreview();
        };
        img.src = def.src;
    });

    return window.STUDIO_PROP_DEFS;
};

function createEmptyLevelData(cols = 40, rows = 28, name = '1F Main Floor') {
    return {
        name,
        grid: Array.from({ length: rows }, () => new Uint8Array(cols)),
        carpetVariants: Array.from({ length: rows }, () => new Uint8Array(cols)),
        interiorWalls: [],
        openArchways: [],
        doors: [],
        props: [],
        rooms: []
    };
}

window.mapStudioState = {
    cols: 40, // 2000px
    rows: 28, // 1400px
    gridSize: 50,
    theme: 'mansion',
    roomCount: 9,
    brush: 'floor',
    currentLevelIdx: 1, // 0 = B1 Basement/Crypt, 1 = 1F Main Floor, 2 = 2F Upper Floor
    levels: [
        createEmptyLevelData(40, 28, 'B1 Lower Crypt'),
        createEmptyLevelData(40, 28, '1F Main Floor'),
        createEmptyLevelData(40, 28, '2F Upper Gallery')
    ],
    // Active level convenience getters/setters synced via selectStudioLevel
    grid: [],
    carpetVariants: [],
    interiorWalls: [],
    openArchways: [],
    doors: [],
    props: [],
    rooms: [],
    isPainting: false
};

window.syncActiveLevelPointers = function(idx = window.mapStudioState.currentLevelIdx) {
    const st = window.mapStudioState;
    st.currentLevelIdx = Math.max(0, Math.min(2, idx));
    const lv = st.levels[st.currentLevelIdx];
    st.grid = lv.grid;
    st.carpetVariants = lv.carpetVariants;
    st.interiorWalls = lv.interiorWalls;
    st.openArchways = lv.openArchways;
    st.doors = lv.doors;
    st.props = lv.props;
    st.rooms = lv.rooms;

    document.querySelectorAll('.studio-level-btn').forEach((btn, i) => {
        btn.classList.toggle('active', i === st.currentLevelIdx);
        btn.style.borderColor = i === st.currentLevelIdx ? '#38bdf8' : 'var(--border-color)';
        btn.style.color = i === st.currentLevelIdx ? '#38bdf8' : 'var(--text-main)';
    });
};

window.initMapStudioGrid = function(resetAllLevels = false) {
    const st = window.mapStudioState;
    const levelNames = st.theme === 'mansion'
        ? ['B1 Cellar & Crypt', '1F Grand Manor', '2F Upper Gallery']
        : (st.theme === 'dungeon'
            ? ['B1 Abyssal Vault', '1F Catacomb Nave', '2F High Ossuary']
            : ['B1 Lower Depths', '1F Main Level', '2F Upper Reach']);

    if (resetAllLevels) {
        st.levels = [
            createEmptyLevelData(st.cols, st.rows, levelNames[0]),
            createEmptyLevelData(st.cols, st.rows, levelNames[1]),
            createEmptyLevelData(st.cols, st.rows, levelNames[2])
        ];
    } else {
        st.levels[st.currentLevelIdx] = createEmptyLevelData(st.cols, st.rows, levelNames[st.currentLevelIdx]);
    }
    window.syncActiveLevelPointers(st.currentLevelIdx);
};

window.pickPillarVariant = function(theme = 'mansion') {
    const r = Math.random();
    if (theme === 'cavern' || theme === 'forest') {
        return r < 0.45 ? 'pillar_mossy' : (r < 0.8 ? 'pillar_cracked' : 'pillar_ruined');
    }
    if (theme === 'mansion' || theme === 'tavern') {
        return r < 0.65 ? 'pillar' : (r < 0.90 ? 'pillar_cracked' : 'pillar_ruined');
    }
    if (r < 0.35) return 'pillar';
    if (r < 0.70) return 'pillar_cracked';
    if (r < 0.88) return 'pillar_mossy';
    return 'pillar_ruined';
};

function buildBoundedRoomOnLevel(lv, cols, rows, rx, ry, rw, rh, role, addWalls = true) {
    const idx = lv.rooms.length;
    const rm = {
        id: idx,
        x: rx, y: ry, w: rw, h: rh,
        cx: Math.floor(rx + rw / 2),
        cy: Math.floor(ry + rh / 2),
        role
    };
    lv.rooms.push(rm);

    for (let y = ry; y < ry + rh; y++) {
        for (let x = rx; x < rx + rw; x++) {
            if (y > 0 && y < rows - 1 && x > 0 && x < cols - 1) {
                lv.grid[y][x] = 1;
            }
        }
    }

    if (addWalls) {
        for (let x = rx; x < rx + rw; x++) {
            lv.interiorWalls.push({ dir: 'h', x, y: ry });
            lv.interiorWalls.push({ dir: 'h', x, y: ry + rh });
        }
        for (let y = ry; y < ry + rh; y++) {
            lv.interiorWalls.push({ dir: 'v', x: rx, y });
            lv.interiorWalls.push({ dir: 'v', x: rx + rw, y });
        }
    }
    return rm;
}

// ==========================================
// 1. HAUNTED MANSION / COACHING INN GENERATOR (4 Distinct Wing Topologies + 3 Vertical Floors!)
// ==========================================
function generateMansionLevel(lv, COLS, ROWS, levelIdx, theme, roomCount, stairUpPos, stairDownPos) {
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
    const isMansion = theme === 'mansion';

    const paintCarpet = (y, x, wearChance = 0.14) => {
        if (y <= 0 || y >= ROWS - 1 || x <= 0 || x >= COLS - 1) return;
        lv.grid[y][x] = 2;
        const r = Math.random();
        lv.carpetVariants[y][x] = r < (1 - wearChance) ? 0 : (r < (1 - wearChance * 0.4) ? 1 : 2);
    };

    // Level 0 (B1 Wine Cellar & Secret Crypt) has a tighter subterranean cellar footprint
    // Level 1 (1F Grand Manor) has one of 4 randomized wing topologies
    // Level 2 (2F Upper Gallery) has overlooking bedroom suites and library balconies
    const topology = levelIdx === 0 ? 3 : randInt(0, 3);
    const cW = 10, cX = 15; // Central column x = 15..25
    const wWingW = levelIdx === 0 ? 8 : randInt(9, 11);
    const wX = cX - wWingW;
    const eWingW = wWingW;
    const eX = cX + cW;

    const foyerY = 10, foyerH = 12;
    const spineY = 14;

    // Central Hall / Foyer
    const centerName = levelIdx === 0
        ? 'Subterranean Wine Cellar'
        : (levelIdx === 2 ? 'Upper Grand Landing' : (isMansion ? 'Grand Foyer' : 'Common Taproom'));
    buildBoundedRoomOnLevel(lv, COLS, ROWS, cX, foyerY, cW, foyerH, centerName, true);

    // North Wing (Only on 1F or Courtyard/Cross topologies)
    if (topology !== 1) {
        const northY = 3, northH = 7;
        const northName = levelIdx === 0
            ? 'Family Mausoleum'
            : (levelIdx === 2 ? 'Master Balcony Suite' : (isMansion ? 'Haunted Ballroom' : 'Hearth Banquet Hall'));
        buildBoundedRoomOnLevel(lv, COLS, ROWS, cX, northY, cW, northH, northName, true);

        for (let y = northY + 2; y < foyerY + foyerH - 1; y++) {
            paintCarpet(y, cX + 4);
            paintCarpet(y, cX + 5);
        }
        lv.openArchways.push({ dir: 'h', x: cX + 4, y: foyerY }, { dir: 'h', x: cX + 5, y: foyerY });
    } else {
        for (let y = foyerY + 2; y < foyerY + foyerH - 1; y++) {
            paintCarpet(y, cX + 4);
            paintCarpet(y, cX + 5);
        }
    }

    // West & East Hallway Spines
    const hasWestWing = true;
    const hasEastWing = topology !== 1 || levelIdx === 1; // Topology 1 is an L-Wing Manor

    if (hasWestWing) {
        for (let x = wX; x < cX; x++) {
            paintCarpet(spineY, x);
            paintCarpet(spineY + 1, x);
            lv.interiorWalls.push({ dir: 'h', x, y: spineY });
            lv.interiorWalls.push({ dir: 'h', x, y: spineY + 2 });
        }
        lv.interiorWalls.push({ dir: 'v', x: wX, y: spineY }, { dir: 'v', x: wX, y: spineY + 1 });
        lv.openArchways.push({ dir: 'v', x: cX, y: spineY }, { dir: 'v', x: cX, y: spineY + 1 });

        const wSplit = Math.floor(wWingW / 2);
        const wTop1 = buildBoundedRoomOnLevel(lv, COLS, ROWS, wX, 8, wSplit, 6,
            levelIdx === 0 ? 'Coal Storage' : (levelIdx === 2 ? 'West Guest Room' : 'Conservatory'), true);
        const wTop2 = buildBoundedRoomOnLevel(lv, COLS, ROWS, wX + wSplit, 8, wWingW - wSplit, 6,
            levelIdx === 0 ? 'Alchemy Lab' : (levelIdx === 2 ? 'Music Room' : 'Mahogany Library'), true);
        lv.openArchways.push({ dir: 'h', x: wTop1.cx, y: spineY }, { dir: 'h', x: wTop2.cx, y: spineY });
        lv.openArchways.push({ dir: 'v', x: wX + wSplit, y: wTop1.cy });

        if (topology !== 0 || levelIdx === 1) {
            const wBot = buildBoundedRoomOnLevel(lv, COLS, ROWS, wX, 16, wWingW, 6,
                levelIdx === 0 ? 'Torture Cellar' : (levelIdx === 2 ? 'Nursery' : 'Servants Kitchen'), true);
            lv.openArchways.push({ dir: 'h', x: wBot.cx, y: 16 });
        }
    }

    if (hasEastWing) {
        for (let x = eX; x < eX + eWingW; x++) {
            paintCarpet(spineY, x);
            paintCarpet(spineY + 1, x);
            lv.interiorWalls.push({ dir: 'h', x, y: spineY });
            lv.interiorWalls.push({ dir: 'h', x, y: spineY + 2 });
        }
        lv.interiorWalls.push({ dir: 'v', x: eX + eWingW, y: spineY }, { dir: 'v', x: eX + eWingW, y: spineY + 1 });
        lv.openArchways.push({ dir: 'v', x: eX, y: spineY }, { dir: 'v', x: eX, y: spineY + 1 });

        const eSplit = Math.floor(eWingW / 2);
        const eTop1 = buildBoundedRoomOnLevel(lv, COLS, ROWS, eX, 8, eSplit, 6,
            levelIdx === 0 ? 'Ritual Vault' : (levelIdx === 2 ? 'Portrait Gallery' : 'Banquet Dining Hall'), true);
        const eTop2 = buildBoundedRoomOnLevel(lv, COLS, ROWS, eX + eSplit, 8, eWingW - eSplit, 6,
            levelIdx === 0 ? 'Sealed Crypt' : (levelIdx === 2 ? 'Lord\'s Bedchamber' : 'Study & Parlor'), true);
        lv.openArchways.push({ dir: 'h', x: eTop1.cx, y: spineY }, { dir: 'h', x: eTop2.cx, y: spineY });
        lv.openArchways.push({ dir: 'v', x: eX + eSplit, y: eTop1.cy });

        const eBot = buildBoundedRoomOnLevel(lv, COLS, ROWS, eX, 16, eWingW, 6,
            levelIdx === 0 ? 'Hidden Treasury' : (levelIdx === 2 ? 'Trophy Room' : 'Occult Archive'), true);
        lv.openArchways.push({ dir: 'h', x: eBot.cx, y: 16 });
    }

    for (let x = cX; x < cX + cW; x++) {
        paintCarpet(spineY, x);
        paintCarpet(spineY + 1, x);
    }

    // Place Aligned Multi-Floor Staircases in the Foyer so players can climb Up (to 2F) and Down (to B1)!
    if (levelIdx === 1) {
        lv.props.push({ type: 'stairs_up', x: stairUpPos.x, y: stairUpPos.y });
        lv.props.push({ type: 'stairs_down', x: stairDownPos.x, y: stairDownPos.y });
    } else if (levelIdx === 2) {
        lv.props.push({ type: 'stairs_down', x: stairUpPos.x, y: stairUpPos.y });
    } else if (levelIdx === 0) {
        lv.props.push({ type: 'stairs_up', x: stairDownPos.x, y: stairDownPos.y });
    }

    // Furnish Rooms
    lv.rooms.forEach((rm) => {
        const cx = rm.cx + 0.5, cy = rm.cy + 0.5;
        const role = rm.role || '';
        if (role.includes('Foyer') || role.includes('Landing') || role.includes('Cellar')) {
            lv.props.push({ type: window.pickPillarVariant(theme), x: rm.x + 1.5, y: rm.y + 1.8 });
            lv.props.push({ type: window.pickPillarVariant(theme), x: rm.x + rm.w - 1.5, y: rm.y + 1.8 });
            lv.props.push({ type: isMansion ? 'candelabra' : 'brazier', x: cx, y: rm.y + 2.5 });
        } else if (role.includes('Ballroom') || role.includes('Mausoleum')) {
            lv.props.push({ type: levelIdx === 0 ? 'sarcophagus' : 'statue', x: rm.x + 1.5, y: rm.y + 2.0 });
            lv.props.push({ type: levelIdx === 0 ? 'sarcophagus' : 'statue', x: rm.x + rm.w - 1.5, y: rm.y + 2.0 });
            lv.props.push({ type: isMansion ? 'candelabra' : 'brazier', x: cx, y: cy });
        } else if (role.includes('Library') || role.includes('Archive') || role.includes('Study')) {
            lv.props.push({ type: 'bookshelf', x: cx, y: rm.y + 1.2 });
            lv.props.push({ type: 'candelabra', x: cx, y: cy + 1.0 });
        } else if (role.includes('Dining') || role.includes('Kitchen') || role.includes('Hearth')) {
            lv.props.push({ type: 'table', x: cx, y: cy });
            lv.props.push({ type: 'candelabra', x: rm.x + 1.5, y: rm.y + 1.5 });
        } else if (role.includes('Bed') || role.includes('Guest') || role.includes('Suite') || role.includes('Nursery')) {
            lv.props.push({ type: 'bed', x: rm.x + rm.w - 1.5, y: rm.y + 2.0 });
            lv.props.push({ type: 'chest', x: rm.x + 1.5, y: rm.y + 1.5 });
        } else if (role.includes('Treasury') || role.includes('Vault') || role.includes('Trophy')) {
            lv.props.push({ type: 'chest', x: cx - 1.2, y: cy });
            lv.props.push({ type: 'chest', x: cx + 1.2, y: cy });
            lv.props.push({ type: 'brazier', x: cx, y: cy + 1.5 });
        } else {
            lv.props.push({ type: levelIdx === 0 ? 'sarcophagus' : window.pickPillarVariant(theme), x: rm.x + 1.5, y: cy });
            lv.props.push({ type: isMansion ? 'candelabra' : 'brazier', x: cx + 1.0, y: cy });
        }
    });
}

// ==========================================
// 2. ROYAL CATACOMBS GENERATOR (True Subterranean Dungeon Crawler — Never Uses Mansion Layout!)
// Builds a sprawling network of Crypt Chambers, Burial Alcoves, Rotundas, Sarcophagi & Winding Tunnels
// ==========================================
function generateCatacombDungeonLevel(lv, COLS, ROWS, levelIdx, roomCount, stairUpPos, stairDownPos) {
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    // 1. Create a guaranteed starting chamber around the staircase coordinates so stairs are always inside a room!
    const anchorX = Math.floor(stairUpPos.x) - 3;
    const anchorY = Math.floor(stairUpPos.y) - 2;
    buildBoundedRoomOnLevel(
        lv, COLS, ROWS,
        Math.max(3, Math.min(COLS - 10, anchorX)),
        Math.max(3, Math.min(ROWS - 9, anchorY)),
        7, 6,
        levelIdx === 0 ? 'Abyssal Stairwell' : (levelIdx === 2 ? 'Upper Ossuary Landing' : 'Catacomb Entry Crypt'),
        false
    );

    // 2. Scatter non-overlapping subterranean chambers of varied shapes (Square Vaults, Long Crypts, Ritual Halls)
    const dungeonRoles = [
        'Hall of Sarcophagi', 'Collapsed Ossuary', 'Sunken Ritual Rotunda',
        'Catacomb Crossroads', 'Guard Garrison', 'Plague Mass Grave',
        'High Necromancer Sanctum', 'Sealed Reliquary', 'Pillar Labyrinth'
    ];

    let attempts = 0;
    while (lv.rooms.length < roomCount && attempts < 380) {
        attempts++;
        const isLongCrypt = Math.random() < 0.4;
        const rw = isLongCrypt ? randInt(8, 10) : randInt(5, 7);
        const rh = isLongCrypt ? randInt(4, 5)  : randInt(5, 7);
        const rx = randInt(2, COLS - rw - 3);
        const ry = randInt(2, ROWS - rh - 3);

        const overlaps = lv.rooms.some(r =>
            rx < r.x + r.w + 3 && rx + rw + 3 > r.x &&
            ry < r.y + r.h + 3 && ry + rh + 3 > r.y
        );

        if (!overlaps) {
            const role = dungeonRoles[(lv.rooms.length + levelIdx * 2) % dungeonRoles.length];
            const rm = buildBoundedRoomOnLevel(lv, COLS, ROWS, rx, ry, rw, rh, role, false);

            // Carve burial alcoves (1x1 niches) protruding from the sides of Long Crypts!
            if (isLongCrypt && ry > 3 && ry + rh < ROWS - 3) {
                for (let nx = rx + 1; nx < rx + rw - 1; nx += 2) {
                    lv.grid[ry - 1][nx] = 1;
                    lv.grid[ry + rh][nx] = 1;
                }
            }
        }
    }

    // 3. Connect chambers with a Minimum Spanning Tree + 2 Extra Loop Tunnels (for true dungeon exploration!)
    const connected = new Set([0]);
    const edges = [];
    while (connected.size < lv.rooms.length) {
        let bestA = -1, bestB = -1, bestDist = Infinity;
        connected.forEach(i => {
            for (let j = 0; j < lv.rooms.length; j++) {
                if (connected.has(j)) continue;
                const d = Math.hypot(lv.rooms[i].cx - lv.rooms[j].cx, lv.rooms[i].cy - lv.rooms[j].cy);
                if (d < bestDist) { bestDist = d; bestA = i; bestB = j; }
            }
        });
        if (bestB === -1) break;
        connected.add(bestB);
        edges.push([lv.rooms[bestA], lv.rooms[bestB]]);
    }

    // Add 1 or 2 loop corridors so the dungeon isn't just a linear line
    if (lv.rooms.length >= 5) {
        edges.push([lv.rooms[1], lv.rooms[lv.rooms.length - 1]]);
    }

    // Carve 2-tile wide stone catacomb tunnels
    edges.forEach(([a, b]) => {
        let x = a.cx, y = a.cy;
        while (x !== b.cx) {
            if (lv.grid[y][x] === 0) lv.grid[y][x] = 2;
            if (y + 1 < ROWS - 1 && lv.grid[y + 1][x] === 0) lv.grid[y + 1][x] = 2;
            x += x < b.cx ? 1 : -1;
        }
        while (y !== b.cy) {
            if (lv.grid[y][x] === 0) lv.grid[y][x] = 2;
            if (x + 1 < COLS - 1 && lv.grid[y][x + 1] === 0) lv.grid[y][x + 1] = 2;
            y += y < b.cy ? 1 : -1;
        }
    });

    // 4. Place Aligned Multi-Floor Staircases in the Entry Crypt
    if (levelIdx === 1) {
        lv.props.push({ type: 'stairs_up', x: stairUpPos.x, y: stairUpPos.y });
        lv.props.push({ type: 'stairs_down', x: stairDownPos.x, y: stairDownPos.y });
    } else if (levelIdx === 2) {
        lv.props.push({ type: 'stairs_down', x: stairUpPos.x, y: stairUpPos.y });
    } else if (levelIdx === 0) {
        lv.props.push({ type: 'stairs_up', x: stairDownPos.x, y: stairDownPos.y });
    }

    // 5. Furnish Catacomb Chambers with Sarcophagi, Cracked/Mossy Pillars, Gargoyles, Braziers & Chests
    lv.rooms.slice(1).forEach((rm, idx) => {
        const cx = rm.cx + 0.5, cy = rm.cy + 0.5;
        const role = rm.role || '';

        if (role.includes('Sarcophagi') || role.includes('Grave')) {
            lv.props.push({ type: 'sarcophagus', x: rm.x + 1.5, y: cy });
            lv.props.push({ type: 'sarcophagus', x: rm.x + rm.w - 1.5, y: cy });
            lv.props.push({ type: 'brazier', x: cx, y: cy });
        } else if (role.includes('Rotunda') || role.includes('Sanctum')) {
            lv.props.push({ type: 'statue', x: cx, y: rm.y + 1.5 });
            lv.props.push({ type: 'brazier', x: rm.x + 1.5, y: cy });
            lv.props.push({ type: 'brazier', x: rm.x + rm.w - 1.5, y: cy });
            lv.props.push({ type: 'chest', x: cx, y: rm.y + rm.h - 1.5 });
        } else if (role.includes('Reliquary')) {
            lv.props.push({ type: 'chest', x: cx - 1.0, y: cy });
            lv.props.push({ type: 'chest', x: cx + 1.0, y: cy });
            lv.props.push({ type: 'sarcophagus', x: cx, y: rm.y + 1.5 });
        } else {
            if (rm.w >= 6 && rm.h >= 5) {
                lv.props.push({ type: window.pickPillarVariant('dungeon'), x: rm.x + 1.5, y: rm.y + 1.5 });
                lv.props.push({ type: window.pickPillarVariant('dungeon'), x: rm.x + rm.w - 1.5, y: rm.y + 1.5 });
                lv.props.push({ type: window.pickPillarVariant('dungeon'), x: rm.x + 1.5, y: rm.y + rm.h - 1.5 });
                lv.props.push({ type: window.pickPillarVariant('dungeon'), x: rm.x + rm.w - 1.5, y: rm.y + rm.h - 1.5 });
            } else {
                lv.props.push({ type: window.pickPillarVariant('dungeon'), x: rm.x + 1.5, y: rm.y + 1.5 });
            }
            if (idx % 2 === 0) lv.props.push({ type: 'brazier', x: cx, y: cy });
        }
    });
}

// ==========================================
// 3. ORGANIC BIOME GENERATOR (Forest, Distortion World, Underdark Cavern)
// ==========================================
function generateOrganicBiomeLevel(lv, COLS, ROWS, levelIdx, theme, roomCount, stairUpPos, stairDownPos) {
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    const leaves = [{ x: 2, y: 2, w: COLS - 4, h: ROWS - 4 }];
    while (leaves.length < roomCount && leaves.length < 16) {
        leaves.sort((a, b) => (b.w * b.h) - (a.w * a.h));
        const leaf = leaves.shift();
        const splitHoriz = leaf.w > leaf.h * 1.25 ? false : (leaf.h > leaf.w * 1.25 ? true : Math.random() < 0.5);

        if (splitHoriz && leaf.h >= 12) {
            const split = randInt(6, leaf.h - 6);
            leaves.push({ x: leaf.x, y: leaf.y, w: leaf.w, h: split });
            leaves.push({ x: leaf.x, y: leaf.y + split, w: leaf.w, h: leaf.h - split });
        } else if (!splitHoriz && leaf.w >= 14) {
            const split = randInt(7, leaf.w - 7);
            leaves.push({ x: leaf.x, y: leaf.y, w: split, h: leaf.h });
            leaves.push({ x: leaf.x + split, y: leaf.y, w: leaf.w - split, h: leaf.h });
        } else {
            leaves.push(leaf);
            break;
        }
    }

    const roleNames = {
        cavern: ['Mossy Grotto', 'Stalactite Vault', 'Underground Lake', 'Spider Lair', 'Crystal Cavern'],
        forest: ['Sunlit Glade', 'Druid Grove', 'Ancient Clearing', 'Fey Ring', 'Bandit Camp'],
        distortion: ['Origin Spire', 'Gravity Nexus', 'Shattered Island', 'Reverse Waterfall', 'Giratina\'s Altar']
    };
    const rList = roleNames[theme] || roleNames.cavern;

    leaves.slice(0, roomCount).forEach((leaf, idx) => {
        const rw = Math.max(5, Math.min(leaf.w - 3, randInt(Math.floor(leaf.w * 0.58), leaf.w - 3)));
        const rh = Math.max(5, Math.min(leaf.h - 3, randInt(Math.floor(leaf.h * 0.58), leaf.h - 3)));
        const rx = leaf.x + randInt(1, Math.max(1, leaf.w - rw - 2));
        const ry = leaf.y + randInt(1, Math.max(1, leaf.h - rh - 2));

        const rm = {
            id: idx,
            x: rx, y: ry, w: rw, h: rh,
            cx: Math.floor(rx + rw / 2),
            cy: Math.floor(ry + rh / 2),
            role: rList[idx % rList.length]
        };
        lv.rooms.push(rm);

        for (let y = ry; y < ry + rh; y++) {
            for (let x = rx; x < rx + rw; x++) {
                if (theme === 'cavern' || theme === 'forest') {
                    const dist = Math.hypot((x - (rx + rw / 2)) / (rw / 2), (y - (ry + rh / 2)) / (rh / 2));
                    if (dist <= 1.12) lv.grid[y][x] = 1;
                } else {
                    lv.grid[y][x] = 1;
                }
            }
        }
    });

    const connected = new Set([0]);
    const mstEdges = [];
    while (connected.size < lv.rooms.length) {
        let bestA = -1, bestB = -1, bestDist = Infinity;
        connected.forEach(i => {
            for (let j = 0; j < lv.rooms.length; j++) {
                if (connected.has(j)) continue;
                const d = Math.hypot(lv.rooms[i].cx - lv.rooms[j].cx, lv.rooms[i].cy - lv.rooms[j].cy);
                if (d < bestDist) { bestDist = d; bestA = i; bestB = j; }
            }
        });
        if (bestB === -1) break;
        connected.add(bestB);
        mstEdges.push([lv.rooms[bestA], lv.rooms[bestB]]);
    }

    const cw = theme === 'distortion' ? 1 : 2;
    mstEdges.forEach(([a, b]) => {
        let x = a.cx, y = a.cy;
        while (x !== b.cx) {
            for (let offset = 0; offset < cw; offset++) {
                const py = Math.min(ROWS - 2, y + offset);
                if (lv.grid[py][x] === 0) lv.grid[py][x] = 2;
            }
            x += x < b.cx ? 1 : -1;
        }
        while (y !== b.cy) {
            for (let offset = 0; offset < cw; offset++) {
                const px = Math.min(COLS - 2, x + offset);
                if (lv.grid[y][px] === 0) lv.grid[y][px] = 2;
            }
            y += y < b.cy ? 1 : -1;
        }
    });

    lv.rooms.forEach((rm, idx) => {
        const cx = rm.cx + 0.5, cy = rm.cy + 0.5;
        if (idx === 0) {
            if (levelIdx < 2) lv.props.push({ type: 'stairs_up', x: cx - 1, y: cy });
            if (levelIdx > 0) lv.props.push({ type: 'stairs_down', x: cx + 1, y: cy });
            return;
        }
        if (theme === 'forest') {
            lv.props.push({ type: 'tree', x: rm.x + 1.2, y: rm.y + 1.2 });
            lv.props.push({ type: 'tree', x: rm.x + rm.w - 1.2, y: rm.y + rm.h - 1.2 });
            if (idx % 2 === 0) lv.props.push({ type: 'brazier', x: cx, y: cy });
            if (idx === lv.rooms.length - 1) lv.props.push({ type: 'chest', x: cx + 1, y: cy });
        } else if (theme === 'distortion') {
            lv.props.push({ type: 'crystal', x: rm.x + 1.5, y: rm.y + 1.5 });
            lv.props.push({ type: 'crystal', x: rm.x + rm.w - 1.5, y: rm.y + rm.h - 1.5 });
            if (idx === lv.rooms.length - 1) {
                lv.props.push({ type: 'statue', x: cx, y: cy });
                lv.props.push({ type: 'chest', x: cx, y: cy - 1.5 });
            }
        } else {
            lv.props.push({ type: window.pickPillarVariant('cavern'), x: rm.x + 1.5, y: rm.y + 1.5 });
            if (idx % 2 === 1) lv.props.push({ type: 'crystal', x: cx, y: cy });
            if (idx === lv.rooms.length - 1) lv.props.push({ type: 'chest', x: cx + 1, y: cy });
        }
    });
}

// Generates all 3 vertical floors (B1, 1F, 2F) with aligned staircases!
window.generateStudioArchitecture = function() {
    window.getStudioPropCatalog();
    const st = window.mapStudioState;
    st.theme = document.getElementById('studio-theme-select')?.value || 'mansion';
    st.roomCount = parseInt(document.getElementById('studio-rooms-select')?.value, 10) || 9;

    window.initMapStudioGrid(true);
    const { cols: COLS, rows: ROWS } = st;

    // Aligned Staircase Coordinates across B1, 1F, and 2F
    const stairUpPos   = { x: 17.5, y: 12.0 };
    const stairDownPos = { x: 22.5, y: 19.5 };

    for (let lvIdx = 0; lvIdx < 3; lvIdx++) {
        const lv = st.levels[lvIdx];
        if (st.theme === 'mansion' || st.theme === 'tavern') {
            generateMansionLevel(lv, COLS, ROWS, lvIdx, st.theme, st.roomCount, stairUpPos, stairDownPos);
        } else if (st.theme === 'dungeon') {
            generateCatacombDungeonLevel(lv, COLS, ROWS, lvIdx, st.roomCount, stairUpPos, stairDownPos);
        } else {
            generateOrganicBiomeLevel(lv, COLS, ROWS, lvIdx, st.theme, st.roomCount, stairUpPos, stairDownPos);
        }
    }

    window.syncActiveLevelPointers(1); // Start preview on 1F Main Floor
    window.renderMapStudioPreview();
};

window.compileStudioWalls = function(levelObj = null) {
    const st = window.mapStudioState;
    const lv = levelObj || st;
    const { cols: COLS, rows: ROWS, gridSize: GRID } = st;
    const { grid, doors, interiorWalls, openArchways } = lv;

    if (st.theme === 'forest' || st.theme === 'distortion') {
        return [];
    }

    const edgeMap = new Map();
    const archSet = new Set((openArchways || []).map(a => `${a.dir}:${a.x}:${a.y}`));
    const doorSet = new Set((doors || []).map(d => `${d.dir}:${d.x}:${d.y}`));

    const addEdge = (dir, x, y, isOuter = false) => {
        const k = `${dir}:${x}:${y}`;
        if (doorSet.has(k)) {
            edgeMap.set(k, 'door');
        } else if (!isOuter && archSet.has(k)) {
            edgeMap.delete(k);
        } else if (!edgeMap.has(k)) {
            edgeMap.set(k, 'wall');
        }
    };

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (grid[r][c] === 0) continue;
            if (r === 0 || grid[r - 1][c] === 0) addEdge('h', c, r, true);
            if (r === ROWS - 1 || grid[r + 1][c] === 0) addEdge('h', c, r + 1, true);
            if (c === 0 || grid[r][c - 1] === 0) addEdge('v', c, r, true);
            if (c === COLS - 1 || grid[r][c + 1] === 0) addEdge('v', c + 1, r, true);
        }
    }

    (interiorWalls || []).forEach(w => {
        if (!archSet.has(`${w.dir}:${w.x}:${w.y}`)) {
            addEdge(w.dir, w.x, w.y, false);
        } else {
            edgeMap.delete(`${w.dir}:${w.x}:${w.y}`);
        }
    });

    (doors || []).forEach(d => {
        edgeMap.set(`${d.dir}:${d.x}:${d.y}`, 'door');
    });

    const hSegments = [];
    const vSegments = [];
    edgeMap.forEach((type, key) => {
        const [dir, xs, ys] = key.split(':');
        const x = parseInt(xs, 10);
        const y = parseInt(ys, 10);
        if (dir === 'h') hSegments.push({ y, x1: x, x2: x + 1, type });
        else vSegments.push({ x, y1: y, y2: y + 1, type });
    });

    const mergedWalls = [];
    hSegments.sort((a, b) => a.y - b.y || a.x1 - b.x1);
    for (const seg of hSegments) {
        const prev = mergedWalls[mergedWalls.length - 1];
        if (prev && prev.dir === 'h' && prev.type === 'wall' && seg.type === 'wall' && prev.y1 === seg.y * GRID && prev.x2 === seg.x1 * GRID) {
            prev.x2 = seg.x2 * GRID;
        } else {
            mergedWalls.push({
                id: 'w-' + Math.random().toString(36).slice(2, 8),
                dir: 'h',
                x1: seg.x1 * GRID,
                y1: seg.y * GRID,
                x2: seg.x2 * GRID,
                y2: seg.y * GRID,
                type: seg.type,
                locked: seg.type === 'door',
                open: false
            });
        }
    }

    vSegments.sort((a, b) => a.x - b.x || a.y1 - b.y1);
    for (const seg of vSegments) {
        const prev = mergedWalls[mergedWalls.length - 1];
        if (prev && prev.dir === 'v' && prev.type === 'wall' && seg.type === 'wall' && prev.x1 === seg.x * GRID && prev.y2 === seg.y1 * GRID) {
            prev.y2 = seg.y2 * GRID;
        } else {
            mergedWalls.push({
                id: 'w-' + Math.random().toString(36).slice(2, 8),
                dir: 'v',
                x1: seg.x * GRID,
                y1: seg.y1 * GRID,
                x2: seg.x * GRID,
                y2: seg.y2 * GRID,
                type: seg.type,
                locked: seg.type === 'door',
                open: false
            });
        }
    }
    return mergedWalls;
};

// ==========================================
// SEAMLESS AUTO-TILING CARPET RENDERER
// ==========================================
window.drawSeamlessCarpetCell = function(bCtx, r, c, px, py, GRID, underlayColor = '#2e190e', lvObj = null) {
    const st = window.mapStudioState;
    const lv = lvObj || st;
    const { grid, carpetVariants } = lv;
    const { rows: ROWS, cols: COLS } = st;
    const variant = carpetVariants?.[r]?.[c] || 0;

    const hasN = r > 0 && grid[r - 1][c] === 2;
    const hasS = r < ROWS - 1 && grid[r + 1][c] === 2;
    const hasW = c > 0 && grid[r][c - 1] === 2;
    const hasE = c < COLS - 1 && grid[r][c + 1] === 2;

    const pad = 6;
    const x0 = px + (hasW ? 0 : pad);
    const y0 = py + (hasN ? 0 : pad);
    const x1 = px + GRID - (hasE ? 0 : pad);
    const y1 = py + GRID - (hasS ? 0 : pad);
    const cw = x1 - x0;
    const ch = y1 - y0;

    bCtx.fillStyle = variant === 2 ? '#58111f' : '#6e1426';
    bCtx.fillRect(x0, y0, cw, ch);

    bCtx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255, 215, 140, 0.035)' : 'rgba(0, 0, 0, 0.07)';
    bCtx.fillRect(x0, y0, cw, ch);

    const cx = px + GRID / 2;
    const cy = py + GRID / 2;
    bCtx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
    bCtx.lineWidth = 1;
    bCtx.beginPath();
    bCtx.moveTo(cx, cy - 7);
    bCtx.lineTo(cx + 7, cy);
    bCtx.lineTo(cx, cy + 7);
    bCtx.lineTo(cx - 7, cy);
    bCtx.closePath();
    bCtx.stroke();

    bCtx.strokeStyle = '#d97706';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    if (!hasN) { bCtx.moveTo(x0, y0 + 2); bCtx.lineTo(x1, y0 + 2); }
    if (!hasS) { bCtx.moveTo(x0, y1 - 2); bCtx.lineTo(x1, y1 - 2); }
    if (!hasW) { bCtx.moveTo(x0 + 2, y0); bCtx.lineTo(x0 + 2, y1); }
    if (!hasE) { bCtx.moveTo(x1 - 2, y0); bCtx.lineTo(x1 - 2, y1); }
    bCtx.stroke();

    if (variant === 1) {
        const seedX = ((r * 13 + c * 29) % 16) + 12;
        const seedY = ((r * 23 + c * 17) % 16) + 12;
        bCtx.fillStyle = underlayColor;
        bCtx.strokeStyle = '#450a14';
        bCtx.lineWidth = 1.2;
        bCtx.beginPath();
        bCtx.moveTo(px + seedX, py + seedY);
        bCtx.lineTo(px + seedX + 11, py + seedY + 4);
        bCtx.lineTo(px + seedX + 7, py + seedY + 11);
        bCtx.lineTo(px + seedX - 3, py + seedY + 8);
        bCtx.closePath();
        bCtx.fill();
        bCtx.stroke();
    } else if (variant === 2) {
        const seedX = ((r * 19 + c * 11) % 20) + 15;
        const seedY = ((r * 7 + c * 23) % 20) + 15;
        const rad = ((r + c) % 5) + 7;
        const stainGrad = bCtx.createRadialGradient(px + seedX, py + seedY, 1, px + seedX, py + seedY, rad);
        stainGrad.addColorStop(0, 'rgba(12, 6, 8, 0.55)');
        stainGrad.addColorStop(1, 'rgba(12, 6, 8, 0)');
        bCtx.fillStyle = stainGrad;
        bCtx.beginPath();
        bCtx.arc(px + seedX, py + seedY, rad, 0, Math.PI * 2);
        bCtx.fill();
    }
};

window.renderStudioBakedFloorCanvas = function(targetCanvas, drawEditorOverlay = false, customLevelObj = null) {
    window.getStudioPropCatalog();
    const st = window.mapStudioState;
    const lv = customLevelObj || st;
    const { cols: COLS, rows: ROWS, gridSize: GRID, theme } = st;
    const { grid, props, rooms } = lv;
    const W = COLS * GRID;
    const H = ROWS * GRID;
    targetCanvas.width = W;
    targetCanvas.height = H;
    const bCtx = targetCanvas.getContext('2d');

    if (theme === 'distortion') {
        const vGrad = bCtx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 1250);
        vGrad.addColorStop(0, '#230d3d');
        vGrad.addColorStop(0.5, '#110521');
        vGrad.addColorStop(1, '#04010a');
        bCtx.fillStyle = vGrad;
        bCtx.fillRect(0, 0, W, H);
        for (let i = 0; i < 240; i++) {
            bCtx.fillStyle = i % 3 === 0 ? 'rgba(56, 189, 248, 0.28)' : 'rgba(192, 132, 252, 0.24)';
            bCtx.beginPath();
            bCtx.arc((i * 197) % W, (i * 131) % H, (i % 4) + 1.5, 0, Math.PI * 2);
            bCtx.fill();
        }
    } else if (theme === 'forest') {
        bCtx.fillStyle = '#09180d';
        bCtx.fillRect(0, 0, W, H);
    } else if (theme === 'mansion') {
        bCtx.fillStyle = '#07050a';
        bCtx.fillRect(0, 0, W, H);
    } else {
        bCtx.fillStyle = '#05080c';
        bCtx.fillRect(0, 0, W, H);
    }

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const cell = grid[r][c];
            const px = c * GRID;
            const py = r * GRID;

            if (cell === 0) {
                if (theme === 'forest') {
                    bCtx.fillStyle = (r + c) % 2 === 0 ? '#0c2012' : '#091a0e';
                    bCtx.fillRect(px, py, GRID, GRID);
                    bCtx.strokeStyle = 'rgba(34, 84, 50, 0.35)';
                    bCtx.lineWidth = 1.5;
                    bCtx.beginPath();
                    bCtx.moveTo(px + 18, py + 32); bCtx.lineTo(px + 15, py + 24);
                    bCtx.moveTo(px + 34, py + 18); bCtx.lineTo(px + 37, py + 11);
                    bCtx.stroke();
                }
                if (drawEditorOverlay) {
                    bCtx.strokeStyle = 'rgba(255,255,255,0.03)';
                    bCtx.lineWidth = 1;
                    bCtx.strokeRect(px, py, GRID, GRID);
                }
                continue;
            }

            if (theme === 'distortion') {
                if (cell === 2) {
                    bCtx.fillStyle = 'rgba(56, 189, 248, 0.25)';
                    bCtx.fillRect(px + 5, py + 5, GRID - 10, GRID - 10);
                    bCtx.strokeStyle = '#38bdf8';
                    bCtx.lineWidth = 2;
                    bCtx.strokeRect(px + 5, py + 5, GRID - 10, GRID - 10);
                    bCtx.fillStyle = 'rgba(232, 121, 249, 0.35)';
                    bCtx.fillRect(px + 15, py + 15, GRID - 30, GRID - 30);
                } else {
                    if (r < ROWS - 1 && grid[r + 1][c] === 0) {
                        const cliffGrad = bCtx.createLinearGradient(0, py + GRID, 0, py + GRID + 26);
                        cliffGrad.addColorStop(0, '#2a163d');
                        cliffGrad.addColorStop(1, '#090312');
                        bCtx.fillStyle = cliffGrad;
                        bCtx.fillRect(px, py + GRID, GRID, 26);
                    }
                    bCtx.fillStyle = (r + c) % 2 === 0 ? '#332042' : '#291936';
                    bCtx.fillRect(px, py, GRID, GRID);
                    bCtx.strokeStyle = '#9333ea';
                    bCtx.lineWidth = 1.5;
                    bCtx.strokeRect(px + 1.5, py + 1.5, GRID - 3, GRID - 3);
                }
            } else if (theme === 'forest') {
                if (cell === 2) {
                    bCtx.fillStyle = (r + c) % 2 === 0 ? '#4e3b26' : '#453421';
                    bCtx.fillRect(px, py, GRID, GRID);
                } else {
                    bCtx.fillStyle = (r + c) % 2 === 0 ? '#1d4727' : '#183d21';
                    bCtx.fillRect(px, py, GRID, GRID);
                }
            } else if (theme === 'mansion') {
                const plankColors = ['#3b2214', '#331c10', '#422617', '#2e190e'];
                for (let p = 0; p < 4; p++) {
                    const pyStrip = py + p * 12.5;
                    bCtx.fillStyle = plankColors[(r + c + p) % 4];
                    bCtx.fillRect(px, pyStrip, GRID, 12.5);
                    bCtx.strokeStyle = '#1a0d06';
                    bCtx.lineWidth = 1.2;
                    bCtx.strokeRect(px, pyStrip, GRID, 12.5);
                    const jointX = px + (((r * 17 + c * 31 + p * 19) % 34) + 8);
                    bCtx.strokeStyle = '#140904';
                    bCtx.beginPath();
                    bCtx.moveTo(jointX, pyStrip);
                    bCtx.lineTo(jointX, pyStrip + 12.5);
                    bCtx.stroke();
                }
                if (cell === 2) {
                    window.drawSeamlessCarpetCell(bCtx, r, c, px, py, GRID, '#2e190e', lv);
                }
            } else if (theme === 'tavern') {
                const oakColors = ['#54301a', '#492916', '#5c351d', '#422413'];
                for (let p = 0; p < 3; p++) {
                    const pyStrip = py + p * (GRID / 3);
                    bCtx.fillStyle = oakColors[(r + c + p) % 4];
                    bCtx.fillRect(px, pyStrip, GRID, GRID / 3);
                    bCtx.strokeStyle = '#241208';
                    bCtx.lineWidth = 1.4;
                    bCtx.strokeRect(px, pyStrip, GRID, GRID / 3);
                }
            } else if (theme === 'cavern') {
                bCtx.fillStyle = (r + c) % 2 === 0 ? '#1d1927' : '#171420';
                bCtx.fillRect(px, py, GRID, GRID);
                bCtx.strokeStyle = 'rgba(139, 92, 246, 0.1)';
                bCtx.lineWidth = 1;
                bCtx.strokeRect(px, py, GRID, GRID);
            } else {
                // Royal Catacombs: Weathered Stone Flagstones & Cobble Tunnels
                bCtx.fillStyle = cell === 2
                    ? ((r + c) % 2 === 0 ? '#161c24' : '#12171e')
                    : ((r + c) % 2 === 0 ? '#262f3d' : '#1f2733');
                bCtx.fillRect(px, py, GRID, GRID);
                bCtx.strokeStyle = '#0b0e13';
                bCtx.lineWidth = 2;
                bCtx.strokeRect(px + 1, py + 1, GRID - 2, GRID - 2);
                bCtx.strokeStyle = 'rgba(255,255,255,0.05)';
                bCtx.lineWidth = 1;
                bCtx.strokeRect(px + 4, py + 4, GRID - 8, GRID - 8);
            }
        }
    }

    const walls = window.compileStudioWalls(lv);
    bCtx.save();
    bCtx.lineCap = 'square';
    walls.forEach(seg => {
        if (seg.type === 'door') return;
        bCtx.lineWidth = 16;
        bCtx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
        bCtx.beginPath();
        bCtx.moveTo(seg.x1, seg.y1);
        bCtx.lineTo(seg.x2, seg.y2);
        bCtx.stroke();

        bCtx.lineWidth = 11;
        bCtx.strokeStyle = '#090c10';
        bCtx.beginPath();
        bCtx.moveTo(seg.x1, seg.y1);
        bCtx.lineTo(seg.x2, seg.y2);
        bCtx.stroke();

        bCtx.lineWidth = 7;
        bCtx.strokeStyle = (theme === 'mansion' || theme === 'tavern') ? '#29170e' : '#334155';
        bCtx.beginPath();
        bCtx.moveTo(seg.x1, seg.y1);
        bCtx.lineTo(seg.x2, seg.y2);
        bCtx.stroke();

        bCtx.lineWidth = 2;
        bCtx.strokeStyle = (theme === 'mansion' || theme === 'tavern') ? '#5c341d' : '#64748b';
        bCtx.beginPath();
        bCtx.moveTo(seg.x1, seg.y1);
        bCtx.lineTo(seg.x2, seg.y2);
        bCtx.stroke();
    });
    bCtx.restore();

    if (drawEditorOverlay) {
        bCtx.save();
        bCtx.lineCap = 'round';
        walls.forEach(seg => {
            if (seg.type === 'door') {
                bCtx.lineWidth = 9;
                bCtx.strokeStyle = '#d97706';
                bCtx.beginPath();
                bCtx.moveTo(seg.x1, seg.y1);
                bCtx.lineTo(seg.x2, seg.y2);
                bCtx.stroke();
            }
        });

        const catalog = window.getStudioPropCatalog();
        props.forEach(p => {
            const px = p.x * GRID;
            const py = p.y * GRID;
            const def = catalog[p.type] || catalog.pillar;
            const img = window._studioPropImages[p.type];
            const w = def ? def.w : 50;
            const h = def ? def.h : 50;
            if (img && img.complete && img.naturalWidth > 0) {
                bCtx.drawImage(img, px - w / 2, py - h / 2, w, h);
            } else {
                bCtx.fillStyle = '#fbbf24';
                bCtx.beginPath();
                bCtx.arc(px, py, 14, 0, Math.PI * 2);
                bCtx.fill();
            }
        });

        rooms.forEach(rm => {
            bCtx.font = "bold 12px 'Nunito', sans-serif";
            bCtx.fillStyle = "rgba(255,255,255,0.72)";
            bCtx.textAlign = "center";
            bCtx.fillText(rm.role || `Area ${rm.id + 1}`, (rm.x + rm.w / 2) * GRID, (rm.y + 0.65) * GRID);
        });
        bCtx.restore();
    }
};

window.renderMapStudioPreview = function() {
    const c = document.getElementById('map-studio-canvas');
    if (!c) return;
    window.renderStudioBakedFloorCanvas(c, true);
};

// ==========================================
// LIVE VTT MULTI-FLOOR SWITCHER (Preserves Hero Tokens Across B1 / 1F / 2F!)
// ==========================================
window.switchLiveVttFloor = function(targetFloorIdx) {
    if (!window.activeVttFloorLevels || !window.activeVttFloorLevels[targetFloorIdx]) return;
    window.currentVttFloorIdx = targetFloorIdx;
    const lvData = window.activeVttFloorLevels[targetFloorIdx];

    // Preserve all Player/Hero Tokens currently on the tabletop so they travel with the party!
    const preservedHeroes = Object.values(window.mapAssets || {}).filter(a => a && a.isHero);

    document.getElementById('token-layer').innerHTML = '';
    window.mapAssets = {};
    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({ action: 'tokens_clear', userId: window.myId }));
    }

    window.setMapBackground(lvData.img, lvData.w, lvData.h);
    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({ action: 'set_map_bg', image: lvData.img, w: lvData.w, h: lvData.h }));
    }

    window.vttWalls = lvData.walls || [];
    window.broadcastWallsSync();
    window.renderWallsOverlay();

    Object.values(lvData.assets || {}).forEach(asset => window.placeTokenOnMap(asset, true));
    preservedHeroes.forEach(hero => window.placeTokenOnMap(hero, true));

    document.querySelectorAll('.vtt-live-floor-btn').forEach((btn, i) => {
        btn.style.background = i === targetFloorIdx ? 'var(--accent-main)' : 'rgba(0,0,0,0.5)';
        btn.style.color = i === targetFloorIdx ? '#000' : 'var(--text-main)';
    });

    if (window.addChatLine) {
        window.addChatLine('System', `🪜 Party moved to **${lvData.name}**!`, 'system');
    }
};

window.mountLiveVttFloorSwitcher = function() {
    const rpgView = document.getElementById('rpg-view');
    if (!rpgView || !window.activeVttFloorLevels) return;

    let bar = document.getElementById('vtt-live-floor-bar');
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'vtt-live-floor-bar';
        bar.className = 'panel glass-panel';
        bar.style.cssText = 'position:absolute; top:68px; right:20px; z-index:140; display:flex; flex-direction:column; gap:5px; padding:8px 10px; border-radius:10px; border:1px solid var(--border-color);';
        rpgView.appendChild(bar);
    }

    bar.innerHTML = `<span style="font-size:10px; font-weight:800; color:var(--accent-main); text-transform:uppercase; text-align:center;">🪜 Map Levels</span>`;
    window.activeVttFloorLevels.forEach((lv, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'secondary-btn kokonut-btn vtt-live-floor-btn';
        btn.style.cssText = `padding:5px 10px; font-size:11px; font-weight:bold; ${idx === window.currentVttFloorIdx ? 'background:var(--accent-main); color:#000;' : ''}`;
        btn.textContent = lv.name;
        btn.onclick = () => {
            if (!window.isDM) {
                alert("Only the Dungeon Master can switch the party's active floor level!");
                return;
            }
            window.switchLiveVttFloor(idx);
        };
        bar.appendChild(btn);
    });
};

window.pushStudioMapToLiveVtt = function(saveToVaultOnly = false) {
    const st = window.mapStudioState;
    const GRID = st.gridSize;
    const W = st.cols * GRID;
    const H = st.rows * GRID;
    const catalog = window.getStudioPropCatalog();

    // Compile all 3 vertical levels (B1, 1F, 2F)
    const compiledLevels = st.levels.map((lv, lIdx) => {
        const bakeCanvas = document.createElement('canvas');
        window.renderStudioBakedFloorCanvas(bakeCanvas, false, lv);
        const mapDataUrl = bakeCanvas.toDataURL('image/jpeg', 0.85);
        const walls = window.compileStudioWalls(lv);
        const builtAssets = {};

        lv.props.forEach((p, idx) => {
            const def = catalog[p.type] || catalog.pillar;
            if (!def) return;
            const id = `studio-prop-${lIdx}-${Date.now()}-${idx}`;
            builtAssets[id] = {
                id,
                name: def.name,
                src: def.src,
                type: 'token',
                category: def.category || 'prop',
                stairDir: def.stairDir || 0,
                blocksLight: !!def.blocksLight,
                hasLight: !!def.hasLight,
                isAmbientLight: !!def.isAmbientLight,
                lightMult: def.lightMult || 2.2,
                ownerId: window.myId,
                x: Math.round(p.x * GRID),
                y: Math.round(p.y * GRID),
                w: def.w || 50,
                h: def.h || 50,
                z: def.z || 8,
                hidden: false
            };
        });

        return {
            name: lv.name,
            img: mapDataUrl,
            w: W,
            h: H,
            assets: builtAssets,
            walls: walls,
            rooms: lv.rooms
        };
    });

    const activeFloor = compiledLevels[st.currentLevelIdx] || compiledLevels[1];

    if (saveToVaultOnly) {
        const sceneName = prompt("Enter a name to save this map into your Scene Vault:", `${st.theme.toUpperCase()} (${activeFloor.name})`);
        if (!sceneName) return;
        const scenes = JSON.parse(localStorage.getItem('conflict_scenes') || '[]');
        scenes.push({
            name: sceneName,
            img: activeFloor.img,
            w: W,
            h: H,
            assets: activeFloor.assets,
            walls: activeFloor.walls,
            levels: compiledLevels
        });
        localStorage.setItem('conflict_scenes', JSON.stringify(scenes));
        if (window.addChatLine) window.addChatLine('System', `💾 Saved **${sceneName}** to your Scene Vault!`, 'system');
        alert(`Saved "${sceneName}" to your Scene Vault!`);
        return;
    }

    window.activeVttFloorLevels = compiledLevels;
    window.currentVttFloorIdx = st.currentLevelIdx;

    document.querySelector('[data-tab="rpg"]')?.click();

    setTimeout(() => {
        window.switchLiveVttFloor(st.currentLevelIdx);
        window.mountLiveVttFloorSwitcher();

        if (activeFloor.rooms && activeFloor.rooms.length > 0) {
            const startRoom = activeFloor.rooms[0];
            const heroName = document.querySelector('#dynamic-sheet-container input[data-key="name"]')?.value ||
                             document.getElementById('display-username')?.textContent || 'Hero';
            const heroPortrait = document.getElementById('char-portrait-img')?.src ||
                                 localStorage.getItem('appAvatar') || window.defaultAvatar;
            window.placeTokenOnMap({
                id: `${window.myId}-hero-start`,
                name: heroName,
                src: heroPortrait,
                type: 'token',
                category: 'token',
                isHero: true,
                hasLight: true,
                lightMult: 2.8,
                ownerId: window.myId,
                x: (startRoom.cx + 0.5) * GRID,
                y: (startRoom.cy + 0.5) * GRID,
                w: 50,
                h: 50,
                z: 12
            }, true);
        }

        const shroudMap = {
            dungeon: 'darkness',
            tavern: 'none',
            cavern: 'darkness',
            forest: 'twilight',
            mansion: 'mist',
            distortion: 'abyss'
        };
        const shroudSelect = document.getElementById('vtt-shroud-select');
        if (shroudSelect) {
            shroudSelect.value = shroudMap[st.theme] || 'darkness';
            shroudSelect.dispatchEvent(new Event('change'));
        }
    }, 80);
};

// Double-clicking a Staircase prop on the Live VTT transitions up or down a level!
document.addEventListener('dblclick', (e) => {
    const tokEl = e.target.closest('.asset-item');
    if (!tokEl || !window.activeVttFloorLevels) return;
    const tId = tokEl.id.replace('map-token-', '');
    const asset = window.mapAssets?.[tId];
    if (asset && asset.stairDir) {
        if (!window.isDM) {
            if (window.addChatLine) window.addChatLine('System', '🪜 Ask the DM to transition the party to the next floor!', 'system');
            return;
        }
        const nextIdx = Math.max(0, Math.min(2, window.currentVttFloorIdx + asset.stairDir));
        if (nextIdx !== window.currentVttFloorIdx) {
            window.switchLiveVttFloor(nextIdx);
        }
    }
});

window.injectMapStudioTab = function() {
    const tabContainer = document.querySelector('.tab-container');
    const mainContent = document.querySelector('.main-content');
    if (!tabContainer || !mainContent || document.getElementById('tab-mapmaker-btn')) return;

    const tabBtn = document.createElement('button');
    tabBtn.id = 'tab-mapmaker-btn';
    tabBtn.className = 'tab-btn kokonut-tab';
    tabBtn.setAttribute('data-tab', 'mapmaker');
    tabBtn.style.cssText = 'color:#38bdf8; border-color:rgba(56, 189, 248, 0.35);';
    tabBtn.innerHTML = '🏗️ Map Studio';
    tabContainer.appendChild(tabBtn);

    const view = document.createElement('div');
    view.id = 'mapmaker-view';
    view.className = 'content-wrapper';
    view.style.cssText = 'display:none; height:100%; flex-direction:column; gap:12px; overflow:hidden;';
    view.innerHTML = `
        <div class="panel glass-panel" style="display:flex; justify-content:space-between; align-items:center; padding:12px 18px; flex-wrap:wrap; gap:10px;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <h3 class="rpg-heading" style="margin:0; color:#38bdf8; font-size:16px;">🏗️ Map Studio</h3>
                <select id="studio-theme-select" class="config-select kokonut-select" style="padding:5px 8px !important; font-size:12px !important;">
                    <option value="mansion" selected>👻 Haunted Victorian Mansion (Multi-Wing + 3 Floors)</option>
                    <option value="dungeon">🏰 Royal Catacombs (Labyrinth Crypts + 3 Floors)</option>
                    <option value="forest">🌲 Whispering Forest Glades</option>
                    <option value="distortion">🌀 Distortion World (Cursed Void Islands)</option>
                    <option value="tavern">🍺 Grand Coaching Inn & Manor</option>
                    <option value="cavern">🕸️ Underdark Caverns</option>
                </select>
                <select id="studio-rooms-select" class="config-select kokonut-select" style="padding:5px 8px !important; font-size:12px !important;">
                    <option value="6">Compact (6 Areas/Floor)</option>
                    <option value="9" selected>Standard (9 Areas/Floor)</option>
                    <option value="12">Sprawling (12 Areas/Floor)</option>
                </select>
                <button type="button" class="primary-btn glow-btn kokonut-btn" style="padding:6px 12px; font-size:12px;" onclick="window.generateStudioArchitecture()">🎲 Generate 3-Floor Map</button>
                <button type="button" class="outline-btn kokonut-btn" style="padding:6px 10px; font-size:12px;" onclick="window.initMapStudioGrid(false); window.renderMapStudioPreview();">🗑️ Clear Floor</button>
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:11px; color:var(--text-muted); font-weight:bold;">🪜 Floor:</span>
                <button type="button" class="secondary-btn kokonut-btn studio-level-btn" style="padding:5px 10px; font-size:11px;" onclick="window.syncActiveLevelPointers(0); window.renderMapStudioPreview();">B1 Lower</button>
                <button type="button" class="secondary-btn kokonut-btn studio-level-btn active" style="padding:5px 10px; font-size:11px;" onclick="window.syncActiveLevelPointers(1); window.renderMapStudioPreview();">1F Main</button>
                <button type="button" class="secondary-btn kokonut-btn studio-level-btn" style="padding:5px 10px; font-size:11px;" onclick="window.syncActiveLevelPointers(2); window.renderMapStudioPreview();">2F Upper</button>
                <div style="width:1px; height:18px; background:var(--border-color); margin:0 4px;"></div>
                <button type="button" class="secondary-btn kokonut-btn" style="padding:7px 12px; font-size:12px;" onclick="window.pushStudioMapToLiveVtt(true)">💾 Save</button>
                <button type="button" class="primary-btn glow-btn kokonut-btn" style="padding:7px 14px; font-size:12px; background:#38bdf8; color:#000;" onclick="window.pushStudioMapToLiveVtt(false)">🚀 Push to Live VTT</button>
            </div>
        </div>

        <div class="panel glass-panel" style="display:flex; align-items:center; justify-content:space-between; padding:8px 16px; flex-wrap:wrap; gap:8px;">
            <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;" id="studio-brush-bar">
                <span style="font-size:11px; color:var(--text-muted); font-weight:bold;">🖌️ Brushes:</span>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn active" data-brush="floor" style="padding:4px 9px; font-size:11px;">⬛ Room Floor (3x3)</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="corridor" style="padding:4px 9px; font-size:11px;">🧶 Carpet / Tunnel</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="tear_carpet" style="padding:4px 9px; font-size:11px;">🗡️ Age/Tear Carpet</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="erase" style="padding:4px 9px; font-size:11px;">⛏️ Erase</button>
                <div style="width:1px; height:18px; background:var(--border-color); margin:0 3px;"></div>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="door" style="padding:4px 9px; font-size:11px; color:#fbbf24;">🔒 Locked Door</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="stairs_up" style="padding:4px 9px; font-size:11px;">🪜 Stairs Up</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="stairs_down" style="padding:4px 9px; font-size:11px;">🪜 Stairs Down</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="pillar" style="padding:4px 9px; font-size:11px;">🏛️ Pillar (4 Styles)</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="sarcophagus" style="padding:4px 9px; font-size:11px;">⚰️ Sarcophagus</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="bookshelf" style="padding:4px 9px; font-size:11px;">📚 Bookshelf</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="bed" style="padding:4px 9px; font-size:11px;">🛏️ Bed</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="statue" style="padding:4px 9px; font-size:11px;">🗿 Gargoyle</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="candelabra" style="padding:4px 9px; font-size:11px;">🕯️ Candelabra</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="brazier" style="padding:4px 9px; font-size:11px;">🔥 Brazier</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="chest" style="padding:4px 9px; font-size:11px;">📦 Chest</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="table" style="padding:4px 9px; font-size:11px;">🪑 Table</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="tree" style="padding:4px 9px; font-size:11px;">🌲 Tree</button>
                <button type="button" class="secondary-btn kokonut-btn studio-brush-btn" data-brush="crystal" style="padding:4px 9px; font-size:11px;">💎 Crystal</button>
                <button type="button" class="outline-btn kokonut-btn studio-brush-btn" data-brush="delprop" style="padding:4px 9px; font-size:11px; color:var(--accent-alert);">✕ Del Prop</button>
            </div>
        </div>

        <div class="panel glass-panel" style="flex:1; display:flex; align-items:center; justify-content:center; overflow:auto; padding:10px; background:#040609;">
            <canvas id="map-studio-canvas" width="2000" height="1400" style="max-width:100%; max-height:100%; object-fit:contain; border:1px solid var(--border-color); border-radius:8px; cursor:crosshair; box-shadow:0 12px 40px rgba(0,0,0,0.8);"></canvas>
        </div>
    `;
    mainContent.appendChild(view);

    tabBtn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.content-wrapper').forEach(v => { v.style.display = 'none'; v.style.opacity = 0; });
        tabBtn.classList.add('active');
        view.style.display = 'flex';
        setTimeout(() => { view.style.opacity = 1; }, 30);
        if (!window.mapStudioState.rooms || window.mapStudioState.rooms.length === 0) {
            window.generateStudioArchitecture();
        } else {
            window.renderMapStudioPreview();
        }
    });

    document.querySelectorAll('.tab-btn:not(#tab-mapmaker-btn)').forEach(otherTab => {
        otherTab.addEventListener('click', () => {
            view.style.display = 'none';
            view.style.opacity = 0;
        });
    });

    view.querySelectorAll('.studio-brush-btn').forEach(b => {
        b.addEventListener('click', () => {
            view.querySelectorAll('.studio-brush-btn').forEach(btn => btn.classList.remove('active'));
            b.classList.add('active');
            window.mapStudioState.brush = b.getAttribute('data-brush');
        });
    });

    const studioCanvas = document.getElementById('map-studio-canvas');
    const getGridCell = (e) => {
        const rect = studioCanvas.getBoundingClientRect();
        const scaleX = studioCanvas.width / rect.width;
        const scaleY = studioCanvas.height / rect.height;
        const px = (e.clientX - rect.left) * scaleX;
        const py = (e.clientY - rect.top) * scaleY;
        return {
            c: Math.max(1, Math.min(window.mapStudioState.cols - 2, Math.floor(px / 50))),
            r: Math.max(1, Math.min(window.mapStudioState.rows - 2, Math.floor(py / 50))),
            px, py
        };
    };

    const applyStudioBrush = (e, isClick = false) => {
        const st = window.mapStudioState;
        const { c, r, px, py } = getGridCell(e);
        const b = st.brush;

        if (b === 'floor') {
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    if (r + dy > 0 && r + dy < st.rows - 1 && c + dx > 0 && c + dx < st.cols - 1) {
                        st.grid[r + dy][c + dx] = 1;
                    }
                }
            }
            window.renderMapStudioPreview();
        } else if (b === 'corridor') {
            st.grid[r][c] = 2;
            window.renderMapStudioPreview();
        } else if (b === 'tear_carpet') {
            st.grid[r][c] = 2;
            st.carpetVariants[r][c] = isClick ? ((st.carpetVariants[r][c] + 1) % 3 || 1) : 1;
            window.renderMapStudioPreview();
        } else if (b === 'erase') {
            st.grid[r][c] = 0;
            st.carpetVariants[r][c] = 0;
            window.renderMapStudioPreview();
        } else if (isClick && b === 'door') {
            const gx = Math.round(px / 50);
            const gy = Math.round(py / 50);
            const distV = Math.abs(px - gx * 50);
            const distH = Math.abs(py - gy * 50);
            const dir = distV < distH ? 'v' : 'h';
            const dx = dir === 'v' ? gx : c;
            const dy = dir === 'h' ? gy : r;
            const existingIdx = st.doors.findIndex(d => d.dir === dir && d.x === dx && d.y === dy);
            if (existingIdx !== -1) st.doors.splice(existingIdx, 1);
            else st.doors.push({ dir, x: dx, y: dy, locked: true });
            window.renderMapStudioPreview();
        } else if (isClick && b === 'pillar') {
            const existing = st.props.find(p => window.PILLAR_VARIANT_KEYS.includes(p.type) && Math.hypot(p.x - (c + 0.5), p.y - (r + 0.5)) < 0.9);
            if (existing) {
                const nextIdx = (window.PILLAR_VARIANT_KEYS.indexOf(existing.type) + 1) % window.PILLAR_VARIANT_KEYS.length;
                existing.type = window.PILLAR_VARIANT_KEYS[nextIdx];
            } else {
                st.props.push({ type: window.pickPillarVariant(st.theme), x: c + 0.5, y: r + 0.5 });
            }
            window.renderMapStudioPreview();
        } else if (isClick && ['stairs_up', 'stairs_down', 'sarcophagus', 'bookshelf', 'bed', 'tree', 'crystal', 'statue', 'brazier', 'candelabra', 'chest', 'table'].includes(b)) {
            st.props.push({ type: b, x: c + 0.5, y: r + 0.5 });
            window.renderMapStudioPreview();
        } else if (isClick && b === 'delprop') {
            const idx = st.props.findIndex(p => Math.hypot(p.x - (c + 0.5), p.y - (r + 0.5)) < 1.2);
            if (idx !== -1) {
                st.props.splice(idx, 1);
                window.renderMapStudioPreview();
            }
        }
    };

    studioCanvas?.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        window.mapStudioState.isPainting = true;
        applyStudioBrush(e, true);
    });
    studioCanvas?.addEventListener('mousemove', (e) => {
        if (!window.mapStudioState.isPainting) return;
        applyStudioBrush(e, false);
    });
    window.addEventListener('mouseup', () => {
        window.mapStudioState.isPainting = false;
    });
};

window.initMapmakerToolkit = function() {
    window.getStudioPropCatalog();

    if (!window.activeMapBg) {
        window.vttWalls = [];
        localStorage.removeItem('conflict_vtt_walls');
    }

    window.injectMapStudioTab();

    const toolsBar = document.querySelector('.canvas-tools');
    if (toolsBar && !document.getElementById('wall-tool')) {
        const divider = document.createElement('div');
        divider.style.cssText = 'width:1px; height:20px; background:var(--border-color); margin:0 4px;';

        const wallBtn = document.createElement('button');
        wallBtn.id = 'wall-tool';
        wallBtn.className = 'tool-btn kokonut-btn';
        wallBtn.title = 'Draw Wall (Blocks Light & Movement)';
        wallBtn.innerHTML = '🧱';
        wallBtn.onclick = () => window.setTool('wall');

        const doorBtn = document.createElement('button');
        doorBtn.id = 'door-tool';
        doorBtn.className = 'tool-btn kokonut-btn';
        doorBtn.title = 'Draw Locked Door (Only the DM can click to Unlock/Open in Selector Mode!)';
        doorBtn.innerHTML = '🔒';
        doorBtn.onclick = () => window.setTool('door');

        const delWallBtn = document.createElement('button');
        delWallBtn.id = 'delwall-tool';
        delWallBtn.className = 'tool-btn kokonut-btn';
        delWallBtn.title = 'Click a Wall/Door to Delete (Right-click to Clear All Walls)';
        delWallBtn.innerHTML = '⛏️';
        delWallBtn.onclick = () => window.setTool('delwall');
        delWallBtn.oncontextmenu = (e) => {
            e.preventDefault();
            if (confirm('Clear all walls and doors from the map?')) {
                window.vttWalls = [];
                window.broadcastWallsSync();
                window.renderWallsOverlay();
            }
        };

        const genToolBtn = document.createElement('button');
        genToolBtn.id = 'gen-dungeon-tool';
        genToolBtn.className = 'tool-btn kokonut-btn';
        genToolBtn.title = 'Open Map Studio (Procedural Generator & Dungeon Painter)';
        genToolBtn.innerHTML = '🏗️';
        genToolBtn.onclick = () => document.getElementById('tab-mapmaker-btn')?.click();

        const clearBtn = document.getElementById('clear-canvas-btn');
        toolsBar.insertBefore(wallBtn, clearBtn);
        toolsBar.insertBefore(doorBtn, clearBtn);
        toolsBar.insertBefore(delWallBtn, clearBtn);
        toolsBar.insertBefore(genToolBtn, clearBtn);
        toolsBar.insertBefore(divider, clearBtn);
    }

    const mapLayer = document.getElementById('vtt-map-layer');
    if (mapLayer && !mapLayer.dataset.wallsBound) {
        mapLayer.dataset.wallsBound = '1';

        const getMapCoords = (e) => {
            const rect = mapLayer.getBoundingClientRect();
            let x = (e.clientX - rect.left) / (window.currentZoom || 1);
            let y = (e.clientY - rect.top) / (window.currentZoom || 1);
            if (e.shiftKey || window.currentTool === 'wall' || window.currentTool === 'door') {
                x = Math.round(x / 25) * 25;
                y = Math.round(y / 25) * 25;
            }
            return { x, y };
        };

        const distToSegment = (px, py, x1, y1, x2, y2) => {
            const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
            if (l2 === 0) return Math.hypot(px - x1, py - y1);
            let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
            t = Math.max(0, Math.min(1, t));
            return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
        };

        mapLayer.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            const rect = mapLayer.getBoundingClientRect();
            const rawX = (e.clientX - rect.left) / (window.currentZoom || 1);
            const rawY = (e.clientY - rect.top) / (window.currentZoom || 1);

            if (window.currentTool === 'selector' && !e.target.closest('.asset-item')) {
                const hitDoor = window.vttWalls.find(w => w.type === 'door' && distToSegment(rawX, rawY, w.x1, w.y1, w.x2, w.y2) < 14);
                if (hitDoor) {
                    if (!window.isDM) {
                        if (window.playUiSound) window.playUiSound('mute');
                        if (window.addChatLine) {
                            window.addChatLine('System', '🔒 **This door is locked!** Only the Dungeon Master can unlock and open it.', 'system');
                        }
                        e.stopPropagation();
                        return;
                    }
                    hitDoor.open = !hitDoor.open;
                    window.broadcastWallsSync();
                    window.renderWallsOverlay();
                    if (window.addChatLine) {
                        window.addChatLine('System', hitDoor.open ? '🔓 The DM unlocked and opened a door.' : '🔒 The DM closed and locked a door.', 'system');
                    }
                    e.stopPropagation();
                    return;
                }
            }

            if (window.currentTool === 'delwall') {
                if (!window.isDM) return;
                const idx = window.vttWalls.findIndex(w => distToSegment(rawX, rawY, w.x1, w.y1, w.x2, w.y2) < 16);
                if (idx !== -1) {
                    window.vttWalls.splice(idx, 1);
                    window.broadcastWallsSync();
                    window.renderWallsOverlay();
                }
                e.stopPropagation();
                return;
            }

            if (window.currentTool === 'wall' || window.currentTool === 'door') {
                window.isDrawingWall = true;
                window.wallStartPt = getMapCoords(e);
                window.wallPreviewPt = window.wallStartPt;
                window.renderWallsOverlay();
                e.stopPropagation();
            }
        }, true);

        window.addEventListener('mousemove', (e) => {
            if (!window.isDrawingWall) return;
            window.wallPreviewPt = getMapCoords(e);
            window.renderWallsOverlay();
        });

        window.addEventListener('mouseup', (e) => {
            if (!window.isDrawingWall) return;
            window.isDrawingWall = false;
            const endPt = getMapCoords(e);
            if (window.wallStartPt && Math.hypot(endPt.x - window.wallStartPt.x, endPt.y - window.wallStartPt.y) >= 15) {
                window.vttWalls.push({
                    id: 'w-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
                    x1: window.wallStartPt.x,
                    y1: window.wallStartPt.y,
                    x2: endPt.x,
                    y2: endPt.y,
                    type: window.currentTool === 'door' ? 'door' : 'wall',
                    locked: window.currentTool === 'door',
                    open: false
                });
                window.broadcastWallsSync();
            }
            window.wallStartPt = null;
            window.wallPreviewPt = null;
            window.renderWallsOverlay();
        });
    }

    if (window.socket && !window.socket._wallSyncBound) {
        window.socket._wallSyncBound = true;
        window.socket.addEventListener('message', (ev) => {
            try {
                const data = JSON.parse(ev.data);
                if (data.action === 'vtt_walls_sync' && Array.isArray(data.walls)) {
                    window.vttWalls = data.walls;
                    localStorage.setItem('conflict_vtt_walls', JSON.stringify(window.vttWalls));
                    window.renderWallsOverlay();
                }
            } catch (e) {}
        });
    }

    window.renderWallsOverlay();
};

document.addEventListener('DOMContentLoaded', () => {
    window.getStudioPropCatalog();
    window.injectMapStudioTab();
    setTimeout(window.initMapmakerToolkit, 350);
});