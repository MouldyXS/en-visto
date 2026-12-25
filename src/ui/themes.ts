export interface Theme {
  background: string;
  ink: string;
}

const INK = '#17110b';
const PAPER = '#fffaf0';

/** Fondo de la portada, la lectura y el final. */
export const BASE: Theme = { background: '#0b0a0a', ink: PAPER };

/** Un color plano por pantalla, en orden fijo. El contraste lo comprueba tests/wrap.test.ts. */
export const THEMES: [Theme, ...Theme[]] = [
  { background: '#c9200c', ink: PAPER },
  { background: '#ffc53d', ink: INK },
  { background: '#2230c4', ink: PAPER },
  { background: '#f3e4cb', ink: INK },
  { background: '#0d5a3e', ink: PAPER },
  { background: '#ff9db4', ink: INK },
  { background: '#4b1fa3', ink: PAPER },
  { background: '#ff7d26', ink: INK },
];

/** Los textos secundarios usan la tinta con esta opacidad. */
export const MUTED_OPACITY = 0.85;

export const themeAt = (index: number): Theme => THEMES[index % THEMES.length] ?? THEMES[0];
