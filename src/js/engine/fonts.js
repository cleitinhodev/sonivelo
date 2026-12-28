export const BUILTIN_FONTS = [
  { id: 'segoe', label: 'Segoe UI', family: '"Segoe UI", "Noto Sans", sans-serif' },
  { id: 'georgia', label: 'Georgia', family: 'Georgia, "Times New Roman", serif' },
  { id: 'impact', label: 'Impact', family: 'Impact, Haettenschweiler, sans-serif' },
  { id: 'trebuchet', label: 'Trebuchet', family: '"Trebuchet MS", sans-serif' },
  { id: 'consolas', label: 'Consolas', family: 'Consolas, "Courier New", monospace' },
  { id: 'verdana', label: 'Verdana', family: 'Verdana, Geneva, sans-serif' },
];

export function fontFamilyFor(settingsText) {
  if (settingsText?.customFontFamily) return `"${settingsText.customFontFamily}", "Segoe UI", sans-serif`;
  const found = BUILTIN_FONTS.find((f) => f.id === settingsText?.fontId);
  return found ? found.family : BUILTIN_FONTS[0].family;
}

export async function registerCustomFont(arrayBuffer, familyName) {
  const face = new FontFace(familyName, arrayBuffer);
  const loaded = await face.load();
  document.fonts.add(loaded);
  await document.fonts.ready;
  return familyName;
}
