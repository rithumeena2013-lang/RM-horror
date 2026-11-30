export type EnvironmentTheme =
  | 'daylight_school'
  | 'rainy_dusk'
  | 'midnight_corridor'
  | 'library_archive'
  | 'science_lab'
  | 'basement_underground'
  | 'rooftop_belltower'
  | 'abandoned_wing'
  | 'nurses_office';

export type GhostVariant =
  | 'hollow_student'
  | 'porcelain_grin'
  | 'weeping_void'
  | 'burnt_principal';

export type MissionActionType =
  | 'reach_zone'
  | 'collect_item'
  | 'talk_npc'
  | 'solve_puzzle'
  | 'hide_or_survive'
  | 'unlock_exit';

export type CharacterId = 'arun' | 'maya' | 'rahul' | 'priya' | 'principal' | 'shadow';

export interface DialogueChoice {
  label: string;
  response: string;
  speaker: CharacterId;
  mayaDelta?: number;
  rahulDelta?: number;
  priyaDelta?: number;
  truthDelta?: number;
  endingVote?: 'happy' | 'mystery' | 'secret';
}

export interface DialogueNode {
  speaker: CharacterId;
  speakerName: string;
  role: string;
  line: string;
  choices?: DialogueChoice[];
}

export interface MissionDef {
  index: number; // 1, 2, or 3
  text: string;
  type: MissionActionType;
  targetLabel: string;
  clueTitle?: string;
  clueDetail?: string;
  puzzleType?: 'keypad' | 'melody' | 'symbols' | 'breaker' | 'mirror';
  npcId?: CharacterId;
  dialogue?: DialogueNode;
}

export interface ChapterDef {
  id: number;
  title: string;
  subtitle: string;
  levelRange: [number, number];
  atmosphereNote: string;
}

export interface LevelDef {
  id: number; // 1..100
  chapter: number; // 1..10
  title: string;
  missions: [MissionDef, MissionDef, MissionDef];
  theme: EnvironmentTheme;
  hasMonster: boolean;
  monsterSpeed: number;
  monsterDetectionRange: number;
  ghostVariant: GhostVariant;
  isChaseLevel?: boolean;
  hasRain?: boolean;
  storyBeat: string;
  checkpointAtMission: number; // typically 2
  isHiddenBonus?: boolean;
  nextStoryLevelId?: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  levelId: number;
  description: string;
  kind: 'key' | 'clue' | 'photo' | 'recording' | 'tool';
}

export interface RelationshipStats {
  maya: number; // 0..100
  rahul: number; // 0..100
  priya: number; // 0..100
  truth: number; // 0..100
}

export type EndingType = 'happy' | 'mystery' | 'secret';
export type CameraViewMode = 'fpv' | 'tpv' | 'wide';
export type StalkerSkinMode = 'karthi_annan' | 'ghost';

export interface SaveState {
  currentLevel: number;
  highestUnlockedLevel: number;
  completedLevels: number[];
  checkpointLevel: number | null;
  checkpointMissionIndex: number;
  livesRemaining: number;
  relationships: RelationshipStats;
  inventory: InventoryItem[];
  unlockedEndings: EndingType[];
  endingPreference: EndingType | null;
  unlockAllLevels: boolean;
  soundMuted: boolean;
  showMobileControls: boolean;
  stalkerSkin: StalkerSkinMode;
  customSkinDataUrl: string | null;
}

export interface HudSnapshot {
  levelId: number;
  missionIndex: number; // 0, 1, 2
  lives: number;
  stamina: number; // 0..100
  battery: number; // 0..100
  flashlightOn: boolean;
  isCrouching: boolean;
  isRunning: boolean;
  isHiding: boolean;
  monsterState: 'absent' | 'patrol' | 'investigate' | 'chase' | 'dead';
  monsterDistance: number;
  dangerLevel: number; // 0..1
  interactPrompt: string | null;
  canHideNearby: boolean;
  statusBanner: string | null;
  pointerLocked: boolean;
  cameraView: CameraViewMode;
  itemsFound: number;
  itemsTotal: number;
  gunPiecesFound: number;
  gunPiecesTotal: number;
  gunAssembled: boolean;
  ghostRespawnTimer: number;
  attackRecap?: {
    attacker: string;
    message: string;
    livesRemaining: number;
  } | null;
}
