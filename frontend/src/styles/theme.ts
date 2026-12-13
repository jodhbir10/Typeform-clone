import type { Theme } from "../types/form";

export const defaults = {
  background: "#fafafa",
  text: "#2b232e",
  accent: "#2b232e",
  font: "Segoe UI",
};

export function resolveTheme(theme: Theme) {
  return {
    background: theme.background ?? defaults.background,
    text: theme.text ?? defaults.text,
    accent: theme.accent ?? defaults.accent,
    font: theme.font ?? defaults.font,
  };
}

// WCAG relative luminance starts with linear RGB, not the encoded hex values.
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const left = luminance(a),
    right = luminance(b);
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
}

export function readableInk(background: string) {
  return contrast(background, "#000000") >= contrast(background, "#ffffff")
    ? "#000000"
    : "#ffffff";
}
