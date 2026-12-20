import type {
  EnemyArchetype,
  MusicTrackId,
  RelicDefinition,
  RelicFamily,
  RelicId,
  SanctuaryUpgradeKey,
  StageDefinition,
} from './types';

export const ROOM_WIDTH = 960;
export const ROOM_HEIGHT = 600;
export const WALL_THICKNESS = 58;
export const DOOR_WIDTH = 104;

export interface MusicTrackInfo {
  id: MusicTrackId;
  title: string;
  subtitle: string;
  url: string;
}

export const MUSIC_TRACKS: Record<MusicTrackId, MusicTrackInfo> = {
  morde_lambe: {
    id: 'morde_lambe',
    title: 'Morde & Lambe',
    subtitle: 'Tema Original · Órgão & Ação',
    url: '/assets/aistudio/Morde_e_Lambe_8545bdf5.mp3',
  },
  sombras_eternas: {
    id: 'sombras_eternas',
    title: 'Sombras Eternas',
    subtitle: 'Tema Noturno · Orquestra & Synth',
    url: '/assets/aistudio/Sombras_Eternas_353269ac.mp3',
  },
};

export const THEME_MUSIC_URL = MUSIC_TRACKS.morde_lambe.url;
export const SECOND_MUSIC_URL = MUSIC_TRACKS.sombras_eternas.url;
export const BITE_VOICE_URL = '/assets/aistudio/WhatsApp_Ptt_2026-12-18_at_18.11.12_ed43ee89.ogg';
export const LICK_VOICE_URL = '/assets/aistudio/WhatsApp_Ptt_2026-12-18_at_18.11.18_f9546afd.ogg';
export const CATHEDRAL_ART_URL = '/assets/aistudio/rpg_de_vampiro_5a0d77cb_a0525c5f.jpg';
export const COUNCIL_ART_URL = '/assets/aistudio/rpg_de_vampiro_118bc36f_504524ce.jpg';

export interface SanctuaryUpgradeMeta {
  key: SanctuaryUpgradeKey;
  name: string;
  subtitle: string;
  effectPerLevel: string;
  baseCost: number;
  costStep: number;
  maxLevel: number;
  accent: 'crimson' | 'teal' | 'gold';
}

export const SANCTUARY_UPGRADES: SanctuaryUpgradeMeta[] = [
  {
    key: 'vitality',
    name: 'Vitalidade Ancestral',
    subtitle: 'Reserva de Sangue',
    effectPerLevel: '+4 Sangue Máximo por nível',
    baseCost: 35,
    costStep: 30,
    maxLevel: 5,
    accent: 'crimson',
  },
  {
    key: 'fangs',
    name: 'Presas Afiadas',
    subtitle: 'Poder de Mordida',
    effectPerLevel: '+1 dano base ao Morder por nível',
    baseCost: 45,
    costStep: 35,
    maxLevel: 5,
    accent: 'crimson',
  },
  {
    key: 'shadowArmor',
    name: 'Véu Sombrio',
    subtitle: 'Defesa ao Selar',
    effectPerLevel: '+1 Armadura inicial e +2 limite máximo',
    baseCost: 40,
    costStep: 35,
    maxLevel: 5,
    accent: 'teal',
  },
  {
    key: 'agility',
    name: 'Reflexo Noturno',
    subtitle: 'Velocidade & Esquiva',
    effectPerLevel: '+4% velocidade e -6% recarga de Esquiva',
    baseCost: 45,
    costStep: 40,
    maxLevel: 5,
    accent: 'teal',
  },
  {
    key: 'thirstMastery',
    name: 'Sede Soberana',
    subtitle: 'Êxtase & Essência',
    effectPerLevel: '+0.7s de Êxtase e +15% Essência por run',
    baseCost: 50,
    costStep: 45,
    maxLevel: 5,
    accent: 'gold',
  },
];

export const RELIC_FAMILIES: Record<
  RelicFamily,
  { name: string; color: string; bonusDesc: string }
> = {
  hemomancy: {
    name: 'Pacto de Hemomancia',
    color: '#FF9F9A',
    bonusDesc: '2+ Relíquias: +3 dano em Mordidas e +1 Sangue roubado.',
  },
  shadow: {
    name: 'Pacto das Sombras',
    color: '#72C8DF',
    bonusDesc: '2+ Relíquias: +0.6s de atordoamento ao Selar e +2 Armadura Máxima.',
  },
  royalty: {
    name: 'Pacto da Realeza',
    color: '#C89B3C',
    bonusDesc: '2+ Relíquias: +25% Pontuação/Essência e cura +2 Sangue ao limpar salas.',
  },
};

export const STAGES: StageDefinition[] = [
  {
    index: 0,
    roman: 'I',
    name: 'Distrito da Catedral',
    subtitle: 'Pátios de pedra sob lanternas de prata',
    floorColor: '#231A1A',
    floorTileAlt: '#2A1F1F',
    wallColor: '#362727',
    wallTrim: '#5B4240',
    carpetColor: 'rgba(122, 0, 18, 0.34)',
    carpetTrim: 'rgba(200, 155, 60, 0.32)',
    accentLight: 'rgba(158, 27, 36, 0.14)',
    moteColor: '#F5D68B',
    bossId: 'aldric',
    bossName: 'Capitão Aldric',
    bossTitle: 'O Lanterna de Prata',
    bossMaxHp: 110,
    bossDescription:
      'Alterna investidas de alabarda com sua Lanterna de Prata. Morda após o golpe e Lamba antes do clarão.',
    enemyPool: ['cathedral_guard', 'incense_acolyte', 'blood_hound'],
    combatRoomCount: 3,
    story: {
      chapterTitle: 'Ato I · O Despertar do Herdeiro',
      speaker: 'Lorde Vesper',
      speakerTitle: 'Exilado do Conselho Carmesim',
      dialogue: [
        'Cem anos selado sob o adro enquanto o Arquiduque Malakor entregava nossa cidade à Inquisição da Alvorada.',
        'Os sinos tocaram a Lua de Sangue. Meu pacto antigo desperta: abrir a carne com a Mordida e domar o sangue com o Selo.',
        'Capitão Aldric vigia os portões da Catedral com sua Lanterna de Prata. Derrube-o para abrir caminho às catacumbas.',
      ],
      objective: 'Purifique o pátio, reivindique sua primeira Relíquia e derrote Capitão Aldric.',
      bossIntroQuote: 'Nenhuma cria da noite atravessa meu adro sob a luz da prata!',
      bossPhase2Quote: 'Lanterna em chama máxima! Queime nas cinzas, vampiro!',
      victoryNote: 'As chaves do subsolo caem da mão de Aldric. As Catacumbas aguardam.',
    },
  },
  {
    index: 1,
    roman: 'II',
    name: 'Catacumbas de Mármore',
    subtitle: 'Ossários úmidos onde o sangue não seca',
    floorColor: '#1B1F22',
    floorTileAlt: '#22282C',
    wallColor: '#2D3438',
    wallTrim: '#475961',
    carpetColor: 'rgba(0, 63, 82, 0.36)',
    carpetTrim: 'rgba(114, 200, 223, 0.28)',
    accentLight: 'rgba(0, 88, 113, 0.16)',
    moteColor: '#72C8DF',
    bossId: 'carmelia',
    bossName: 'Irmã Carmélia',
    bossTitle: 'A Chorona Carmesim',
    bossMaxHp: 140,
    bossDescription:
      'Teleporta pela cripta derramando poças de sangue que a curam. Lamba as poças antes que ela absorva e sele suas feridas.',
    enemyPool: ['bone_thief', 'ash_nun', 'cathedral_guard', 'blood_hound'],
    combatRoomCount: 3,
    story: {
      chapterTitle: 'Ato II · Lágrimas sob a Pedra',
      speaker: 'Crônica de Sangue',
      speakerTitle: 'Memória das Catacumbas',
      dialogue: [
        'Abaixo da catedral jazem os clãs traídos por Malakor. Irmã Carmélia, outrora curandeira da Casa Vesper, enlouqueceu bebendo sangue amaldiçoado.',
        'Ela derrama poças vivas pelo mármore para regenerar suas feridas. Não permita que o sangue desperdice — lamba cada gota antes dela.',
      ],
      objective: 'Atravesse as criptas de mármore e liberte Irmã Carmélia de sua agonia.',
      bossIntroQuote: 'Você voltou, Lorde Vesper... mas o sangue da cripta agora chora por mim!',
      bossPhase2Quote: 'Bebam minhas lágrimas! O mármore inteiro vai sangrar!',
      victoryNote: 'Em seu último suspiro, Carmélia sussurra sobre os jardins onde a praga floresce.',
    },
  },
  {
    index: 2,
    roman: 'III',
    name: 'Jardins da Névoa Sangrenta',
    subtitle: 'Rosas escarlates alimentadas por alquimia proibida',
    floorColor: '#191E1A',
    floorTileAlt: '#202722',
    wallColor: '#2A332C',
    wallTrim: '#634A4B',
    carpetColor: 'rgba(122, 0, 18, 0.28)',
    carpetTrim: 'rgba(170, 118, 128, 0.3)',
    accentLight: 'rgba(148, 52, 78, 0.15)',
    moteColor: '#E8A4B4',
    bossId: 'thorne',
    bossName: 'Barão Thorne',
    bossTitle: 'O Jardineiro Pálido',
    bossMaxHp: 165,
    bossDescription:
      'Invoca rajadas de espinhos e alquimia ácida enquanto avança em zigue-zague. Use Esquiva para atravessar as rajadas e morda no recuo.',
    enemyPool: ['plague_alchemist', 'blood_hound', 'bone_thief', 'blood_zealot'],
    combatRoomCount: 4,
    story: {
      chapterTitle: 'Ato III · Onde as Rosas Bebem Ferro',
      speaker: 'Lorde Vesper',
      speakerTitle: 'Diante do Labirinto de Espinhos',
      dialogue: [
        'O ar cheira a enxofre e pétalas podres. Barão Thorne cultivou o veneno de prata que enfraqueceu nossa linhagem na noite da traição.',
        'Seus alquimistas inundam o solo com frascos consagrados. Destrua o jardim e arranque o segredo do conselho das raízes.',
      ],
      objective: 'Atravesse os jardins alquímicos e derrote Barão Thorne.',
      bossIntroQuote: 'Que espécime raro! Seu sangue fará minhas rosas negras florescerem!',
      bossPhase2Quote: 'Colheita de espinhos! Nenhum parasita escapa da minha estufa!',
      victoryNote: 'Nas anotações de Thorne está o selo do Ossário onde os anciãos foram encarcerados.',
    },
  },
  {
    index: 3,
    roman: 'IV',
    name: 'Ossário dos Hereges',
    subtitle: 'Salas de cinza onde o silêncio guarda rancor',
    floorColor: '#211D1B',
    floorTileAlt: '#292421',
    wallColor: '#3A322E',
    wallTrim: '#7D6A58',
    carpetColor: 'rgba(92, 42, 34, 0.32)',
    carpetTrim: 'rgba(200, 155, 60, 0.28)',
    accentLight: 'rgba(218, 174, 96, 0.13)',
    moteColor: '#E5CFA0',
    bossId: 'morvath',
    bossName: 'Carcereiro Morvath',
    bossTitle: 'O Colecionador de Cinzas',
    bossMaxHp: 190,
    bossDescription:
      'Alterna ondas de cinzas concêntricas, guarda de prata reforçada e avanços brutais. Quebre sua guarda com Adaga (Q) ou espere a abertura.',
    enemyPool: ['dawn_knight', 'ash_nun', 'eclipse_wraith', 'plague_alchemist'],
    combatRoomCount: 4,
    story: {
      chapterTitle: 'Ato IV · O Tribunal dos Silenciados',
      speaker: 'Voz dos Anciãos',
      speakerTitle: 'Ecos do Ossário',
      dialogue: [
        'Aqui foram trancados todos os vampiros que recusaram dobrar o joelho ao acordo entre Malakor e a Inquisição.',
        'Carcereiro Morvath forjou correntes de prata pura com os ossos dos caídos. Quebre suas correntes e herde a fúria dos antigos.',
      ],
      objective: 'Rompa o bloqueio do Ossário e derrube o Carcereiro Morvath.',
      bossIntroQuote: 'Mais um herege para minha coleção de cinzas! Suas presas serão meu troféu!',
      bossPhase2Quote: 'Que as correntes da prisão esmaguem seu coração imortal!',
      victoryNote: 'Os portões superiores se abrem: o tapete vermelho do Conselho está logo acima.',
    },
  },
  {
    index: 4,
    roman: 'V',
    name: 'Salão do Conselho',
    subtitle: 'Tapetes rubros e bestas de prata dos inquisidores',
    floorColor: '#271719',
    floorTileAlt: '#311D20',
    wallColor: '#3D2427',
    wallTrim: '#8A5643',
    carpetColor: 'rgba(138, 12, 28, 0.38)',
    carpetTrim: 'rgba(200, 155, 60, 0.36)',
    accentLight: 'rgba(200, 155, 60, 0.14)',
    moteColor: '#F5D68B',
    bossId: 'vaelen',
    bossName: 'Inquisidor-Mor Vaelen',
    bossTitle: 'O Juiz da Alvorada',
    bossMaxHp: 215,
    bossDescription:
      'Dispara rajadas precisas de virotes prateados e marca o chão com selos de fogo consagrado. Acumule Armadura Sombria lambendo feridas.',
    enemyPool: ['crossbow_inquisitor', 'dawn_knight', 'blood_zealot', 'ash_nun'],
    combatRoomCount: 4,
    story: {
      chapterTitle: 'Ato V · Traição sob Tapetes Rubros',
      speaker: 'Lorde Vesper',
      speakerTitle: 'Na Mesa do Conselho',
      dialogue: [
        'Nosso salão sagrado foi profanado. Os mapas de sangue agora servem ao Inquisidor-Mor Vaelen, o arquiteto da aliança profana com Malakor.',
        'Ele promete aos mortais a extinção dos clãs menores em troca do trono eterno do Arquiduque. Hoje o julgamento muda de lado.',
      ],
      objective: 'Invada o Salão do Conselho e execute o Inquisidor-Mor Vaelen.',
      bossIntroQuote: 'Lorde Vesper! Seu nome já foi riscado do mapa da cidade pela Alvorada!',
      bossPhase2Quote: 'Sentença final! Que a chuva de prata purifique este salão!',
      victoryNote: 'Vaelen cai sobre o mapa rasgado. A chave para a Biblioteca Proibida brilha em seu peito.',
    },
  },
  {
    index: 5,
    roman: 'VI',
    name: 'Biblioteca Proibida',
    subtitle: 'Estantes infinitas banhadas por luz de eclipse',
    floorColor: '#161824',
    floorTileAlt: '#1D2030',
    wallColor: '#25293D',
    wallTrim: '#5B6794',
    carpetColor: 'rgba(0, 63, 82, 0.36)',
    carpetTrim: 'rgba(114, 200, 223, 0.34)',
    accentLight: 'rgba(84, 152, 214, 0.16)',
    moteColor: '#8ED8F2',
    bossId: 'lyra',
    bossName: 'Arquivista Lyra',
    bossTitle: 'A Sacerdotisa do Eclipse',
    bossMaxHp: 240,
    bossDescription:
      'Teleporta entre sigilos arcanos disparando espirais de eclipse e deixando poças de prata e sangue. Domine o ritmo entre Morder e Lamber.',
    enemyPool: ['eclipse_wraith', 'incense_acolyte', 'crossbow_inquisitor', 'plague_alchemist'],
    combatRoomCount: 4,
    story: {
      chapterTitle: 'Ato VI · Os Tomos do Primeiro Sangue',
      speaker: 'Arquivista Lyra',
      speakerTitle: 'Guardiã dos Selos Ocultos',
      dialogue: [
        'Na Biblioteca Proibida repousa a verdade sobre a arte de Morder e Lamber: ela foi criada não para escravizar, mas para selar o poder descontrolado do Primeiro Vampiro.',
        'Arquivista Lyra guarda o último tomo do Eclipse. Somente vencendo sua prova arcana você suportará a aura de Malakor.',
      ],
      objective: 'Conquiste os segredos da Biblioteca Proibida derrotando Arquivista Lyra.',
      bossIntroQuote: 'Se busca o verdadeiro Selo do Eclipse, prove que sua sede não o consome!',
      bossPhase2Quote: 'Contemple os astros partidos! Que o eclipse revele sua essência!',
      victoryNote: 'Lyra curva-se respeitosamente e abre a passagem para a Ponte dos Relâmpagos.',
    },
  },
  {
    index: 6,
    roman: 'VII',
    name: 'Ponte dos Relâmpagos de Prata',
    subtitle: 'Passarela suspensa sob tempestade metálica',
    floorColor: '#1C2026',
    floorTileAlt: '#242931',
    wallColor: '#323945',
    wallTrim: '#8A99AD',
    carpetColor: 'rgba(88, 18, 32, 0.32)',
    carpetTrim: 'rgba(220, 230, 238, 0.34)',
    accentLight: 'rgba(205, 224, 242, 0.14)',
    moteColor: '#DCE6EE',
    bossId: 'seraphina',
    bossName: 'Comandante Seraphina',
    bossTitle: 'A Lâmina Solar',
    bossMaxHp: 265,
    bossDescription:
      'Guerreira veloz que combina estocadas duplas, escudos de prata relâmpago e ondas radiantes. Quebre a guarda com Q e sele no momento exato.',
    enemyPool: ['dawn_knight', 'blood_zealot', 'crossbow_inquisitor', 'eclipse_wraith'],
    combatRoomCount: 4,
    story: {
      chapterTitle: 'Ato VII · O Último Bastião da Alvorada',
      speaker: 'Comandante Seraphina',
      speakerTitle: 'Campeã da Ordem Solar',
      dialogue: [
        'Entre a biblioteca e o Campanário ergue-se a ponte varrida por raios prateados. Comandante Seraphina, a única mortal capaz de duelar de igual para igual com um lorde vampiro, espera no centro.',
        'Não há recuo. Atravesse a tempestade e chegue ao topo antes que a Lua de Sangue se ponha.',
      ],
      objective: 'Rompa a guarda de elite na Ponte e vença a Comandante Seraphina.',
      bossIntroQuote: 'Vaelen caiu, mas minha lâmina solar jamais vacila! Venha, Lorde Vesper!',
      bossPhase2Quote: 'Tempestade da Alvorada! Mostre-me a verdadeira força das trevas!',
      victoryNote: 'Seraphina crava a lança na pedra e cede passagem. O Campanário pulsa em carmesim.',
    },
  },
  {
    index: 7,
    roman: 'VIII',
    name: 'Campanário da Lua de Sangue',
    subtitle: 'Vitral escarlate onde reina o Primeiro Vampiro',
    floorColor: '#1E1216',
    floorTileAlt: '#27161B',
    wallColor: '#341D22',
    wallTrim: '#9E2A36',
    carpetColor: 'rgba(148, 8, 24, 0.42)',
    carpetTrim: 'rgba(200, 155, 60, 0.44)',
    accentLight: 'rgba(200, 26, 42, 0.22)',
    moteColor: '#FF9F9A',
    bossId: 'malakor',
    bossName: 'Arquiduque Malakor',
    bossTitle: 'O Primeiro Vampiro',
    bossMaxHp: 310,
    bossDescription:
      'Domina estocadas sombrias, o Eclipse de Sangue e o Escudo Lunar. Apenas o domínio perfeito de Morder, Lamber e Êxtase pode destroná-lo.',
    enemyPool: ['dawn_knight', 'eclipse_wraith', 'blood_zealot', 'crossbow_inquisitor', 'plague_alchemist'],
    combatRoomCount: 4,
    story: {
      chapterTitle: 'Ato Final · O Trono da Lua de Sangue',
      speaker: 'Arquiduque Malakor',
      speakerTitle: 'Soberano Usurpador',
      dialogue: [
        'O vitral gigante reflete a Lua de Sangue em seu apogeu. No alto do Campanário, Arquiduque Malakor ergue sua lâmina ancestral.',
        'Sete guardiões caíram sob suas presas e seu selo. Agora o destino de toda a noite será decidido neste duelo final.',
      ],
      objective: 'Purifique a antecâmara real e destrone o Arquiduque Malakor.',
      bossIntroQuote: 'Finalmente subiu ao meu campanário, Vesper. Veremos se suas presas superam o Primeiro Sangue!',
      bossPhase2Quote: 'ECLIPSE ABSOLUTO! A Lua de Sangue me pertence por toda a eternidade!',
      victoryNote: 'Malakor dissolve-se em cinzas douradas. Lorde Vesper ascende ao Trono da Lua de Sangue!',
    },
  },
];

export const RELICS: Record<RelicId, RelicDefinition> = {
  ivory_fangs: {
    id: 'ivory_fangs',
    name: 'Presas de Marfim',
    subtitle: 'Hemomancia · Mordida',
    description: '+35% de dano ao Morder e investida mais longa ao cravar presas.',
    accent: 'crimson',
    family: 'hemomancy',
  },
  ancestral_thirst: {
    id: 'ancestral_thirst',
    name: 'Sede Ancestral',
    subtitle: 'Hemomancia · Adaga',
    description: 'Adaga de Sangue (Q) lança 3 lâminas em leque e estilhaça Guarda de Prata.',
    accent: 'crimson',
    family: 'hemomancy',
  },
  crimson_heart: {
    id: 'crimson_heart',
    name: 'Coração Rubro',
    subtitle: 'Hemomancia · Drenagem',
    description: 'Morder alvos intactos rouba +2 Sangue extra e gera poças de sangue ao abater.',
    accent: 'crimson',
    family: 'hemomancy',
  },
  coagulated_blade: {
    id: 'coagulated_blade',
    name: 'Lâmina Coagulada',
    subtitle: 'Hemomancia · Execução',
    description: 'Alvos com menos de 45% de vida sofrem +40% de dano ao Morder ou Selar.',
    accent: 'crimson',
    family: 'hemomancy',
  },
  velvet_tongue: {
    id: 'velvet_tongue',
    name: 'Língua de Veludo',
    subtitle: 'Sombra · Selo',
    description: 'Lamber uma ferida concede +2 Armadura Sombria extra e cura +2 Sangue.',
    accent: 'teal',
    family: 'shadow',
  },
  bat_mantle: {
    id: 'bat_mantle',
    name: 'Manto de Morcegos',
    subtitle: 'Sombra · Esquiva',
    description: 'Passo Sombrio recarrega 35% mais rápido e atravessar inimigos abre feridas.',
    accent: 'teal',
    family: 'shadow',
  },
  cathedral_seal: {
    id: 'cathedral_seal',
    name: 'Selo da Catedral',
    subtitle: 'Sombra · Controle',
    description: 'Selar uma ferida dispara uma onda sombria que atordoa todas as presas próximas.',
    accent: 'teal',
    family: 'shadow',
  },
  shadow_mirror: {
    id: 'shadow_mirror',
    name: 'Espelho Sombrio',
    subtitle: 'Sombra · Proteção',
    description: 'Ao entrar em qualquer sala de combate ou chefe, inicia com +5 Armadura Sombria.',
    accent: 'teal',
    family: 'shadow',
  },
  council_chalice: {
    id: 'council_chalice',
    name: 'Cálice do Conselho',
    subtitle: 'Realeza · Vitalidade',
    description: '+12 Sangue Máximo e restaura imediatamente 10 pontos de Sangue.',
    accent: 'gold',
    family: 'royalty',
  },
  ruby_ring: {
    id: 'ruby_ring',
    name: 'Anel de Rubi',
    subtitle: 'Realeza · Êxtase',
    description: 'Êxtase Carmesim dura +3s e cada abate durante o êxtase restaura +3 Sangue.',
    accent: 'gold',
    family: 'royalty',
  },
  eclipse_crown: {
    id: 'eclipse_crown',
    name: 'Coroa do Eclipse',
    subtitle: 'Realeza · Poder',
    description: 'Adaga de Sangue não consome Sede em combo ≥ 3 e causa +4 de dano extra.',
    accent: 'gold',
    family: 'royalty',
  },
  midnight_pact: {
    id: 'midnight_pact',
    name: 'Pacto da Meia-Noite',
    subtitle: 'Realeza · Ciclo',
    description: 'Cada Ciclo Perfeito (Morder → Lamber) concede +1 Sede extra e acelera o Êxtase.',
    accent: 'gold',
    family: 'royalty',
  },
};

export const ALL_RELIC_IDS = Object.keys(RELICS) as RelicId[];

export interface EnemyArchetypeConfig {
  id: EnemyArchetype;
  name: string;
  hp: number;
  speed: number;
  radius: number;
  damage: number;
  behavior:
    | 'chaser_guard'
    | 'ranged_kiter'
    | 'charger'
    | 'orbiter'
    | 'sniper'
    | 'shielded'
    | 'alchemist'
    | 'wraith'
    | 'zealot';
  color: string;
  accent: string;
  canSilverGuard: boolean;
}

export const ENEMY_CONFIGS: Record<EnemyArchetype, EnemyArchetypeConfig> = {
  cathedral_guard: {
    id: 'cathedral_guard',
    name: 'Guarda da Catedral',
    hp: 26,
    speed: 96,
    radius: 19,
    damage: 4,
    behavior: 'chaser_guard',
    color: '#6C5958',
    accent: '#C89B3C',
    canSilverGuard: true,
  },
  incense_acolyte: {
    id: 'incense_acolyte',
    name: 'Acólito do Incenso',
    hp: 20,
    speed: 82,
    radius: 16,
    damage: 3,
    behavior: 'ranged_kiter',
    color: '#7A3D3D',
    accent: '#E2A84B',
    canSilverGuard: false,
  },
  blood_hound: {
    id: 'blood_hound',
    name: 'Cão de Caça',
    hp: 18,
    speed: 138,
    radius: 15,
    damage: 4,
    behavior: 'charger',
    color: '#4E393A',
    accent: '#D14949',
    canSilverGuard: false,
  },
  bone_thief: {
    id: 'bone_thief',
    name: 'Ladrão de Ossos',
    hp: 24,
    speed: 122,
    radius: 16,
    damage: 4,
    behavior: 'orbiter',
    color: '#526066',
    accent: '#9EC5D0',
    canSilverGuard: false,
  },
  ash_nun: {
    id: 'ash_nun',
    name: 'Freira das Cinzas',
    hp: 24,
    speed: 78,
    radius: 17,
    damage: 4,
    behavior: 'ranged_kiter',
    color: '#5A4A50',
    accent: '#FF9F9A',
    canSilverGuard: false,
  },
  crossbow_inquisitor: {
    id: 'crossbow_inquisitor',
    name: 'Inquisidor da Besta',
    hp: 28,
    speed: 86,
    radius: 17,
    damage: 5,
    behavior: 'sniper',
    color: '#4E2A2E',
    accent: '#E2C890',
    canSilverGuard: true,
  },
  dawn_knight: {
    id: 'dawn_knight',
    name: 'Cavaleiro da Alvorada',
    hp: 38,
    speed: 84,
    radius: 21,
    damage: 5,
    behavior: 'shielded',
    color: '#6E747B',
    accent: '#DCE6EE',
    canSilverGuard: true,
  },
  plague_alchemist: {
    id: 'plague_alchemist',
    name: 'Alquimista da Praga',
    hp: 26,
    speed: 86,
    radius: 17,
    damage: 4,
    behavior: 'alchemist',
    color: '#3F5246',
    accent: '#A8D8A0',
    canSilverGuard: false,
  },
  eclipse_wraith: {
    id: 'eclipse_wraith',
    name: 'Espectro do Eclipse',
    hp: 25,
    speed: 112,
    radius: 16,
    damage: 5,
    behavior: 'wraith',
    color: '#323B61',
    accent: '#8ED8F2',
    canSilverGuard: false,
  },
  blood_zealot: {
    id: 'blood_zealot',
    name: 'Zelote Carmesim',
    hp: 30,
    speed: 126,
    radius: 18,
    damage: 5,
    behavior: 'zealot',
    color: '#6B1C26',
    accent: '#FF8585',
    canSilverGuard: false,
  },
};
