export type Speaker = 'l' | 'd' | 'z' | 'k';
export type XYZ = [number, number, number];
export type Line = { id: string; who: Speaker; text: string };
export const names: Record<Speaker, string> = { l: 'Лёха', d: 'Дима', z: 'Зира', k: 'Кайон' };
import script from './script.txt?raw';

export const lines: Record<string, Line> = Object.fromEntries(
  script.trim().split(/\r?\n/).filter(Boolean).map(row => {
    const [id, who, text] = row.split('|');
    return [id, { id, who: who as Speaker, text }];
  })
);

export const fresh = () => ({
  time: 1.3, weather: 'Дождь', seconds: 0,
  props: { door: false, lamp: true }
});
export type Progress = ReturnType<typeof fresh>;
