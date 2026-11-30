/**
 * Utilidad de persistencia de borradores de formularios en localStorage con expiración (TTL).
 * Los formularios abren limpios por defecto (Opt-In) y ofrecen restaurar borradores
 * recientes si contienen cambios reales del operador.
 */

export const DRAFT_DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas

export interface FormDraft<T> {
  key: string;
  data: T;
  savedAt: string;
}

export const DraftStorage = {
  saveDraft<T>(key: string, data: T): string | null {
    try {
      const savedAt = new Date().toISOString();
      const draft: FormDraft<T> = {
        key,
        data,
        savedAt,
      };
      localStorage.setItem(`ingelox_draft_${key}`, JSON.stringify(draft));
      return savedAt;
    } catch (err) {
      console.warn('No se pudo guardar el borrador en localStorage:', err);
      return null;
    }
  },

  getDraft<T>(key: string, maxAgeMs: number = DRAFT_DEFAULT_TTL_MS): FormDraft<T> | null {
    try {
      const raw = localStorage.getItem(`ingelox_draft_${key}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as FormDraft<T>;
      if (!parsed || typeof parsed !== 'object' || !('data' in parsed)) {
        this.clearDraft(key);
        return null;
      }

      if (maxAgeMs > 0) {
        const savedTime = parsed.savedAt ? Date.parse(parsed.savedAt) : NaN;
        if (Number.isNaN(savedTime) || Date.now() - savedTime > maxAgeMs) {
          this.clearDraft(key);
          return null;
        }
      }

      return parsed;
    } catch {
      this.clearDraft(key);
      return null;
    }
  },

  clearDraft(key: string): void {
    try {
      localStorage.removeItem(`ingelox_draft_${key}`);
    } catch {}
  },

  formatSavedTime(savedAt?: string | null): string {
    if (!savedAt) return '';
    const date = new Date(savedAt);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const isSameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();

    const timePart = date.toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (isSameDay) return timePart;

    const datePart = date.toLocaleDateString('es-CO', {
      day: '2-digit',
      month: '2-digit',
    });
    return `${datePart} ${timePart}`;
  },
};

export function saveFormDraft<T>(key: string, data: T): string | null {
  return DraftStorage.saveDraft(key, data);
}

export function getFormDraft<T>(key: string, maxAgeMs: number = DRAFT_DEFAULT_TTL_MS): FormDraft<T> | null {
  return DraftStorage.getDraft<T>(key, maxAgeMs);
}

export function loadFormDraft<T>(key: string, maxAgeMs: number = DRAFT_DEFAULT_TTL_MS): T | null {
  const item = DraftStorage.getDraft<T>(key, maxAgeMs);
  return item ? item.data : null;
}

export function clearFormDraft(key: string): void {
  DraftStorage.clearDraft(key);
}
