import { z } from 'zod';
const brandSchema = z.object({
  colors: z.array(z.object({ hex: z.string().regex(/^#[\da-fA-F]{6}$/) })).optional(),
  logos: z.array(z.object({ url: z.url({ protocol: /^https?$/ }) })).optional(),
});
export function brandAppearance(value: unknown) {
  const parsed = brandSchema.safeParse(value);
  return {
    color: parsed.success ? (parsed.data.colors?.[0]?.hex ?? '#4f46e5') : '#4f46e5',
    logo: parsed.success ? parsed.data.logos?.[0]?.url : undefined,
  };
}
