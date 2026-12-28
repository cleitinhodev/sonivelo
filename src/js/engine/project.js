import { parseProject, serializeProject, validateSettings } from './presets.js';

export function saveProjectJson(settings, meta = {}) {
  return JSON.stringify(serializeProject(settings, meta), null, 2);
}

export function loadProjectJson(text) {
  return parseProject(text);
}

export function exportSettingsSnapshot(settings) {
  const checked = validateSettings(settings);
  return checked.settings;
}
