import { ChapterDef, DialogueNode, EndingType, EnvironmentTheme, GhostVariant, LevelDef, MissionActionType, MissionDef } from '../types/game';

export const CHAPTERS: ChapterDef[] = [
  {
    id: 1,
    title: 'Chapter 1 — The New School',
    subtitle: 'First footsteps, quiet friendships, and the first crack in the plaster.',
    levelRange: [1, 10],
    atmosphereNote: 'Late afternoon sun gives way to cold corridors and locked wings.',
  },
  {
    id: 2,
    title: 'Chapter 2 — Love and Friendship',
    subtitle: 'Shared notebooks, secret diaries, and the evening Maya vanishes.',
    levelRange: [11, 20],
    atmosphereNote: 'Warm festival lights flicker out as footsteps echo behind you.',
  },
  {
    id: 3,
    title: 'Chapter 3 — The Haunted School',
    subtitle: 'Midnight lockdown. Flashlight in hand. The Shadow hunts the halls.',
    levelRange: [21, 30],
    atmosphereNote: 'Pitch-black corridors, broken CCTV feeds, and a breathing presence.',
  },
  {
    id: 4,
    title: "Chapter 4 — The School's History",
    subtitle: 'Forgotten archives, burnt records, and a face staring from 1998.',
    levelRange: [31, 40],
    atmosphereNote: 'Dusty bell towers, music room melodies, and sealed laboratories.',
  },
  {
    id: 5,
    title: 'Chapter 5 — Survival',
    subtitle: 'Power failure across campus. Hide inside lockers or outrun the dark.',
    levelRange: [41, 50],
    atmosphereNote: 'Generator hums, shattered bathroom mirrors, and relentless chases.',
  },
  {
    id: 6,
    title: 'Chapter 6 — The Underground School',
    subtitle: 'Beneath the courtyard lies an older, flooded wing never on blueprints.',
    levelRange: [51, 60],
    atmosphereNote: 'Drainage tunnels, experiment logs, and the origin of The Shadow.',
  },
  {
    id: 7,
    title: 'Chapter 7 — Find Maya',
    subtitle: 'Follow her voice recordings, hidden notebooks, and secret compartment maps.',
    levelRange: [61, 70],
    atmosphereNote: 'Abandoned annexes, ghost warnings, and Maya’s locked room.',
  },
  {
    id: 8,
    title: 'Chapter 8 — The Final Horror',
    subtitle: 'The building fractures. The creature knows your name.',
    levelRange: [71, 80],
    atmosphereNote: 'Collapsed staircases, memory echoes, and full-speed pursuit.',
  },
  {
    id: 9,
    title: 'Chapter 9 — The Truth',
    subtitle: 'Every clue locks into place inside the hidden chamber.',
    levelRange: [81, 90],
    atmosphereNote: 'The Ghost’s true identity, Maya’s sacrifice, and the final choice.',
  },
  {
    id: 10,
    title: 'Chapter 10 — The Grand Finale',
    subtitle: 'One last sprint through the cursed halls to decide everyone’s fate.',
    levelRange: [91, 100],
    atmosphereNote: 'Reunion, final confrontation, and three diverging endings.',
  },
];

export const CHARACTERS = [
  {
    id: 'arun' as const,
    name: 'Arun',
    role: 'Transfer Student · Playable Protagonist',
    bio: 'New to St. Jude High. Determined, observant, and unwilling to abandon Maya once the school locks down after sunset.',
  },
  {
    id: 'maya' as const,
    name: 'Maya',
    role: 'The Girl Arun Loves · Missing Student',
    bio: 'Top literature student who noticed the sealed wing first. Her notebook holds half the cipher to the underground school.',
  },
  {
    id: 'rahul' as const,
    name: 'Rahul',
    role: "Arun's Best Friend",
    bio: 'Loyal, quick-witted, and obsessed with campus rumors. Keeps Arun grounded even when the lights die.',
  },
  {
    id: 'priya' as const,
    name: 'Priya',
    role: "Maya's Best Friend",
    bio: 'Protective and sharp-eyed. She remembers the old teacher and notices when the Principal hides files.',
  },
  {
    id: 'principal' as const,
    name: 'The Principal',
    role: 'Keeper of the School Secret',
    bio: 'Always locks his office before dusk. Beneath his strict discipline lies twenty-five years of buried guilt.',
  },
  {
    id: 'shadow' as const,
    name: 'The Shadow',
    role: 'The School Creature',
    bio: 'A warped, pale-faced apparition born in the underground wing. Its jaw unhinges when it hears running footsteps.',
  },
];

interface RawLevelTuple {
  id: number;
  title: string;
  m1: string;
  m2: string;
  m3: string;
}

const RAW_LEVELS: RawLevelTuple[] = [
  // CHAPTER 1 – THE NEW SCHOOL
  { id: 1, title: 'First Day', m1: 'Enter the school.', m2: 'Find your classroom.', m3: 'Meet Maya.' },
  { id: 2, title: 'New Friends', m1: 'Find Rahul.', m2: 'Explore the playground.', m3: 'Attend class.' },
  { id: 3, title: 'The Classroom', m1: 'Find your seat.', m2: 'Collect your books.', m3: 'Talk to Maya.' },
  { id: 4, title: 'Friendship', m1: "Find Maya's notebook.", m2: 'Return the notebook.', m3: 'Complete a school task together.' },
  { id: 5, title: 'The First Secret', m1: 'Explore the library.', m2: 'Find an old photograph.', m3: 'Discover a hidden message.' },
  { id: 6, title: 'School Festival', m1: 'Find decorations.', m2: 'Help Rahul.', m3: 'Attend the festival.' },
  { id: 7, title: 'Rainy Evening', m1: 'Find your umbrella.', m2: 'Meet Maya.', m3: 'Reach the school gate.' },
  { id: 8, title: 'The Science Lab', m1: 'Find the laboratory key.', m2: 'Investigate an unusual sound.', m3: 'Leave the laboratory.' },
  { id: 9, title: 'The Old Photograph', m1: "Find the photograph's date.", m2: 'Ask the librarian.', m3: 'Discover an old student record.' },
  { id: 10, title: 'First Mystery', m1: 'Find the secret room.', m2: 'Collect three clues.', m3: 'Unlock the first mystery.' },

  // CHAPTER 2 – LOVE AND FRIENDSHIP
  { id: 11, title: 'A New Beginning', m1: 'Meet Maya.', m2: 'Complete a school project.', m3: 'Unlock a special conversation.' },
  { id: 12, title: 'The School Garden', m1: 'Find the garden.', m2: 'Collect lost photographs.', m3: 'Discover a mysterious symbol.' },
  { id: 13, title: 'The Library Secret', m1: 'Search old books.', m2: 'Find a hidden letter.', m3: 'Solve its puzzle.' },
  { id: 14, title: 'The Missing Diary', m1: 'Search the classroom.', m2: 'Find diary pages.', m3: "Discover Maya's secret." },
  { id: 15, title: 'School Celebration', m1: 'Prepare the stage.', m2: 'Meet your friends.', m3: 'Watch the celebration.' },
  { id: 16, title: 'The Empty Classroom', m1: 'Enter classroom 16.', m2: 'Find a strange photograph.', m3: 'Escape before the lights go out.' },
  { id: 17, title: 'The First Warning', m1: 'Find the warning note.', m2: 'Investigate the corridor.', m3: "Reach the principal's office." },
  { id: 18, title: "The Principal's Office", m1: 'Find the office key.', m2: 'Search the files.', m3: 'Discover the school records.' },
  { id: 19, title: 'Strange Footsteps', m1: 'Follow the sound.', m2: 'Find the hidden passage.', m3: 'Escape the mysterious figure.' },
  { id: 20, title: 'Maya Disappears', m1: "Search Maya's classroom.", m2: 'Find her last message.', m3: 'Begin the search.' },

  // CHAPTER 3 – THE HAUNTED SCHOOL
  { id: 21, title: 'Midnight', m1: 'Enter the school at night.', m2: 'Find a flashlight.', m3: 'Restore corridor lighting.' },
  { id: 22, title: 'Dark Corridor', m1: 'Find the emergency key.', m2: 'Avoid the shadow.', m3: 'Reach the staircase.' },
  { id: 23, title: 'The Locked Library', m1: 'Find three books.', m2: 'Solve the book puzzle.', m3: 'Open the library.' },
  { id: 24, title: 'The Ghost Classroom', m1: 'Find the classroom number.', m2: 'Collect the missing keys.', m3: 'Escape the room.' },
  { id: 25, title: 'The Old Teacher', m1: "Find the teacher's photograph.", m2: 'Search the staff room.', m3: 'Discover an old recording.' },
  { id: 26, title: 'The Basement', m1: 'Find the basement entrance.', m2: 'Restore electricity.', m3: 'Escape the basement.' },
  { id: 27, title: 'The Shadow Appears', m1: 'Investigate the footsteps.', m2: 'Hide from the shadow.', m3: 'Reach the security room.' },
  { id: 28, title: 'Security Room', m1: 'Find the CCTV system.', m2: 'Watch the recordings.', m3: 'Discover a secret door.' },
  { id: 29, title: 'The Secret Passage', m1: 'Find the passage entrance.', m2: 'Solve the symbol puzzle.', m3: 'Unlock the passage.' },
  { id: 30, title: 'The First Escape', m1: 'Find the exit key.', m2: 'Avoid the ghost.', m3: 'Escape the first haunted area.' },

  // CHAPTER 4 – THE SCHOOL'S HISTORY
  { id: 31, title: 'Forgotten Records', m1: 'Enter the archive.', m2: 'Find old student records.', m3: 'Read the hidden message.' },
  { id: 32, title: 'The Old Photograph', m1: 'Find missing photograph pieces.', m2: 'Reconstruct the photograph.', m3: 'Discover a familiar face.' },
  { id: 33, title: 'The Science Mystery', m1: 'Enter the laboratory.', m2: 'Find the experiment notes.', m3: 'Solve the laboratory puzzle.' },
  { id: 34, title: 'The Music Room', m1: 'Find the music sheet.', m2: 'Play the correct sequence.', m3: 'Open the hidden cabinet.' },
  { id: 35, title: 'The Rooftop', m1: 'Find the rooftop key.', m2: 'Investigate the strange light.', m3: 'Return downstairs.' },
  { id: 36, title: 'The Old Principal', m1: "Find the old principal's office.", m2: 'Search the documents.', m3: "Discover the school's history." },
  { id: 37, title: 'The Bell Tower', m1: 'Find the stairs.', m2: 'Activate the bell mechanism.', m3: 'Escape the tower.' },
  { id: 38, title: 'The Hidden Room', m1: 'Find the entrance.', m2: 'Solve three puzzles.', m3: 'Discover the secret room.' },
  { id: 39, title: 'The Forgotten Student', m1: "Find the student's name.", m2: 'Search the school archives.', m3: 'Discover the connection to Maya.' },
  { id: 40, title: 'The Big Revelation', m1: 'Collect all history documents.', m2: 'Watch the old recording.', m3: 'Unlock the next chapter.' },

  // CHAPTER 5 – SURVIVAL
  { id: 41, title: 'Power Failure', m1: 'Find the generator.', m2: 'Restore power.', m3: 'Reach the main hall.' },
  { id: 42, title: 'The Dark Hall', m1: 'Activate the flashlight.', m2: 'Find the exit signs.', m3: 'Avoid the ghost.' },
  { id: 43, title: 'The Library Chase', m1: 'Find the library key.', m2: 'Collect the missing pages.', m3: 'Reach the emergency door.' },
  { id: 44, title: 'The Broken Elevator', m1: 'Find the maintenance tools.', m2: 'Repair the control panel.', m3: 'Escape the elevator area.' },
  { id: 45, title: 'The Haunted Bathroom', m1: 'Find the missing key.', m2: 'Solve the mirror puzzle.', m3: 'Escape the room.' },
  { id: 46, title: 'The School Kitchen', m1: 'Find the kitchen entrance.', m2: 'Search for supplies.', m3: 'Unlock the back door.' },
  { id: 47, title: 'The Playground', m1: 'Find the playground gate.', m2: 'Investigate the swings.', m3: 'Escape the shadow.' },
  { id: 48, title: 'The Storage Room', m1: 'Find the storage key.', m2: 'Collect three objects.', m3: 'Unlock the next area.' },
  { id: 49, title: "The Monster's Secret", m1: 'Find its photograph.', m2: 'Discover its identity.', m3: 'Escape the monster.' },
  { id: 50, title: 'Halfway Point', m1: 'Collect all five major clues.', m2: 'Unlock the underground entrance.', m3: 'Watch the halfway cinematic.' },

  // CHAPTER 6 – THE UNDERGROUND SCHOOL
  { id: 51, title: 'Underground Entrance', m1: 'Find the entrance key.', m2: 'Open the underground gate.', m3: 'Enter the tunnel.' },
  { id: 52, title: 'The Underground Corridor', m1: 'Find the emergency lights.', m2: 'Solve the door puzzle.', m3: 'Reach the next room.' },
  { id: 53, title: 'The Old Laboratory', m1: 'Find experiment records.', m2: 'Discover the hidden files.', m3: 'Escape the laboratory.' },
  { id: 54, title: 'The Secret Archive', m1: 'Search the cabinets.', m2: 'Collect three documents.', m3: 'Unlock the archive door.' },
  { id: 55, title: 'The Water Tunnel', m1: 'Find the tunnel map.', m2: 'Open the drainage gate.', m3: 'Reach the safe area.' },
  { id: 56, title: 'The Forgotten Room', m1: 'Find the room number.', m2: 'Solve the combination puzzle.', m3: 'Discover an old diary.' },
  { id: 57, title: 'The Strange Voice', m1: 'Follow the recording.', m2: 'Find the sound source.', m3: 'Escape the underground room.' },
  { id: 58, title: 'The Lost Key', m1: 'Search the tunnel.', m2: 'Collect the key pieces.', m3: 'Unlock the main gate.' },
  { id: 59, title: "The Shadow's Origin", m1: 'Find the original photograph.', m2: 'Read the final report.', m3: "Discover the creature's origin." },
  { id: 60, title: 'Underground Escape', m1: 'Activate the emergency system.', m2: 'Avoid the monster.', m3: 'Escape underground.' },

  // CHAPTER 7 – FIND MAYA
  { id: 61, title: "Maya's Message", m1: 'Find a recorded message.', m2: 'Decode the message.', m3: "Discover Maya's location clue." },
  { id: 62, title: 'The Forgotten Classroom', m1: 'Search the desks.', m2: "Find Maya's notebook.", m3: 'Unlock a hidden compartment.' },
  { id: 63, title: 'The School Garden Mystery', m1: 'Find the old tree.', m2: 'Search for a hidden box.', m3: 'Discover a secret map.' },
  { id: 64, title: 'The Music Clue', m1: 'Find the music room.', m2: 'Play the correct melody.', m3: 'Open the secret door.' },
  { id: 65, title: "The Principal's Secret", m1: "Find the principal's diary.", m2: 'Read the missing pages.', m3: 'Discover the truth.' },
  { id: 66, title: 'The Old Building', m1: 'Reach the abandoned building.', m2: 'Find the entrance.', m3: 'Search the rooms.' },
  { id: 67, title: 'The Hidden Photograph', m1: 'Find the photograph pieces.', m2: 'Reconstruct the image.', m3: 'Unlock the next clue.' },
  { id: 68, title: "The Ghost's Warning", m1: 'Read the warning.', m2: 'Find the marked location.', m3: 'Reach the safe room.' },
  { id: 69, title: 'The Last Recording', m1: 'Find the recording device.', m2: 'Play the final message.', m3: "Discover Maya's whereabouts." },
  { id: 70, title: "Maya's Room", m1: 'Find the room entrance.', m2: 'Solve the final room puzzle.', m3: "Discover Maya's secret." },

  // CHAPTER 8 – THE FINAL HORROR
  { id: 71, title: 'The Monster Returns', m1: 'Find the safe route.', m2: 'Avoid the monster.', m3: 'Reach the control room.' },
  { id: 72, title: 'The Broken School', m1: 'Find the damaged staircase.', m2: 'Discover another route.', m3: 'Unlock the next floor.' },
  { id: 73, title: 'The Last Classroom', m1: 'Find the classroom key.', m2: 'Collect the final clues.', m3: 'Escape the shadow.' },
  { id: 74, title: 'The Dark Library', m1: 'Find the hidden book.', m2: 'Solve the final library puzzle.', m3: 'Open the secret passage.' },
  { id: 75, title: 'The Final Generator', m1: 'Find the generator room.', m2: 'Restore the electricity.', m3: 'Activate the security doors.' },
  { id: 76, title: "The Principal's Truth", m1: 'Find the final document.', m2: "Watch the principal's recording.", m3: 'Discover the complete story.' },
  { id: 77, title: "The Ghost's Memories", m1: 'Collect three memory objects.', m2: "Unlock the ghost's memories.", m3: 'Discover its connection to the school.' },
  { id: 78, title: 'The Final Tunnel', m1: 'Find the tunnel entrance.', m2: 'Solve the tunnel puzzle.', m3: 'Escape the underground monster.' },
  { id: 79, title: 'The Last Key', m1: 'Find the golden key.', m2: 'Unlock the main gate.', m3: 'Prepare for the final mission.' },
  { id: 80, title: 'Final Chase', m1: 'Escape the monster.', m2: 'Reach the school entrance.', m3: 'Unlock the final chapter.' },

  // CHAPTER 9 – THE TRUTH
  { id: 81, title: 'The Hidden Truth', m1: 'Collect the remaining records.', m2: 'Connect all the clues.', m3: 'Reveal the mystery.' },
  { id: 82, title: 'The Old Secret', m1: 'Enter the forgotten room.', m2: 'Find the secret photograph.', m3: 'Unlock the final memory.' },
  { id: 83, title: "Maya's Story", m1: "Find Maya's final diary.", m2: 'Read the complete message.', m3: 'Discover what happened.' },
  { id: 84, title: "The Shadow's Memory", m1: "Find the creature's origin record.", m2: 'Restore the memory sequence.', m3: 'Understand its purpose.' },
  { id: 85, title: 'The Last Conversation', m1: 'Find the communication room.', m2: 'Activate the old equipment.', m3: 'Receive a mysterious message.' },
  { id: 86, title: "The School's Heart", m1: 'Find the central control room.', m2: 'Activate the main system.', m3: 'Unlock the final door.' },
  { id: 87, title: 'The Final Puzzle', m1: 'Find three symbols.', m2: 'Solve the combination.', m3: 'Open the hidden chamber.' },
  { id: 88, title: 'The Final Ghost', m1: 'Enter the chamber.', m2: 'Survive the encounter.', m3: "Discover the ghost's true identity." },
  { id: 89, title: 'The Choice', m1: 'Collect the final evidence.', m2: 'Decide what to do with the secret.', m3: 'Prepare for the ending.' },
  { id: 90, title: 'The Last Night', m1: 'Find Maya.', m2: 'Escape the haunted building.', m3: 'Reach the final gate.' },

  // CHAPTER 10 – THE GRAND FINALE
  { id: 91, title: 'The Final Entrance', m1: 'Enter the main building.', m2: 'Find the last key.', m3: 'Unlock the final area.' },
  { id: 92, title: 'The Final Hallway', m1: 'Find the emergency lights.', m2: 'Avoid the shadow.', m3: 'Reach the final room.' },
  { id: 93, title: 'The Final Memory', m1: 'Find the memory objects.', m2: 'Reconstruct the past.', m3: 'Watch the cinematic.' },
  { id: 94, title: 'The Last Mystery', m1: 'Solve the last puzzle.', m2: 'Discover the hidden truth.', m3: 'Unlock the final door.' },
  { id: 95, title: 'The Last Monster Chase', m1: 'Escape the creature.', m2: 'Find the safe route.', m3: "Reach Maya's location." },
  { id: 96, title: 'Reunion', m1: 'Find Maya.', m2: 'Talk to Maya.', m3: 'Escape together.' },
  { id: 97, title: 'The Final Decision', m1: 'Find the control switch.', m2: "Choose the school's future.", m3: 'Activate the ending sequence.' },
  { id: 98, title: 'Escape the Haunted School', m1: 'Unlock the main gate.', m2: 'Escape the final monster.', m3: 'Reach the outside world.' },
  { id: 99, title: 'The Truth Revealed', m1: 'Watch the final recording.', m2: 'Discover the complete mystery.', m3: 'Complete the final choice.' },
  { id: 100, title: 'THE END', m1: 'Complete the final challenge.', m2: 'Save your friends and resolve the mystery.', m3: 'Watch the grand cinematic ending.' },
];

function inferMissionAction(text: string, idx: number, levelId: number): MissionActionType {
  const low = text.toLowerCase();
  if (low.includes('solve') || low.includes('puzzle') || low.includes('play the correct') || low.includes('restore') || low.includes('activate') || low.includes('repair') || low.includes('decode') || low.includes('reconstruct') || low.includes('choose')) {
    return 'solve_puzzle';
  }
  if (low.includes('meet maya') || low.includes('talk to maya') || low.includes('find rahul') || low.includes('help rahul') || low.includes('ask the librarian') || low.includes('meet your friends') || low.includes('unlock a special conversation')) {
    return 'talk_npc';
  }
  if (low.includes('avoid') || low.includes('hide') || low.includes('survive')) {
    return 'hide_or_survive';
  }
  if (idx === 3 && (low.includes('escape') || low.includes('unlock') || low.includes('reach') || low.includes('leave') || low.includes('open') || low.includes('ending') || levelId >= 20)) {
    return 'unlock_exit';
  }
  if (low.includes('find') || low.includes('collect') || low.includes('search') || low.includes('discover') || low.includes('read') || low.includes('watch')) {
    return 'collect_item';
  }
  return idx === 3 ? 'unlock_exit' : 'reach_zone';
}

function inferPuzzleType(text: string): MissionDef['puzzleType'] {
  const low = text.toLowerCase();
  if (low.includes('melody') || low.includes('music')) return 'melody';
  if (low.includes('mirror')) return 'mirror';
  if (low.includes('electricity') || low.includes('power') || low.includes('generator') || low.includes('lighting') || low.includes('control') || low.includes('system') || low.includes('equipment') || low.includes('bell')) return 'breaker';
  if (low.includes('symbol') || low.includes('book') || low.includes('reconstruct') || low.includes('memory')) return 'symbols';
  return 'keypad';
}

function inferTheme(levelId: number, title: string): EnvironmentTheme {
  const low = title.toLowerCase();
  if (levelId <= 6) return 'daylight_school';
  if (levelId <= 15 && !low.includes('library')) return levelId === 7 ? 'rainy_dusk' : 'daylight_school';
  if (low.includes('library') || low.includes('archive') || low.includes('record')) return 'library_archive';
  if (low.includes('lab') || low.includes('science')) return 'science_lab';
  if (low.includes('underground') || low.includes('tunnel') || low.includes('basement')) return 'basement_underground';
  if (low.includes('rooftop') || low.includes('bell tower') || low.includes('garden') || low.includes('playground')) return 'rooftop_belltower';
  if (levelId >= 66 && levelId <= 70) return 'abandoned_wing';
  if (levelId <= 20) return 'rainy_dusk';
  return 'midnight_corridor';
}

function inferGhostVariant(chapter: number, levelId: number): GhostVariant {
  if (levelId === 49 || levelId === 59 || levelId === 76 || levelId === 88 || levelId >= 95) {
    return 'burnt_principal';
  }
  if (chapter <= 3) return 'hollow_student';
  if (chapter <= 6) return 'porcelain_grin';
  if (chapter <= 8) return 'weeping_void';
  return 'burnt_principal';
}

function buildDialogueForLevel(levelId: number, title: string, mText: string): DialogueNode | undefined {
  const low = mText.toLowerCase();
  if (levelId === 1) {
    return {
      speaker: 'maya',
      speakerName: 'Maya',
      role: 'Classmate · Literature Club',
      line: "You must be Arun, the new transfer student. The bell hasn't rung yet—stick with me if you get lost in the east corridor. Nobody goes past Room 16 after dark.",
      choices: [
        { label: "Thank you, Maya. I'd really like to walk with you.", response: "Maya smiles warmly. 'Then let's get through our first day together.'", speaker: 'maya', mayaDelta: 12 },
        { label: 'Why does everyone avoid Room 16 after dark?', response: "Maya's expression tightens. 'Just rumors about an old student. Keep your voice down near the Principal.'", speaker: 'maya', mayaDelta: 6, truthDelta: 5 },
      ],
    };
  }
  if (levelId === 2 || (low.includes('rahul') && levelId < 20)) {
    return {
      speaker: 'rahul',
      speakerName: 'Rahul',
      role: "Arun's Best Friend",
      line: "Arun! Half the lockers in the north wing started rattling by themselves this morning. Priya thinks the Principal locked the basement stairs again.",
      choices: [
        { label: "Let's stick together and check it out after class.", response: "Rahul grins nervously. 'Deal. Watch my back and I'll watch yours.'", speaker: 'rahul', rahulDelta: 12 },
        { label: 'Stay safe, Rahul. Let Maya and Priya stay out of trouble.', response: "Rahul nods. 'Alright, we'll be careful. Just don't go snooping alone.'", speaker: 'rahul', rahulDelta: 8, mayaDelta: 4 },
      ],
    };
  }
  if (levelId === 11) {
    return {
      speaker: 'maya',
      speakerName: 'Maya',
      role: 'The Girl Arun Loves',
      line: "Arun, look at this notebook I found behind the library shelves. Someone wrote our school's name backwards in 1998. Promise you won't leave me alone if things get strange?",
      choices: [
        { label: "I promise, Maya. Whatever happens, I'll find you.", response: "Maya holds your sleeve gently. 'I believe you, Arun.'", speaker: 'maya', mayaDelta: 16 },
        { label: "We'll show Priya and Rahul and solve this together.", response: "Maya nods softly. 'Together is the only way we stay safe.'", speaker: 'maya', mayaDelta: 10, priyaDelta: 8, rahulDelta: 8 },
      ],
    };
  }
  if (levelId === 20) {
    return {
      speaker: 'priya',
      speakerName: 'Priya',
      role: "Maya's Best Friend",
      line: "Arun! Maya went back for her diary after sunset and the iron gate slammed shut. Her last note was smeared across the chalkboard—you're the only one who can follow her trail!",
      choices: [
        { label: "I'm going inside right now. Wait by the gate with Rahul.", response: "Priya wipes her eyes. 'Please bring her back, Arun. Don't look directly at The Shadow.'", speaker: 'priya', priyaDelta: 12, mayaDelta: 10 },
        { label: "Tell me everything Maya wrote about the Principal.", response: "Priya hands you a torn page. 'She said the underground door opens with three bells.'", speaker: 'priya', truthDelta: 12, priyaDelta: 8 },
      ],
    };
  }
  if (levelId === 50) {
    return {
      speaker: 'shadow',
      speakerName: 'Recorded Tape · 1998',
      role: 'Halfway Cinematic',
      line: "Static hisses. You hear Maya's distant voice over a metallic clang: 'Arun, if you're hearing this, I'm beneath the foundation. The Shadow isn't just a monster—it remembers every student.'",
      choices: [
        { label: 'Follow the underground stairs immediately to save Maya.', response: 'You grip the flashlight tighter and descend into the flooded dark.', speaker: 'arun', mayaDelta: 12 },
        { label: 'Catalog the five clues to uncover who created The Shadow.', response: 'Every document points directly to the Principal and a vanished class.', speaker: 'arun', truthDelta: 14 },
      ],
    };
  }
  if (levelId === 89 || levelId === 97 || levelId === 99) {
    return {
      speaker: 'principal',
      speakerName: 'The Principal',
      role: 'Keeper of the School Secret',
      line: "You made it this far, Arun. In 1998 we sealed the lower laboratory to contain what happened to the forgotten student. Now you hold the master switch—what will you do with the truth?",
      choices: [
        { label: 'Destroy the curse, free the spirit, and save Maya & our friends.', response: 'You push the breaker toward release. The building groans as daylight breaks.', speaker: 'arun', mayaDelta: 15, rahulDelta: 10, priyaDelta: 10, endingVote: 'happy' },
        { label: 'Seal the lower wing forever so no one enters again.', response: 'The iron shutters drop. You escape with Maya, though the mystery sleeps below.', speaker: 'arun', endingVote: 'mystery' },
        { label: 'Broadcast the hidden 1998 recording to expose everything.', response: 'The tape plays over the school intercom—revealing a chilling new truth.', speaker: 'arun', truthDelta: 20, endingVote: 'secret' },
      ],
    };
  }
  if (levelId === 96) {
    return {
      speaker: 'maya',
      speakerName: 'Maya',
      role: 'Reunited at Last',
      line: "Arun! You really came all the way down here for me... I knew you'd hear my recordings. The Shadow is right behind the north doors—take my hand!",
      choices: [
        { label: "I'd cross a hundred haunted halls for you, Maya. Let's run!", response: "Maya squeezes your hand tightly. 'Together, all the way to the gate!'", speaker: 'maya', mayaDelta: 20, endingVote: 'happy' },
        { label: 'Grab the final evidence tape too—we need the whole truth.', response: "Maya nods fiercely. 'Then we escape with the proof!'", speaker: 'maya', mayaDelta: 12, truthDelta: 15, endingVote: 'secret' },
      ],
    };
  }
  if (low.includes('maya') || low.includes('rahul') || low.includes('conversation') || low.includes('celebration')) {
    return {
      speaker: low.includes('rahul') ? 'rahul' : 'maya',
      speakerName: low.includes('rahul') ? 'Rahul' : 'Maya',
      role: low.includes('rahul') ? 'Best Friend' : 'Classmate',
      line: `During "${title}", ${low.includes('rahul') ? 'Rahul whispers about the strange marks near the lockers.' : 'Maya shares a quiet moment with you beside the window.'}`,
      choices: [
        { label: 'Share your clues and stay close.', response: 'Trust grows between you as the bell echoes down the corridor.', speaker: low.includes('rahul') ? 'rahul' : 'maya', mayaDelta: 5, rahulDelta: 5 },
        { label: 'Ask about the school’s sealed wing.', response: 'They lower their voice and point toward the stairwell.', speaker: low.includes('rahul') ? 'rahul' : 'maya', truthDelta: 6 },
      ],
    };
  }
  return undefined;
}

export const LEVELS: LevelDef[] = RAW_LEVELS.map((raw) => {
  const chapter = Math.ceil(raw.id / 10);
  const theme = inferTheme(raw.id, raw.title);
  // Active stalker AI patrols & hunts slowly from Level 1 onward, scaling steadily in later chapters
  const hasMonster = true;
  const isChaseLevel = /chase|escape|shadow appears|monster returns|final night/i.test(raw.title) || (raw.id % 10 === 0 && raw.id >= 30);
  const monsterSpeed = raw.id < 21 ? 1.25 + raw.id * 0.015 : Math.min(2.55, 1.58 + (raw.id - 20) * 0.011 + (isChaseLevel ? 0.18 : 0));
  const monsterDetectionRange = raw.id < 21 ? 8.5 + raw.id * 0.12 : Math.min(20, 11 + (raw.id - 20) * 0.09);

  const m1Type = inferMissionAction(raw.m1, 1, raw.id);
  const m2Type = inferMissionAction(raw.m2, 2, raw.id);
  const m3Type = inferMissionAction(raw.m3, 3, raw.id);

  const makeMission = (index: number, text: string, type: MissionActionType): MissionDef => {
    const dialogue = buildDialogueForLevel(raw.id, raw.title, text);
    return {
      index,
      text,
      type: dialogue && index >= 2 && raw.id !== 50 ? (type === 'unlock_exit' ? 'unlock_exit' : 'talk_npc') : type,
      targetLabel: text.replace(/\.$/, ''),
      clueTitle: `${raw.title} · Evidence #${raw.id}.${index}`,
      clueDetail: `Recovered during "${raw.title}" (${text}). Connected to the 1998 incident beneath St. Jude High.`,
      puzzleType: type === 'solve_puzzle' ? inferPuzzleType(text) : undefined,
      dialogue: (index === 3 && (raw.id === 1 || raw.id === 11 || raw.id === 50 || raw.id === 99)) || (index === 2 && (raw.id === 89 || raw.id === 96 || raw.id === 97)) || (index === 1 && (raw.id === 2 || raw.id === 20)) ? dialogue : undefined,
    };
  };

  return {
    id: raw.id,
    chapter,
    title: raw.title,
    missions: [
      makeMission(1, raw.m1, m1Type),
      makeMission(2, raw.m2, m2Type),
      makeMission(3, raw.m3, m3Type),
    ],
    theme,
    hasMonster,
    monsterSpeed,
    monsterDetectionRange,
    ghostVariant: inferGhostVariant(chapter, raw.id),
    isChaseLevel,
    hasRain: raw.id === 7 || theme === 'rainy_dusk' || theme === 'rooftop_belltower',
    storyBeat: `${CHAPTERS[chapter - 1].title}: ${raw.title}`,
    checkpointAtMission: 2,
  };
});

export const NURSE_OFFICE_LEVELS: LevelDef[] = Array.from({ length: 10 }, (_, idx) => {
  const afterLevelId = (idx + 1) * 10;
  const chapter = idx + 1;
  const hiddenId = 101 + idx;
  return {
    id: hiddenId,
    chapter,
    title: `Hidden Nurse's Office (Wing ${chapter})`,
    missions: [
      {
        index: 1,
        text: 'Search the infirmary cots for emergency bandages.',
        type: 'collect_item',
        targetLabel: 'Collect Infirmary Bandages',
        clueTitle: `Nurse Log · Wing ${chapter}`,
        clueDetail: `Medical log left behind after Level ${afterLevelId}. Contains spare trauma kits for injured students.`,
      },
      {
        index: 2,
        text: 'Use the Medical Supply Kit to restore all 5 hearts.',
        type: 'collect_item',
        targetLabel: 'Restore Full 5/5 Hearts',
        clueTitle: `Full Trauma Kit · Wing ${chapter}`,
        clueDetail: 'Restored lost hearts completely back to 5/5 inside the hidden sanctuary.',
      },
      {
        index: 3,
        text: `Unbolt the sanctuary door toward Level ${afterLevelId < 100 ? afterLevelId + 1 : 100}.`,
        type: 'unlock_exit',
        targetLabel: 'Exit Nurse Sanctuary',
        clueTitle: `Sanctuary Key · Wing ${chapter}`,
        clueDetail: `Unlocked the hidden passage after Level ${afterLevelId}.`,
      },
    ],
    theme: 'nurses_office',
    hasMonster: false,
    monsterSpeed: 0,
    monsterDetectionRange: 0,
    ghostVariant: 'hollow_student',
    isChaseLevel: false,
    hasRain: false,
    storyBeat: `Hidden Sanctuary discovered after Level ${afterLevelId}: Collect medical supplies to restore all 5 hearts.`,
    checkpointAtMission: 2,
    isHiddenBonus: true,
    nextStoryLevelId: afterLevelId < 100 ? afterLevelId + 1 : 100,
  };
});

export function getLevelById(id: number): LevelDef {
  if (id >= 101 && id <= 110) {
    return NURSE_OFFICE_LEVELS[id - 101];
  }
  return LEVELS[Math.max(0, Math.min(99, id - 1))];
}

export function getEndingNarrative(ending: EndingType) {
  if (ending === 'happy') {
    return {
      title: 'Ending 1 — Dawn Beyond the Iron Gate',
      subtitle: 'Happy Ending',
      body: 'As the morning sun fractures the mist over St. Jude High, Arun, Maya, Rahul, and Priya step outside the broken iron gates together. The underground mechanism collapses in silence, releasing the trapped spirits. Months later, far from the darkened corridors, Maya places her restored notebook beside Arun’s—the final page no longer blank, but filled with a future they survived to write.',
    };
  }
  if (ending === 'mystery') {
    return {
      title: 'Ending 2 — Echoes Behind Sealed Steel',
      subtitle: 'Mystery Ending',
      body: 'The emergency bulkheads slam down, sealing the underground wing beneath tons of concrete. Arun and Maya reach the courtyard breathless as sirens wail in the distance. Yet when Arun glances back toward the third-floor window of Classroom 16, a pale silhouette stands behind the glass—watching. Some secrets were locked away, never answered.',
    };
  }
  return {
    title: 'Ending 3 — Tape 1998: The Mirror Subject',
    subtitle: 'Secret Ending',
    body: 'Broadcasting the hidden recording shatters the silence across town. As the Principal confesses, the final frame on the CCTV monitor zooms in on an old 1998 enrollment photograph—revealing a boy with Arun’s exact eyes standing beside The Shadow before the fire. Maya grips your hand as the intercom whispers one final line: "You never transferred here, Arun. You came back."',
  };
}
