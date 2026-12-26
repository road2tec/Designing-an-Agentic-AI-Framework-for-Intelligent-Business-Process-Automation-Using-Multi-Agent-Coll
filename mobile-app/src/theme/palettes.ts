export interface ColorPalette {
  mode: 'light' | 'dark';
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  danger: string;
  dangerSoft: string;
  onDanger: string;
  success: string;
  successSoft: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  borderFocused: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  overlay: string;
  agents: {
    procurement: string;
    fulfilment: string;
    customer: string;
    insight: string;
  };
}

export const lightPalette: ColorPalette = {
  mode: 'light',
  primary: '#0F5132',
  primaryPressed: '#0B3D26',
  primarySoft: '#E6F4EC',
  onPrimary: '#FFFFFF',
  accent: '#B45309',
  accentSoft: '#FEF3C7',
  onAccent: '#FFFFFF',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  onDanger: '#FFFFFF',
  success: '#15803D',
  successSoft: '#DCFCE7',
  background: '#F6F7F5',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#ECEFE9',
  border: '#D6DDD7',
  borderFocused: '#0F5132',
  text: '#111814',
  textSecondary: '#435048',
  textMuted: '#5C6B61',
  overlay: 'rgba(10, 20, 15, 0.45)',
  agents: {
    procurement: '#15803D',
    fulfilment: '#1D4ED8',
    customer: '#6D28D9',
    insight: '#C2410C',
  },
};

export const darkPalette: ColorPalette = {
  mode: 'dark',
  primary: '#2FB373',
  primaryPressed: '#259660',
  primarySoft: '#123324',
  onPrimary: '#062014',
  accent: '#F59E0B',
  accentSoft: '#3B2809',
  onAccent: '#1C1102',
  danger: '#F87171',
  dangerSoft: '#3E1616',
  onDanger: '#2A0707',
  success: '#4ADE80',
  successSoft: '#133220',
  background: '#0D1210',
  surface: '#151C18',
  surfaceElevated: '#1B241F',
  surfaceMuted: '#202A24',
  border: '#2B3830',
  borderFocused: '#2FB373',
  text: '#F2F5F3',
  textSecondary: '#B5C2BA',
  textMuted: '#8D9C93',
  overlay: 'rgba(0, 0, 0, 0.65)',
  agents: {
    procurement: '#4ADE80',
    fulfilment: '#60A5FA',
    customer: '#A78BFA',
    insight: '#FB923C',
  },
};
