// Must be imported before everything else, because many labels are built as soon as a file loads.
import { language, setLanguage, type TLanguage } from '../../../shared/i18n';

setLanguage(localStorage.getItem('language'));
document.documentElement.lang = language();
void window.api.setLanguage(language());

/** Saves the choice and reloads the page. The current view is kept. */
export function changeLanguage(next: TLanguage): void {
  localStorage.setItem('language', next);
  window.location.reload();
}
