export class PostValidationError extends Error {}
export function renderPost(options: {
  post: unknown;
  crf?: number;
  label?: string;
  log?: (s: string) => void;
}): Promise<{ outDir: string; slides: string[]; cover: string; contactSheet: string }>;
