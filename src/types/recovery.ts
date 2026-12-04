export type RecoveryLevel = 'recovered' | 'somewhat-fatigued' | 'very-fatigued';
export type SessionEffort = 'easy' | 'good' | 'hard' | 'very-hard';
export interface RecoveryEntry { id: string; date: string; recovery?: RecoveryLevel; effort?: SessionEffort; }
