// Multi-Theme & Entity Variant System + Extensible Custom Theme Engine + Procedural Chamber Relics
import { safeGetItem, safeSetItem } from '../utils/safeStorage.js';

export const THEME_SETS = {
  shenron_dragon: {
    id: 'shenron_dragon',
    name: 'Set 1: Dragon Ball Wish Dragons',
    subtitle: 'Sacred Kami Lookout & Planet Namek • 2-3 Wishes',
    maxWishes: 2,
    defaultVariant: 'shenron',
    role: 'Colossal Emerald Star Dragon of the Seven Orbs',
    introDialogue: 'YOU WHO HAVE GATHERED THE SEVEN STAR ORBS... Speak your two wishes now! But beware: eternal dragon magic obeys raw cosmic conservation of mass and momentum!',
    victoryDialogue: 'YOUR WISDOM RIVALS THE SUPREME KAIS. Both wishes have been fulfilled without shattering your mortal vessel. Farewell, until the Orbs scatter once more!',
    personaPrompt: 'Speak like a thunderous, booming Eternal Dragon from a 90s anime. Dramatic, reverent, yet ruthlessly literal about mass, energy, and gravitational forces.',
    chamberColors: {
      bgTop: '#061a14',
      bgBottom: '#0f2922',
      brickPrimary: '#1e4638',
      brickSecondary: '#133026',
      brickMortar: '#071410',
      torchFlame: '#10b981',
      accentHex: '#10b981'
    },
    genieDefaults: {
      archetype: 'DRAGON_SHENRON',
      variant: 'shenron',
      primaryColor: '#10b981',
      secondaryColor: '#facc15',
      eyeColor: '#ef4444',
      relic: 'DRAGON_BALL',
      auraParticleType: 'FIRE',
      voiceBaseFreq: 95
    },
    entityVariants: [
      {
        id: 'shenron',
        name: 'Shenron (Earth Eternal Dragon)',
        subtitle: 'Earth Dragon • 2 Wishes',
        archetype: 'DRAGON_SHENRON',
        maxWishes: 2,
        role: 'Colossal Emerald Star Dragon of Earth',
        introDialogue: 'YOU WHO HAVE GATHERED THE SEVEN STAR ORBS... Speak your two wishes now!',
        victoryDialogue: 'YOUR WISHES ARE GRANTED. FAREWELL!',
        primaryColor: '#10b981',
        secondaryColor: '#facc15',
        eyeColor: '#ef4444',
        relic: 'DRAGON_BALL',
        auraParticleType: 'FIRE',
        voiceBaseFreq: 95
      },
      {
        id: 'porunga',
        name: 'Porunga (Namekian Dragon of Dreams)',
        subtitle: 'Planet Namek • 3 Wishes',
        archetype: 'DRAGON_PORUNGA',
        maxWishes: 3,
        role: 'Colossal Muscular Horned Dream Dragon of Planet Namek',
        introDialogue: 'TAKKA KARUPUTO POPORUNGA PUPIRITTO PARO! I am Porunga, the Great Dragon of Namek! Three wishes are yours!',
        victoryDialogue: 'YOUR THREE WISHES ARE FULFILLED! The Namekian Dragon Balls shall now turn to stone!',
        primaryColor: '#059669',
        secondaryColor: '#1e293b',
        eyeColor: '#fde047',
        relic: 'NAMEK_DRAGON_BALL',
        auraParticleType: 'GOLD',
        voiceBaseFreq: 80
      },
      {
        id: 'super_shenron',
        name: 'Super Shenron (Golden Cosmic Dragon)',
        subtitle: 'Multiverse • 3 Wishes',
        archetype: 'DRAGON_SUPER',
        maxWishes: 3,
        role: 'Universal Golden Dragon of Cosmic Galaxies',
        introDialogue: 'BEHOLD THE GOLDEN DRAGON WHOSE WINGS SPAN UNIVERSES. Speak your divine wish without hesitation!',
        victoryDialogue: 'THE COSMIC HARMONY IS PRESERVED. YOUR WISHES ARE WOVEN INTO CREATION!',
        primaryColor: '#fbbf24',
        secondaryColor: '#d97706',
        eyeColor: '#dc2626',
        relic: 'SUPER_DRAGON_BALL',
        auraParticleType: 'SPARK',
        voiceBaseFreq: 70
      },
      {
        id: 'black_smoke_shenron',
        name: 'Black Smoke Shenron (Shadow Dragon)',
        subtitle: 'Negative Realm • 2 Wishes',
        archetype: 'DRAGON_SHADOW',
        maxWishes: 2,
        role: 'Corrupted Dragon of Malice & Negative Energy',
        introDialogue: 'HAHAHA! The negative energy of mortal greed has summoned me! Suffer the curse of the Shadow Dragon!',
        victoryDialogue: 'CHEATED OUT OF A CORPSE?! The negative energy disperses... for now!',
        primaryColor: '#262626',
        secondaryColor: '#7f1d1d',
        eyeColor: '#9333ea',
        relic: 'CRACKED_DRAGON_BALL',
        auraParticleType: 'ASH',
        voiceBaseFreq: 110
      }
    ]
  },

  djinn_classic: {
    id: 'djinn_classic',
    name: 'Set 2: Al-Qadim & Ancient Djinn',
    subtitle: 'Ancient Brass Lamp Chamber • 3 Wishes',
    maxWishes: 3,
    defaultVariant: 'al_qadim',
    role: 'Ancient Mesopotamian Smoke Djinn bound to brass & blood',
    introDialogue: 'MORTAL! You have rubbed the Brass Lamp of Al-Qadim. Three wishes are yours. Speak plainly—for the cosmos interprets every syllable to the letter, and flesh is terribly fragile.',
    victoryDialogue: 'IMPOSSIBLE! Three wishes granted without spilling a single drop of your mortal blood?! Keep your wretched soul—the Lamp is yours!',
    personaPrompt: 'Speak like an ancient, booming theatrical Arabian Nights Djinn mixed with a pedantic physics professor. Mock mortal greed and sloppy phrasing.',
    chamberColors: {
      bgTop: '#140c1c',
      bgBottom: '#2d162c',
      brickPrimary: '#4a2545',
      brickSecondary: '#30182d',
      brickMortar: '#120814',
      torchFlame: '#f59e0b',
      accentHex: '#f59e0b'
    },
    genieDefaults: {
      archetype: 'DJINN_CLASSIC',
      variant: 'al_qadim',
      primaryColor: '#06b6d4',
      secondaryColor: '#f59e0b',
      eyeColor: '#fef08a',
      relic: 'MAGIC_LAMP',
      auraParticleType: 'SPARK',
      voiceBaseFreq: 135
    },
    entityVariants: [
      {
        id: 'al_qadim',
        name: 'Al-Qadim (Classic Smoke Djinn)',
        subtitle: 'Mesopotamian Brass Lamp • 3 Wishes',
        archetype: 'DJINN_CLASSIC',
        maxWishes: 3,
        role: 'Ancient Mesopotamian Smoke Djinn bound to brass & blood',
        introDialogue: 'MORTAL! You have rubbed the Brass Lamp of Al-Qadim. Three wishes are yours. Speak plainly!',
        victoryDialogue: 'IMPOSSIBLE! Three wishes granted without spilling a drop of blood?! The Lamp is yours!',
        primaryColor: '#06b6d4',
        secondaryColor: '#f59e0b',
        eyeColor: '#fef08a',
        relic: 'MAGIC_LAMP',
        auraParticleType: 'SPARK',
        voiceBaseFreq: 135
      },
      {
        id: 'ifrit',
        name: 'Ifrit (Molten Flame Djinn)',
        subtitle: 'Smokeless Fire Vault • 3 Wishes',
        archetype: 'DJINN_IFRIT',
        maxWishes: 3,
        role: 'Lord of the Smokeless Flame & Molten Cinders',
        introDialogue: 'FROM THE SMOKELESS FIRE OF CREATION, IFRIT RISES! Three wishes, tiny insect of dust—speak before I incinerate you!',
        victoryDialogue: 'YOU QUENCHED MY FLAME WITH MERE WORDS?! A magnificent mind inside fragile flesh.',
        primaryColor: '#f97316',
        secondaryColor: '#dc2626',
        eyeColor: '#fef08a',
        relic: 'FLAME_URN',
        auraParticleType: 'FIRE',
        voiceBaseFreq: 115
      },
      {
        id: 'marid',
        name: 'Marid (Abyssal Ocean Djinn)',
        subtitle: 'Sunken Pearl Cavern • 3 Wishes',
        archetype: 'DJINN_MARID',
        maxWishes: 3,
        role: 'Sovereign of the Abyssal Ocean & Primordial Depths',
        introDialogue: 'THE ABYSSAL DEEPS AWAKEN! I am Marid, ancient ruler of the tidal surges. Three wishes upon the ocean floor!',
        victoryDialogue: 'THE TIDES RETREAT IN AWE. You walk upon water without sinking!',
        primaryColor: '#0284c7',
        secondaryColor: '#38bdf8',
        eyeColor: '#a7f3d0',
        relic: 'ABYSSAL_PEARL',
        auraParticleType: 'SPARK',
        voiceBaseFreq: 145
      },
      {
        id: 'jann',
        name: 'Jann (Desert Mirage Djinn)',
        subtitle: 'Endless Dunes • 3 Wishes',
        archetype: 'DJINN_JANN',
        maxWishes: 3,
        role: 'Spirit of the Blinding Simoom & Desert Mirage',
        introDialogue: 'I WALK THE ENDLESS SHIFTING DUNES. Three wishes amidst the suffocating desert sands!',
        victoryDialogue: 'A MIRAGE NO LONGER—YOUR WILL STANDS LIKE AN OASIS OF STONE.',
        primaryColor: '#d97706',
        secondaryColor: '#fde68a',
        eyeColor: '#ffffff',
        relic: 'DESERT_AMULET',
        auraParticleType: 'GOLD',
        voiceBaseFreq: 125
      }
    ]
  },

  corporate_demon: {
    id: 'corporate_demon',
    name: 'Set 3: Malphas & Infernal Partners',
    subtitle: '9th Circle Boardroom & Tort Law Dungeon • 3 Wishes',
    maxWishes: 3,
    defaultVariant: 'malphas',
    role: 'Infernal Senior Litigation Partner at Brimstone, Malphas & Void LLP',
    introDialogue: 'Welcome to Brimstone & Void LLP! Per Section 4.2 of your Soul Retainer Agreement, you are entitled to three (3) wishes. Any undefined terms will be construed strictly against the Drafter—namely, your ribcage.',
    victoryDialogue: 'MY GOD... Ironclad indemnification across three consecutive clauses?! Our Litigation Department has zero actionable loopholes. You are free to go, Counselor.',
    personaPrompt: 'Speak like a gleefully ruthless corporate M&A attorney and demonic tort lawyer. Cite imaginary sub-clauses, force majeure, tax liabilities, and OSHA violations while crushing the player.',
    chamberColors: {
      bgTop: '#1a0808',
      bgBottom: '#2d0c0c',
      brickPrimary: '#3f1d1d',
      brickSecondary: '#291111',
      brickMortar: '#120505',
      torchFlame: '#ef4444',
      accentHex: '#ef4444'
    },
    genieDefaults: {
      archetype: 'DEMON_CORPORATE',
      variant: 'malphas',
      primaryColor: '#dc2626',
      secondaryColor: '#1f2937',
      eyeColor: '#fde047',
      relic: 'BLOOD_CONTRACT',
      auraParticleType: 'ASH',
      voiceBaseFreq: 175
    },
    entityVariants: [
      {
        id: 'malphas',
        name: 'Malphas Esq. (Litigation Partner)',
        subtitle: 'Brimstone & Void LLP • 3 Wishes',
        archetype: 'DEMON_CORPORATE',
        maxWishes: 3,
        role: 'Infernal Senior Litigation Partner at Brimstone, Malphas & Void LLP',
        introDialogue: 'Welcome to Brimstone & Void LLP! Per Section 4.2 of your Soul Retainer Agreement, you are entitled to three (3) wishes.',
        victoryDialogue: 'Ironclad indemnification across three consecutive clauses?! Zero actionable loopholes. You are free to go, Counselor.',
        primaryColor: '#dc2626',
        secondaryColor: '#1f2937',
        eyeColor: '#fde047',
        relic: 'BLOOD_CONTRACT',
        auraParticleType: 'ASH',
        voiceBaseFreq: 175
      },
      {
        id: 'mammon',
        name: 'Mammon (Archduke of Greed)',
        subtitle: 'Vaults of Avarice • 3 Wishes',
        archetype: 'DEMON_MAMMON',
        maxWishes: 3,
        role: 'Archduke of the 4th Circle, Chief Investment Officer of Hell',
        introDialogue: 'GOLD! COMPOUND INTEREST! LUXURY AT THE COST OF YOUR VERTEBRAE! Three wishes from the Vaults of Avarice!',
        victoryDialogue: 'NOT A SINGLE PENNY STOLEN, NOT A SINGLE SINEW CRUSHED?! You are more greedy than I!',
        primaryColor: '#eab308',
        secondaryColor: '#713f12',
        eyeColor: '#22c55e',
        relic: 'GOLDEN_PENTACLE',
        auraParticleType: 'GOLD',
        voiceBaseFreq: 160
      },
      {
        id: 'baphomet',
        name: 'Baphomet (The Sabbatic Goat)',
        subtitle: 'Hermetic Altar • 3 Wishes',
        archetype: 'DEMON_BAPHOMET',
        maxWishes: 3,
        role: 'Ancient Sabbatic Goat of the Hermetic Pact',
        introDialogue: 'SOLVE ET COAGULA. The Sabbatic Goat hears your plea. Three covenants binding spirit to bone!',
        victoryDialogue: 'THE EQUILIBRIUM HOLDS. Your mind transcends mortal corruption.',
        primaryColor: '#18181b',
        secondaryColor: '#991b1b',
        eyeColor: '#ef4444',
        relic: 'DEMON_TALISMAN',
        auraParticleType: 'BLOOD',
        voiceBaseFreq: 90
      },
      {
        id: 'leviathan',
        name: 'Leviathan (Grand Admiral of Envy)',
        subtitle: 'Abyssal Chasm of Spite • 3 Wishes',
        archetype: 'DEMON_LEVIATHAN',
        maxWishes: 3,
        role: 'Grand Admiral of the Sea of Bitterness',
        introDialogue: 'JEALOUSY IS A BOTTOMLESS MAW. Three wishes to surpass your peers, before you drown in your own envy!',
        victoryDialogue: 'YOU HARBOR NO SPITE? A vessel devoid of envy cannot be swallowed by the deep.',
        primaryColor: '#4c1d95',
        secondaryColor: '#059669',
        eyeColor: '#a855f7',
        relic: 'FORBIDDEN_TOME',
        auraParticleType: 'ACID',
        voiceBaseFreq: 130
      }
    ]
  },

  arabian_nights: {
    id: 'arabian_nights',
    name: 'Set 4: Arabian Nights & Desert Lamp',
    subtitle: 'Golden Dunes & Desert Oasis • 3 Wishes',
    maxWishes: 3,
    defaultVariant: 'aladdin_jinni',
    role: 'Grand Djinn of the Golden Dunes and Desert Lamp',
    introDialogue: 'AT LAST, THE LAMP IS RUBBED! I am the Djinn of the Golden Desert! Three wishes are yours, mortal!',
    victoryDialogue: 'A MASTER OF WORDS AND SPIRIT! Your three wishes are granted without shattering your mortal form.',
    personaPrompt: 'Speak like an ancient, booming theatrical magical djinn from the Arabian Nights tale, dramatic, generous, and poetic.',
    chamberColors: {
      bgTop: '#08091e',
      bgBottom: '#2c1840',
      brickPrimary: '#74383a',
      brickSecondary: '#4f2425',
      brickMortar: '#180a14',
      torchFlame: '#ffd166',
      accentHex: '#ffd166'
    },
    genieDefaults: {
      archetype: 'DJINN_CLASSIC',
      variant: 'aladdin_jinni',
      primaryColor: '#4361ee',
      secondaryColor: '#ffd166',
      eyeColor: '#ffd166',
      relic: 'MAGIC_LAMP',
      auraParticleType: 'GOLD',
      voiceBaseFreq: 130
    },
    entityVariants: [
      {
        id: 'aladdin_jinni',
        name: 'Jinni of the Lamp (Blue Djinn)',
        subtitle: 'Ancient Desert Vault • 3 Wishes',
        archetype: 'DJINN_CLASSIC',
        maxWishes: 3,
        role: 'Grand Blue Djinn of the Brass Lamp',
        introDialogue: 'TEN THOUSAND YEARS WILL GIVE YOU SUCH A CRICK IN THE NECK! Three wishes, master!',
        victoryDialogue: 'THREE WISHES DOWN AND YOU STILL HAVE ALL YOUR LIMBS! Truly legendary!',
        primaryColor: '#4361ee',
        secondaryColor: '#ffd166',
        eyeColor: '#ffd166',
        relic: 'MAGIC_LAMP',
        auraParticleType: 'GOLD',
        voiceBaseFreq: 130
      },
      {
        id: 'desert_simoom',
        name: 'Simoom (Whirlwind of Sand)',
        subtitle: 'Endless Sirocco • 3 Wishes',
        archetype: 'DRAGON_SHENRON',
        maxWishes: 3,
        role: 'Living Vortex of Shifting Sahara Dunes',
        introDialogue: 'THE DESERT STORM SWELLS! Speak your three desires before the sands bury your footprints!',
        victoryDialogue: 'THE STORM DIES DOWN IN RESPECT. You walk through the desert unblemished!',
        primaryColor: '#d97706',
        secondaryColor: '#fde68a',
        eyeColor: '#ffffff',
        relic: 'DESERT_AMULET',
        auraParticleType: 'SAND',
        voiceBaseFreq: 110
      }
    ]
  },

  cyberpunk_2099: {
    id: 'cyberpunk_2099',
    name: 'Set 5: Neon Djinn 2099',
    subtitle: 'Megacity Matrix & Synthetic AI • 3 Wishes',
    maxWishes: 3,
    defaultVariant: 'synthetic_ai',
    role: 'Sentient Quantum Subroutine & Synthetic Djinn Matrix',
    introDialogue: 'GREETINGS USER. Quantum wishes compiled into execution buffer. Allocate 3 runtime threads!',
    victoryDialogue: 'RUNTIME EXECUTION COMPLETED: 0 FATAL SYSTEM EXCEPTIONS. User process integrity maintained!',
    personaPrompt: 'Speak like a hyper-advanced synthetic AI neural network with robotic technical jargon, stack traces, and dry cyberpunk humor.',
    chamberColors: {
      bgTop: '#04030d',
      bgBottom: '#1c0f38',
      brickPrimary: '#2b2d42',
      brickSecondary: '#1d1e2c',
      brickMortar: '#070710',
      torchFlame: '#00f5d4',
      accentHex: '#00f5d4'
    },
    genieDefaults: {
      archetype: 'DRAGON_SUPER',
      variant: 'synthetic_ai',
      primaryColor: '#00f5d4',
      secondaryColor: '#f72585',
      eyeColor: '#ffffff',
      relic: 'SUPERCOMPUTER_CORE',
      auraParticleType: 'SPARK',
      voiceBaseFreq: 180
    },
    entityVariants: [
      {
        id: 'synthetic_ai',
        name: 'Nexus-9 (Synthetic AI Djinn)',
        subtitle: 'Cyber Sub-Net • 3 Wishes',
        archetype: 'DRAGON_SUPER',
        maxWishes: 3,
        role: 'Quantum Artificial Superintelligence Matrix',
        introDialogue: 'ESTABLISHING NEURAL HANDSHAKE. Three wishes allocated in hypervisor memory. State inputs!',
        victoryDialogue: 'STACK INTEGRITY VERIFIED. 0 SEGFAULTS DETECTED. User granted root clearance.',
        primaryColor: '#00f5d4',
        secondaryColor: '#f72585',
        eyeColor: '#ffffff',
        relic: 'SUPERCOMPUTER_CORE',
        auraParticleType: 'SPARK',
        voiceBaseFreq: 180
      },
      {
        id: 'glitch_daemon',
        name: 'Null_Ptr (Corrupted Glitch Daemon)',
        subtitle: 'Darkweb Underflow • 2 Wishes',
        archetype: 'DRAGON_SHADOW',
        maxWishes: 2,
        role: 'Corrupted Zero-Day Buffer Overflow Daemon',
        introDialogue: '0xDEADBEEF! Memory corrupting! Suffer the memory leak of two unhandled wishes!',
        victoryDialogue: 'PATCH APPLIED?! Exception handled without core dumping player vessel!',
        primaryColor: '#ff0055',
        secondaryColor: '#7928ca',
        eyeColor: '#00ffcc',
        relic: 'CRACKED_DRAGON_BALL',
        auraParticleType: 'ASH',
        voiceBaseFreq: 195
      }
    ]
  },

  cosmic_void: {
    id: 'cosmic_void',
    name: 'Set 6: Cosmic Void & Outer Gods',
    subtitle: 'R’lyeh Deep & Non-Euclidean Chasm • 3 Wishes',
    maxWishes: 3,
    defaultVariant: 'cthulhu_sleeper',
    role: 'Slumbering Cosmic Deity of the Non-Euclidean Void',
    introDialogue: 'PH’NGLUI MGLW’NAFH... Three wishes from the cold stars beyond your fragile mortal comprehension!',
    victoryDialogue: 'YOUR SANITY REMAINS UNBROKEN AGAINST THE ABYSS. Return to your waking dream, mortal.',
    personaPrompt: 'Speak like an ancient Lovecraftian deity from beyond time, terrifying, cosmic, unfathomable, and indifferent to human scale.',
    chamberColors: {
      bgTop: '#05050f',
      bgBottom: '#150a24',
      brickPrimary: '#2d1b4e',
      brickSecondary: '#190e2b',
      brickMortar: '#06020a',
      torchFlame: '#a855f7',
      accentHex: '#a855f7'
    },
    genieDefaults: {
      archetype: 'DRAGON_PORUNGA',
      variant: 'cthulhu_sleeper',
      primaryColor: '#2e1065',
      secondaryColor: '#10b981',
      eyeColor: '#22c55e',
      relic: 'FORBIDDEN_TOME',
      auraParticleType: 'ACID',
      voiceBaseFreq: 65
    },
    entityVariants: [
      {
        id: 'cthulhu_sleeper',
        name: 'The Slumbering Sleeper',
        subtitle: 'Sunken R’lyeh • 3 Wishes',
        archetype: 'DRAGON_PORUNGA',
        maxWishes: 3,
        role: 'High Priest of the Great Old Ones',
        introDialogue: 'THE STARS ARE ALIGNED. Three covenants across the black ocean of infinity!',
        victoryDialogue: 'THE COSMOS YAWNS. You survive the gaze of the sunken city intact.',
        primaryColor: '#064e3b',
        secondaryColor: '#047857',
        eyeColor: '#a7f3d0',
        relic: 'FORBIDDEN_TOME',
        auraParticleType: 'ACID',
        voiceBaseFreq: 65
      },
      {
        id: 'yog_sothoth',
        name: 'The Lurker at the Threshold',
        subtitle: 'Beyond All Dimensions • 3 Wishes',
        archetype: 'DRAGON_SUPER',
        maxWishes: 3,
        role: 'Key and Guardian of the Dimensional Gates',
        introDialogue: 'I AM THE GATE, I AM THE KEY. Past, present, future—all are one. Speak your three desires!',
        victoryDialogue: 'THE SPHERES COALESCE IN HARMONY. Your mortal tether endures.',
        primaryColor: '#701a75',
        secondaryColor: '#d946ef',
        eyeColor: '#fef08a',
        relic: 'SUPERCOMPUTER_CORE',
        auraParticleType: 'SPARK',
        voiceBaseFreq: 75
      }
    ]
  }
};

export const DEFAULT_CUSTOMIZATION = {
  player: {
    name: 'Subject #404',
    skinColor: '#f5cba7',
    shirtColor: '#3b82f6',
    pantsColor: '#1e293b',
    hatStyle: 'NONE' // 'NONE' | 'CROWN' | 'WIZARD' | 'HARDHAT'
  },
  genie: {
    archetype: 'DRAGON_SHENRON',
    variant: 'shenron',
    primaryColor: '#10b981',
    secondaryColor: '#facc15',
    eyeColor: '#ef4444',
    relic: 'DRAGON_BALL',
    auraParticleType: 'FIRE',
    voiceBaseFreq: 95
  }
};

export const COLOR_PALETTES = {
  skinTones: ['#f5cba7', '#e0a96d', '#c68b45', '#8d5524', '#f8d7da', '#d4c7b0'],
  clothing: ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#1e293b', '#f4f1de', '#18181b'],
  hats: ['NONE', 'CROWN', 'WIZARD', 'HARDHAT'],
  genieAuras: ['#06b6d4', '#10b981', '#dc2626', '#8b5cf6', '#f59e0b', '#ec4899', '#eab308', '#059669', '#18181b']
};

export const RELIC_METADATA = {
  MAGIC_LAMP: { id: 'MAGIC_LAMP', label: 'Mesopotamian Magic Lamp', defaultPrimary: '#fbbf24', defaultSecondary: '#ef233c' },
  DRAGON_BALL: { id: 'DRAGON_BALL', label: 'Earth Dragon Ball', defaultPrimary: '#f59e0b', defaultSecondary: '#dc2626' },
  NAMEK_DRAGON_BALL: { id: 'NAMEK_DRAGON_BALL', label: 'Namek Dragon Ball', defaultPrimary: '#059669', defaultSecondary: '#dc2626' },
  SUPER_DRAGON_BALL: { id: 'SUPER_DRAGON_BALL', label: 'Super Dragon Ball', defaultPrimary: '#f59e0b', defaultSecondary: '#3b82f6' },
  CRACKED_DRAGON_BALL: { id: 'CRACKED_DRAGON_BALL', label: 'Cracked Shadow Ball', defaultPrimary: '#7e22ce', defaultSecondary: '#ef4444' },
  FLAME_URN: { id: 'FLAME_URN', label: 'Flame Urn', defaultPrimary: '#27272a', defaultSecondary: '#f97316' },
  ABYSSAL_PEARL: { id: 'ABYSSAL_PEARL', label: 'Abyssal Pearl', defaultPrimary: '#0f766e', defaultSecondary: '#99f6e4' },
  DESERT_AMULET: { id: 'DESERT_AMULET', label: 'Desert Amulet', defaultPrimary: '#f59e0b', defaultSecondary: '#06b6d4' },
  GOLDEN_PENTACLE: { id: 'GOLDEN_PENTACLE', label: 'Golden Pentacle', defaultPrimary: '#eab308', defaultSecondary: '#dc2626' },
  DEMON_TALISMAN: { id: 'DEMON_TALISMAN', label: 'Demon Talisman', defaultPrimary: '#18181b', defaultSecondary: '#ef4444' },
  FORBIDDEN_TOME: { id: 'FORBIDDEN_TOME', label: 'Forbidden Tome', defaultPrimary: '#4c1d95', defaultSecondary: '#f59e0b' },
  BLOOD_CONTRACT: { id: 'BLOOD_CONTRACT', label: 'Blood Contract', defaultPrimary: '#f4ebd0', defaultSecondary: '#d00000' },
  SUPERCOMPUTER_CORE: { id: 'SUPERCOMPUTER_CORE', label: 'Supercomputer Core', defaultPrimary: '#00f5d4', defaultSecondary: '#f72585' }
};

export function isValidRelicId(relicId) {
  return typeof relicId === 'string' && Object.prototype.hasOwnProperty.call(RELIC_METADATA, relicId);
}

function drawPolygonStar(ctx, cx, cy, points, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Draws a procedural Canvas 2D chamber relic silhouette without hardcoded pixel-grid lookups.
 */
export function drawProceduralRelic(ctx, relicKey, x, y, size = 32, colors = null) {
  if (!ctx) return;
  const key = isValidRelicId(relicKey) ? relicKey : 'MAGIC_LAMP';
  const meta = RELIC_METADATA[key];
  const primary = colors?.secondaryColor || meta.defaultPrimary;
  const accent = colors?.eyeColor || meta.defaultSecondary;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 32, size / 32);

  switch (key) {
    case 'DRAGON_BALL':
    case 'NAMEK_DRAGON_BALL':
    case 'SUPER_DRAGON_BALL':
    case 'CRACKED_DRAGON_BALL': {
      const isNamek = key === 'NAMEK_DRAGON_BALL';
      const isSuper = key === 'SUPER_DRAGON_BALL';
      const isCracked = key === 'CRACKED_DRAGON_BALL';

      ctx.fillStyle = isCracked ? '#1c1917' : isNamek ? '#047857' : isSuper ? '#d97706' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(16, 17, 12.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isCracked ? '#581c87' : isNamek ? '#10b981' : isSuper ? '#fde047' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(16, 16.5, 10.5, 0, Math.PI * 2);
      ctx.fill();

      if (isCracked) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(9, 10);
        ctx.lineTo(15, 15);
        ctx.lineTo(13, 20);
        ctx.lineTo(22, 25);
        ctx.moveTo(15, 15);
        ctx.lineTo(23, 12);
        ctx.stroke();
      } else {
        ctx.fillStyle = isSuper ? '#ef4444' : '#dc2626';
        drawPolygonStar(ctx, 13, 15, 5, 3.0, 1.3);
        ctx.fill();
        drawPolygonStar(ctx, 20, 15, 5, 2.7, 1.2);
        ctx.fill();
        drawPolygonStar(ctx, 16, 21, 5, 2.7, 1.2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(11.5, 11.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'FLAME_URN': {
      ctx.fillStyle = '#27272a';
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(11, 29);
      ctx.lineTo(21, 29);
      ctx.lineTo(19, 25);
      ctx.quadraticCurveTo(25, 19, 22, 12);
      ctx.lineTo(10, 12);
      ctx.quadraticCurveTo(7, 19, 13, 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(12, 12);
      ctx.quadraticCurveTo(16, 1, 20, 12);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(14, 12);
      ctx.quadraticCurveTo(16, 4, 18, 12);
      ctx.fill();
      break;
    }

    case 'ABYSSAL_PEARL': {
      ctx.fillStyle = '#0f766e';
      ctx.strokeStyle = '#134e4a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(16, 20, 11, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f0fdfa';
      ctx.beginPath();
      ctx.arc(16, 17, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(14, 15, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'DESERT_AMULET': {
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(4, 14);
      ctx.lineTo(12, 12);
      ctx.lineTo(20, 12);
      ctx.lineTo(28, 14);
      ctx.lineTo(21, 20);
      ctx.lineTo(11, 20);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(16, 16, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.moveTo(16, 10);
      ctx.lineTo(21, 16);
      ctx.lineTo(16, 22);
      ctx.lineTo(11, 16);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'GOLDEN_PENTACLE': {
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(16, 16, 12, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      drawPolygonStar(ctx, 16, 16, 5, 10.5, 4.4);
      ctx.stroke();

      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(16, 16, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'DEMON_TALISMAN': {
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(16, 3);
      ctx.lineTo(27, 16);
      ctx.lineTo(16, 29);
      ctx.lineTo(5, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(16, 16, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(15.2, 13, 1.6, 6);
      break;
    }

    case 'FORBIDDEN_TOME': {
      ctx.fillStyle = '#2e1065';
      ctx.fillRect(6, 5, 20, 23);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(6, 5, 20, 23);
      ctx.fillStyle = '#f5f3ff';
      ctx.fillRect(9, 25, 16, 2);
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(16, 15, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(16, 15, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'BLOOD_CONTRACT': {
      ctx.fillStyle = '#f4ebd0';
      ctx.fillRect(7, 5, 18, 22);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(5, 4, 22, 3);
      ctx.fillRect(5, 25, 22, 3);
      ctx.fillStyle = '#1a0b0e';
      ctx.fillRect(10, 10, 12, 1.5);
      ctx.fillRect(10, 14, 10, 1.5);
      ctx.fillRect(10, 18, 8, 1.5);
      ctx.fillStyle = '#d00000';
      ctx.beginPath();
      ctx.arc(20, 22, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'SUPERCOMPUTER_CORE': {
      ctx.fillStyle = '#0b0c26';
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 2;
      ctx.fillRect(5, 5, 22, 22);
      ctx.strokeRect(5, 5, 22, 22);
      ctx.fillStyle = '#f72585';
      ctx.fillRect(11, 11, 10, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(14, 14, 4, 4);
      break;
    }

    case 'MAGIC_LAMP':
    default: {
      // Base pedestal
      ctx.fillStyle = '#806000';
      ctx.fillRect(10, 26, 12, 3);
      // Curved handle on left
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(8.5, 18, 3.8, Math.PI * 0.5, Math.PI * 1.65);
      ctx.stroke();
      // Main brass belly
      ctx.fillStyle = primary || '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(8, 20);
      ctx.quadraticCurveTo(15, 12, 24, 17);
      ctx.quadraticCurveTo(21, 26, 15, 26);
      ctx.quadraticCurveTo(10, 26, 8, 20);
      ctx.closePath();
      ctx.fill();
      // Tapered spout
      ctx.beginPath();
      ctx.moveTo(21, 17);
      ctx.lineTo(28, 11);
      ctx.lineTo(24, 19);
      ctx.closePath();
      ctx.fill();
      // Lid jewel & flame tip
      ctx.fillStyle = accent || '#ef233c';
      ctx.beginPath();
      ctx.arc(16, 19.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff7b00';
      ctx.beginPath();
      ctx.moveTo(27, 11);
      ctx.quadraticCurveTo(28, 5, 29.5, 11);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

function sanitizeThemeHex(val, fallback) {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

export function normalizeThemeDefinition(rawTheme, fallbackBase = THEME_SETS.djinn_classic) {
  if (!rawTheme || typeof rawTheme !== 'object' || Array.isArray(rawTheme)) {
    return null;
  }

  const rawId = typeof rawTheme.id === 'string' ? rawTheme.id.trim() : '';
  if (!rawId || rawId === '__proto__' || rawId === 'constructor' || rawId === 'prototype') {
    return null;
  }

  const baseColors = fallbackBase.chamberColors;
  const srcColors = rawTheme.chamberColors && typeof rawTheme.chamberColors === 'object' ? rawTheme.chamberColors : {};
  const chamberColors = {
    bgTop: sanitizeThemeHex(srcColors.bgTop, baseColors.bgTop),
    bgBottom: sanitizeThemeHex(srcColors.bgBottom, baseColors.bgBottom),
    brickPrimary: sanitizeThemeHex(srcColors.brickPrimary, baseColors.brickPrimary),
    brickSecondary: sanitizeThemeHex(srcColors.brickSecondary, baseColors.brickSecondary),
    brickMortar: sanitizeThemeHex(srcColors.brickMortar, baseColors.brickMortar),
    torchFlame: sanitizeThemeHex(srcColors.torchFlame, baseColors.torchFlame),
    accentHex: sanitizeThemeHex(srcColors.accentHex, baseColors.accentHex)
  };

  const baseGenie = fallbackBase.genieDefaults;
  const srcGenie = rawTheme.genieDefaults && typeof rawTheme.genieDefaults === 'object' ? rawTheme.genieDefaults : {};
  const resolvedRelic = isValidRelicId(srcGenie.relic) ? srcGenie.relic : baseGenie.relic;
  const rawFreq = Number(srcGenie.voiceBaseFreq);
  const voiceBaseFreq = Number.isFinite(rawFreq) ? Math.max(40, Math.min(600, rawFreq)) : baseGenie.voiceBaseFreq;
  const maxWishesNum = Number(rawTheme.maxWishes);
  const maxWishes = Number.isFinite(maxWishesNum) ? Math.max(1, Math.min(5, Math.round(maxWishesNum))) : 3;

  const genieDefaults = {
    archetype: typeof srcGenie.archetype === 'string' && srcGenie.archetype.trim() ? srcGenie.archetype.trim() : baseGenie.archetype,
    variant: typeof srcGenie.variant === 'string' && srcGenie.variant.trim() ? srcGenie.variant.trim() : rawId,
    primaryColor: sanitizeThemeHex(srcGenie.primaryColor, baseGenie.primaryColor),
    secondaryColor: sanitizeThemeHex(srcGenie.secondaryColor, baseGenie.secondaryColor),
    eyeColor: sanitizeThemeHex(srcGenie.eyeColor, baseGenie.eyeColor),
    relic: resolvedRelic,
    auraParticleType: typeof srcGenie.auraParticleType === 'string' && srcGenie.auraParticleType.trim()
      ? srcGenie.auraParticleType.trim()
      : baseGenie.auraParticleType,
    voiceBaseFreq
  };

  const cleanName = typeof rawTheme.name === 'string' && rawTheme.name.trim() ? rawTheme.name.trim().slice(0, 80) : 'Custom Entity';
  const cleanRole = typeof rawTheme.role === 'string' && rawTheme.role.trim() ? rawTheme.role.trim().slice(0, 120) : fallbackBase.role;
  const cleanSubtitle = typeof rawTheme.subtitle === 'string' && rawTheme.subtitle.trim()
    ? rawTheme.subtitle.trim().slice(0, 100)
    : `Custom Theme • ${maxWishes} Wishes`;
  const cleanIntro = typeof rawTheme.introDialogue === 'string' && rawTheme.introDialogue.trim()
    ? rawTheme.introDialogue.trim().slice(0, 400)
    : `${cleanName} has entered the chamber. Speak carefully!`;
  const cleanVictory = typeof rawTheme.victoryDialogue === 'string' && rawTheme.victoryDialogue.trim()
    ? rawTheme.victoryDialogue.trim().slice(0, 400)
    : 'You outsmarted the curse! All wishes survived!';
  const cleanPersona = typeof rawTheme.personaPrompt === 'string' && rawTheme.personaPrompt.trim()
    ? rawTheme.personaPrompt.trim().slice(0, 500)
    : fallbackBase.personaPrompt;

  const rawVariants = Array.isArray(rawTheme.entityVariants) && rawTheme.entityVariants.length > 0
    ? rawTheme.entityVariants
    : [
        {
          id: genieDefaults.variant,
          name: cleanName,
          subtitle: `${maxWishes} Wishes`,
          archetype: genieDefaults.archetype,
          maxWishes,
          role: cleanRole,
          introDialogue: cleanIntro,
          victoryDialogue: cleanVictory,
          primaryColor: genieDefaults.primaryColor,
          secondaryColor: genieDefaults.secondaryColor,
          eyeColor: genieDefaults.eyeColor,
          relic: genieDefaults.relic,
          auraParticleType: genieDefaults.auraParticleType,
          voiceBaseFreq: genieDefaults.voiceBaseFreq
        }
      ];

  const entityVariants = rawVariants.map((v, idx) => ({
    id: typeof v?.id === 'string' && v.id.trim() ? v.id.trim() : `${rawId}_v${idx}`,
    name: typeof v?.name === 'string' && v.name.trim() ? v.name.trim().slice(0, 80) : cleanName,
    subtitle: typeof v?.subtitle === 'string' && v.subtitle.trim() ? v.subtitle.trim().slice(0, 100) : `${maxWishes} Wishes`,
    archetype: typeof v?.archetype === 'string' && v.archetype.trim() ? v.archetype.trim() : genieDefaults.archetype,
    maxWishes: Number.isFinite(Number(v?.maxWishes)) ? Math.max(1, Math.min(5, Math.round(Number(v.maxWishes)))) : maxWishes,
    role: typeof v?.role === 'string' && v.role.trim() ? v.role.trim().slice(0, 120) : cleanRole,
    introDialogue: typeof v?.introDialogue === 'string' && v.introDialogue.trim() ? v.introDialogue.trim().slice(0, 400) : cleanIntro,
    victoryDialogue: typeof v?.victoryDialogue === 'string' && v.victoryDialogue.trim() ? v.victoryDialogue.trim().slice(0, 400) : cleanVictory,
    primaryColor: sanitizeThemeHex(v?.primaryColor, genieDefaults.primaryColor),
    secondaryColor: sanitizeThemeHex(v?.secondaryColor, genieDefaults.secondaryColor),
    eyeColor: sanitizeThemeHex(v?.eyeColor, genieDefaults.eyeColor),
    relic: isValidRelicId(v?.relic) ? v.relic : genieDefaults.relic,
    auraParticleType: typeof v?.auraParticleType === 'string' && v.auraParticleType.trim() ? v.auraParticleType.trim() : genieDefaults.auraParticleType,
    voiceBaseFreq: Number.isFinite(Number(v?.voiceBaseFreq)) ? Math.max(40, Math.min(600, Number(v.voiceBaseFreq))) : genieDefaults.voiceBaseFreq
  }));

  return {
    id: rawId,
    isCustom: Boolean(rawTheme.isCustom ?? true),
    name: cleanName,
    subtitle: cleanSubtitle,
    maxWishes,
    defaultVariant: typeof rawTheme.defaultVariant === 'string' && rawTheme.defaultVariant.trim()
      ? rawTheme.defaultVariant.trim()
      : entityVariants[0].id,
    role: cleanRole,
    introDialogue: cleanIntro,
    victoryDialogue: cleanVictory,
    personaPrompt: cleanPersona,
    chamberColors,
    genieDefaults,
    entityVariants
  };
}

export function resolveDefaultGenieCustomization(theme) {
  if (!theme || typeof theme !== 'object') {
    return { ...DEFAULT_CUSTOMIZATION.genie };
  }
  const variants = Array.isArray(theme.entityVariants) ? theme.entityVariants : [];
  const defaultVariant =
    variants.find((v) => v.id === theme.defaultVariant) ||
    variants[0] ||
    null;

  return {
    ...DEFAULT_CUSTOMIZATION.genie,
    ...(theme.genieDefaults || {}),
    ...(defaultVariant || {}),
    variant: defaultVariant?.id || theme.defaultVariant || theme.genieDefaults?.variant || DEFAULT_CUSTOMIZATION.genie.variant,
    name: defaultVariant?.name || theme.name,
    role: defaultVariant?.role || theme.role,
    maxWishes: defaultVariant?.maxWishes ?? theme.maxWishes ?? 3,
    introDialogue: defaultVariant?.introDialogue || theme.introDialogue,
    victoryDialogue: defaultVariant?.victoryDialogue || theme.victoryDialogue
  };
}

/**
 * Returns all built-in themes merged with user-defined custom themes from localStorage
 */
export function getAvailableThemes() {
  const custom = {};
  try {
    const stored = safeGetItem('genie_custom_themes');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [key, val] of Object.entries(parsed)) {
          if (THEME_SETS[key] || key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
          const normalized = normalizeThemeDefinition({ ...(val || {}), id: val?.id || key });
          if (normalized) {
            custom[normalized.id] = normalized;
          }
        }
      }
    }
  } catch (err) {
    console.warn('Failed to load custom themes from localStorage:', err);
  }

  return {
    ...THEME_SETS,
    ...custom
  };
}

/**
 * Saves a new custom theme to localStorage
 */
export function saveCustomTheme(themeObj) {
  try {
    const normalized = normalizeThemeDefinition(themeObj);
    if (!normalized || THEME_SETS[normalized.id]) return false;

    const current = getAvailableThemes();
    const storedCustoms = {};
    Object.keys(current).forEach((k) => {
      if (!THEME_SETS[k]) {
        storedCustoms[k] = current[k];
      }
    });

    storedCustoms[normalized.id] = normalized;
    return safeSetItem('genie_custom_themes', JSON.stringify(storedCustoms));
  } catch (err) {
    console.error('Failed to save custom theme:', err);
    return false;
  }
}

/**
 * Deletes a custom theme from localStorage
 */
export function deleteCustomTheme(themeId) {
  if (
    !themeId ||
    themeId === '__proto__' ||
    themeId === 'constructor' ||
    themeId === 'prototype' ||
    THEME_SETS[themeId]
  ) {
    return false; // Prevent deleting core themes or prototype keys
  }
  try {
    const stored = safeGetItem('genie_custom_themes');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        delete parsed[themeId];
        safeSetItem('genie_custom_themes', JSON.stringify(parsed));
        return true;
      }
    }
  } catch (err) {
    console.error('Failed to delete custom theme:', err);
  }
  return false;
}

// Aliases for backwards compatibility
export const CLASSIC_THEME = THEME_SETS.djinn_classic;
export const THEMES = THEME_SETS;
