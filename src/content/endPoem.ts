export type EndPoemRole = 'litany' | 'player' | 'wake'

export interface EndPoemLine {
  voice: 1 | 2
  role: EndPoemRole
  text: string
}

/** The closing lines of Julian Gough's Minecraft End Poem (CC0). */
export const END_POEM_LINES: EndPoemLine[] = [
  { voice: 1, role: 'litany', text: 'and the universe said I love you' },
  { voice: 2, role: 'litany', text: 'and the universe said you have played the game well' },
  { voice: 1, role: 'litany', text: 'and the universe said everything you need is within you' },
  { voice: 1, role: 'player', text: 'You are the player.' },
  { voice: 2, role: 'wake', text: 'Wake up.' },
]
