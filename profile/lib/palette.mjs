// Colours for every card, light and dark. Built from the LinkedIn banner:
// ember orange #D04818, amber highlight #F8A028, near-black background.
export const MODES = ['light', 'dark'];

export const PALETTE = {
  light: {
    bg: '#FCF7F2',
    border: '#EEDDD0',
    text: '#1C120D',
    muted: '#7A6658',
    accent: '#B8420F', // accent text: 5:1 on bg
    // contribution squares, empty -> full
    levels: ['#F2E7DE', '#F9CBA8', '#F2925A', '#D9501C', '#8F300C'],
    strong: '#D9501C', // name, HEAD node, streak highlight
    // portrait colour stops, dark pixel -> bright pixel (each square gets a smooth blend).
    // The brightest stop stays peach, not white, so lit skin never matches the pale empty
    // squares and the jawline holds against the backdrop.
    portrait: ['#2A0E04', '#6E260C', '#B9461A', '#E8783C', '#F3A878', '#F8C8A6', '#FBDDC6'],
    langs: ['#D9501C', '#8F300C', '#F2925A', '#F9CBA8', '#C9A48A'],
    other: '#E3D6CC',
    sweep: '#FFFFFF',
  },
  dark: {
    bg: '#0D0B0A',
    border: '#2A201B',
    text: '#F7F1EC',
    muted: '#A39286',
    accent: '#F8A028',
    levels: ['#1C1612', '#4A2412', '#8A3814', '#D9501C', '#F8A028'],
    strong: '#F8A028',
    // The darkest stop is lifted clear of the empty squares so dark hair and beard stay visible.
    portrait: ['#4A1E0C', '#74300F', '#A8441A', '#E0621F', '#F8A040', '#FFD39A', '#FFE7C4'],
    langs: ['#F8A028', '#D9501C', '#8A3814', '#F5C98C', '#5A3B2A'],
    other: '#3A302A',
    sweep: '#FFF4E0',
  },
};
